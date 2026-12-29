import { Router } from 'express';
import {
  registerSchema,
  loginSchema,
  googleLoginSchema,
  profileUpdateSchema,
} from '../schemas/auth.schema';
import { validate } from '../middlewares/validate';
import { prisma } from '../lib/prisma';
import { signToken } from '../lib/jwt';
import { OAuth2Client, type TokenPayload } from 'google-auth-library';
import type { User } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { authenticate, type AuthRequest } from '../middlewares/auth';

const router = Router();
const googleClient = new OAuth2Client();

router.get('/profile', authenticate, async (req: AuthRequest, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId! },
      select: { id: true, email: true, name: true, avatarUrl: true },
    });
    if (!user) return res.status(404).json({ error: 'Usuário não encontrado' });
    return res.json({ user });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Não foi possível carregar o perfil' });
  }
});

async function createAuthResponse(user: User) {
  const membership = await prisma.coupleMember.findUnique({
    where: { userId: user.id },
    include: {
      couple: {
        include: {
          members: { include: { user: true } },
          compatibility: true,
        },
      },
    },
  });
  const couple = membership?.couple;

  return {
    token: signToken({ userId: user.id }),
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      avatarUrl: user.avatarUrl,
    },
    couple: couple
      ? {
          id: couple.id,
          code: couple.code,
          createdAt: couple.createdAt,
          compatibility: couple.compatibility,
          members: couple.members.map((member) => ({
            id: member.id,
            userId: member.userId,
            coupleId: member.coupleId,
            joinedAt: member.joinedAt,
            user: {
              id: member.user.id,
              email: member.user.email,
              name: member.user.name,
              avatarUrl: member.user.avatarUrl,
            },
          })),
        }
      : null,
  };
}

router.post('/register', validate(registerSchema), async (req, res) => {
  try {
    const { password, name } = req.body;
    const email = req.body.email.trim().toLowerCase();

    const existing = await prisma.user.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
    });
    if (existing) {
      return res.status(409).json({ error: 'E-mail já cadastrado' });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: { email, passwordHash, name },
    });

    return res.status(201).json(await createAuthResponse(user));
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Erro ao cadastrar usuário' });
  }
});

router.post('/login', validate(loginSchema), async (req, res) => {
  try {
    const { password } = req.body;
    const email = req.body.email.trim().toLowerCase();

    const user = await prisma.user.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
    });
    if (!user) {
      return res.status(401).json({ error: 'Credenciais inválidas' });
    }

    const valid = user.passwordHash
      ? await bcrypt.compare(password, user.passwordHash)
      : false;
    if (!valid) {
      return res.status(401).json({ error: 'Credenciais inválidas' });
    }

    return res.json(await createAuthResponse(user));
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Erro ao fazer login' });
  }
});

router.patch(
  '/profile',
  authenticate,
  validate(profileUpdateSchema),
  async (req: AuthRequest, res) => {
    try {
      const currentUser = await prisma.user.findUnique({
        where: { id: req.userId! },
      });
      if (!currentUser) {
        return res.status(404).json({ error: 'Usuário não encontrado' });
      }

      const { avatarUrl, currentPassword, newPassword } = req.body;
      const data: { avatarUrl?: string | null; passwordHash?: string } = {};
      if (avatarUrl !== undefined) data.avatarUrl = avatarUrl;

      if (newPassword) {
        if (currentUser.passwordHash) {
          if (!currentPassword) {
            return res.status(400).json({ error: 'Informe sua senha atual para alterá-la' });
          }
          const valid = await bcrypt.compare(currentPassword, currentUser.passwordHash);
          if (!valid) {
            return res.status(401).json({ error: 'Senha atual incorreta' });
          }
        }
        data.passwordHash = await bcrypt.hash(newPassword, 10);
      }

      const user = await prisma.user.update({
        where: { id: currentUser.id },
        data,
        select: { id: true, email: true, name: true, avatarUrl: true },
      });
      return res.json({ user });
    } catch (error) {
      console.error(error);
      return res.status(500).json({ error: 'Não foi possível atualizar o perfil' });
    }
  }
);

router.post('/google', validate(googleLoginSchema), async (req, res) => {
  const clientIds = (process.env.GOOGLE_CLIENT_ID ?? '')
    .split(',')
    .map((clientId) => clientId.trim())
    .filter(Boolean);

  if (clientIds.length === 0) {
    return res.status(503).json({ error: 'Login Google não está configurado' });
  }

  let payload: TokenPayload | undefined;
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: req.body.idToken,
      audience: clientIds,
    });
    payload = ticket.getPayload();
  } catch {
    return res.status(401).json({ error: 'Token Google inválido ou expirado' });
  }

  if (!payload?.sub || !payload.email || payload.email_verified !== true) {
    return res.status(401).json({ error: 'A conta Google não possui e-mail verificado' });
  }

  try {
    const email = payload.email.trim().toLowerCase();
    const name = payload.name?.trim() || email.split('@')[0];
    let user = await prisma.user.findUnique({ where: { googleId: payload.sub } });

    if (user) {
      const emailOwner = await prisma.user.findFirst({
        where: { email: { equals: email, mode: 'insensitive' } },
      });
      if (emailOwner && emailOwner.id !== user.id) {
        return res.status(409).json({ error: 'Este e-mail já pertence a outra conta' });
      }

      user = await prisma.user.update({
        where: { id: user.id },
        data: { name, avatarUrl: payload.picture ?? user.avatarUrl },
      });
    } else {
      const emailUser = await prisma.user.findFirst({
        where: { email: { equals: email, mode: 'insensitive' } },
      });
      if (emailUser?.googleId && emailUser.googleId !== payload.sub) {
        return res.status(409).json({ error: 'Este e-mail já está vinculado a outra conta Google' });
      }

      user = emailUser
        ? await prisma.user.update({
            where: { id: emailUser.id },
            data: {
              googleId: payload.sub,
              avatarUrl: payload.picture ?? emailUser.avatarUrl,
            },
          })
        : await prisma.user.create({
            data: {
              email,
              name,
              googleId: payload.sub,
              avatarUrl: payload.picture,
            },
          });
    }

    return res.json(await createAuthResponse(user));
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Erro ao autenticar com Google' });
  }
});

export default router;
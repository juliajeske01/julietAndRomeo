import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { Prisma } from '@prisma/client';
import { authenticate, AuthRequest } from '../middlewares/auth';
import { validate } from '../middlewares/validate';
import { pairSchema } from '../schemas/couple.schema';
import { prisma } from '../lib/prisma';
import {
  generateInviteCode,
  isShortInviteCode,
  normalizeInviteCode,
} from '../lib/invite-code';
import { getCoupleTasteSummary } from '../services/taste.service';

const router = Router();
const pairRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Muitas tentativas. Aguarde 15 minutos e tente novamente.' },
});

function isCodeCollision(error: unknown): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') {
    return false;
  }

  const target = error.meta?.target;
  return Array.isArray(target)
    ? target.includes('code')
    : typeof target === 'string' && target.toLowerCase().includes('code');
}

async function updateInviteCode(coupleId: string) {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await prisma.couple.update({
        where: { id: coupleId },
        data: { code: generateInviteCode() },
        include: { members: { include: { user: true } } },
      });
    } catch (error) {
      if (!isCodeCollision(error)) throw error;
    }
  }

  throw new Error('Não foi possível gerar um código de convite único');
}

router.post('/code', authenticate, async (req: AuthRequest, res) => {
  try {
    const userId = req.userId!;

    const member = await prisma.coupleMember.findUnique({
      where: { userId },
      include: { couple: { include: { members: { include: { user: true } } } } },
    });
    if (member) {
      let couple = member.couple;
      if (couple.members.length === 1 && !isShortInviteCode(couple.code)) {
        couple = await updateInviteCode(couple.id);
      }
      return res.json({ couple, code: couple.code });
    }

    let couple;
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        couple = await prisma.couple.create({
          data: {
            code: generateInviteCode(),
            members: { create: { userId } },
          },
        });
        break;
      } catch (error) {
        if (!isCodeCollision(error)) throw error;
      }
    }
    if (!couple) throw new Error('Não foi possível gerar um código de convite único');

    return res.status(201).json({ couple, code: couple.code });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Erro ao gerar código de convite' });
  }
});

router.post('/pair', authenticate, pairRateLimit, validate(pairSchema), async (req: AuthRequest, res) => {
  try {
    const userId = req.userId!;
    const code = normalizeInviteCode(req.body.code);

    const existingMember = await prisma.coupleMember.findUnique({ where: { userId } });
    if (existingMember) {
      return res.status(400).json({ error: 'Usuário já pertence a um casal' });
    }

    const couple = await prisma.couple.findUnique({ where: { code } });
    if (!couple) {
      return res.status(404).json({ error: 'Código de convite inválido' });
    }

    const member = await prisma.coupleMember.create({
      data: { userId, coupleId: couple.id },
    });

    return res.json({ couple, member });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Erro ao parear com o casal' });
  }
});

router.delete('/partner', authenticate, async (req: AuthRequest, res) => {
  try {
    const membership = await prisma.coupleMember.findUnique({
      where: { userId: req.userId! },
      include: { couple: { include: { members: true } } },
    });
    if (!membership || membership.couple.members.length !== 2) {
      return res.status(404).json({ error: 'Não há um parceiro para remover' });
    }

    const partner = membership.couple.members.find(
      (member) => member.userId !== req.userId
    );
    if (!partner) {
      return res.status(409).json({ error: 'Não foi possível identificar o parceiro' });
    }

    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        const couple = await prisma.$transaction(async (transaction) => {
          await transaction.coupleMember.delete({ where: { userId: partner.userId } });
          await transaction.coupleCompatibility.deleteMany({
            where: { coupleId: membership.coupleId },
          });
          return transaction.couple.update({
            where: { id: membership.coupleId },
            data: { code: generateInviteCode() },
            include: {
              members: { include: { user: true } },
              compatibility: true,
            },
          });
        });

        return res.json({ couple });
      } catch (error) {
        if (!isCodeCollision(error)) throw error;
      }
    }

    throw new Error('Não foi possível gerar um novo código de convite único');
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Não foi possível remover o parceiro' });
  }
});

router.get('/', authenticate, async (req: AuthRequest, res) => {
  try {
    const userId = req.userId!;

    const member = await prisma.coupleMember.findUnique({
      where: { userId },
      include: {
        couple: {
          include: {
            members: { include: { user: true } },
            compatibility: true,
          },
        },
      },
    });

    if (!member) {
      return res.status(404).json({ error: 'Usuário não pertence a um casal' });
    }

    return res.json({ couple: member.couple });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Erro ao buscar dados do casal' });
  }
});

router.get('/taste', authenticate, async (req: AuthRequest, res) => {
  try {
    const member = await prisma.coupleMember.findUnique({
      where: { userId: req.userId! },
    });
    if (!member) {
      return res.status(404).json({ error: 'Usuário não pertence a um casal' });
    }

    return res.json(await getCoupleTasteSummary(member.coupleId));
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Não foi possível calcular a compatibilidade cultural' });
  }
});

export default router;
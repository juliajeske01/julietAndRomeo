import { Router } from 'express';
import { authenticate, AuthRequest } from '../middlewares/auth';
import { validate } from '../middlewares/validate';
import { personalitySchema } from '../schemas/personality.schema';
import { prisma } from '../lib/prisma';
import { calculateCoupleCompatibility } from '../services/compatibility.service';
import { recalculateUserEstimates } from '../services/estimate.service';

const router = Router();

router.post(
  '/',
  authenticate,
  validate(personalitySchema),
  async (req: AuthRequest, res) => {
    try {
      const userId = req.userId!;
      const { responses, generos } = req.body;

      // Converte respostas (questionId, value) em scores por dimensão.
      // Aqui usamos um mapeamento simples: cada resposta contribui para uma dimensão.
      // Em uma versão futura, o questionário mapeia explicitamente para dimensões.
      const dimensionMap: Record<string, string> = {
        q1: 'aventura',
        q2: 'social',
        q3: 'planejamento',
        q4: 'abertura',
      };

      const scores: Record<string, number> = {
        aventura: 0,
        social: 0,
        planejamento: 0,
        abertura: 0,
      };
      const counts: Record<string, number> = {
        aventura: 0,
        social: 0,
        planejamento: 0,
        abertura: 0,
      };

      for (const r of responses) {
        const dim = dimensionMap[r.questionId] || 'abertura';
        scores[dim] += r.value;
        counts[dim] += 1;
      }

      const normalizedScores: Record<string, number> = {};
      for (const dim of Object.keys(scores)) {
        normalizedScores[dim] = counts[dim] > 0 ? (scores[dim] / counts[dim]) / 5 * 100 : 50;
      }

      const perfil = {
        ...normalizedScores,
        ...(generos ? { generos: { gosta: generos.gosta, evita: generos.evita } } : {}),
      };
      const personality = await prisma.personalityProfile.upsert({
        where: { userId },
        update: { scores: perfil },
        create: { userId, scores: perfil },
      });

      // Busca o casal do usuário e recalcula compatibilidade se ambos tiverem perfil
      const member = await prisma.coupleMember.findUnique({
        where: { userId },
        include: {
          couple: { include: { members: { include: { user: { include: { personality: true } } } } } },
        },
      });

      let compatibility = null;
      if (member) {
        await recalculateUserEstimates(userId);
      }
      const members = member?.couple.members ?? [];
      if (member && members.length === 2 && members.every((m) => m.user.personality)) {
        compatibility = await calculateCoupleCompatibility(Promise.resolve(member.coupleId));
      }

      return res.status(201).json({
        personality,
        compatibility,
      });
    } catch (error: any) {
      console.error(error);
      return res.status(500).json({ error: error.message || 'Erro ao salvar teste de personalidade' });
    }
  }
);

router.get('/me', authenticate, async (req: AuthRequest, res) => {
  try {
    const userId = req.userId!;
    const personality = await prisma.personalityProfile.findUnique({ where: { userId } });
    return res.json({ personality });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Erro ao buscar perfil de personalidade' });
  }
});

export default router;
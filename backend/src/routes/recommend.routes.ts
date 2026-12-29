import { Router } from 'express';
import { authenticate, AuthRequest } from '../middlewares/auth';
import { validate } from '../middlewares/validate';
import { recommendQuerySchema } from '../schemas/recommend.schema';
import { prisma } from '../lib/prisma';
import { recommendFromQuiz } from '../services/recommend.service';

const router = Router();

router.get(
  '/',
  authenticate,
  validate(recommendQuerySchema, 'query'),
  async (req: AuthRequest, res) => {
    try {
      const userId = req.userId!;
      const { type, exclude } = req.query as { type?: string; exclude?: string };

      const member = await prisma.coupleMember.findUnique({ where: { userId } });
      if (!member) {
        return res.status(404).json({ error: 'Usuário não pertence a um casal' });
      }

      const result = await recommendFromQuiz(member.coupleId, type, exclude);
      return res.json(result);
    } catch (error: any) {
      console.error(error);
      return res.status(500).json({ error: error.message || 'Erro ao gerar recomendação' });
    }
  }
);

export default router;
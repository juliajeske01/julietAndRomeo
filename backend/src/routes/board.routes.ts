import { Router } from 'express';
import { authenticate, AuthRequest } from '../middlewares/auth';
import { validate } from '../middlewares/validate';
import { boardItemSchema, itemEstimateSchema } from '../schemas/board.schema';
import { prisma } from '../lib/prisma';
import { calculateBoardItemEstimates } from '../services/estimate.service';

const router = Router();

router.get('/', authenticate, async (req: AuthRequest, res) => {
  try {
    const userId = req.userId!;

    const member = await prisma.coupleMember.findUnique({
      where: { userId },
      include: {
        couple: {
          include: {
            board: {
              include: {
                estimates: { include: { user: { select: { id: true, name: true } } } },
                creator: { select: { id: true, name: true } },
              },
              orderBy: { createdAt: 'desc' },
            },
          },
        },
      },
    });

    if (!member) {
      return res.status(404).json({ error: 'Usuário não pertence a um casal' });
    }

    // Calcula score do casal para cada item (média das estimativas)
    const boardWithScores = member.couple.board.map((item) => {
      const estByUser = new Map(item.estimates.map((e) => [e.userId, e]));
      const pcts = item.estimates.map((e) => e.estimatedLikePct);
      const coupleScore =
        pcts.length > 0 ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : null;

      return {
        ...item,
        coupleScore,
        userEstimate: estByUser.get(userId) || null,
      };
    });

    return res.json({ board: boardWithScores });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Erro ao buscar board' });
  }
});

router.post('/', authenticate, validate(boardItemSchema), async (req: AuthRequest, res) => {
  try {
    const userId = req.userId!;
    const { type, externalId, title } = req.body;

    const member = await prisma.coupleMember.findUnique({ where: { userId } });
    if (!member) {
      return res.status(404).json({ error: 'Usuário não pertence a um casal' });
    }

    const boardItem = await prisma.boardItem.create({
      data: {
        coupleId: member.coupleId,
        type,
        externalId,
        title,
        creatorId: userId,
      },
    });

    // Calcula estimativas iniciais para os membros do casal
    await calculateBoardItemEstimates(boardItem.id);

    return res.status(201).json({ boardItem });
  } catch (error: any) {
    console.error(error);
    return res.status(500).json({ error: error.message || 'Erro ao adicionar item ao board' });
  }
});

router.patch('/:id/estimate', authenticate, validate(itemEstimateSchema), async (req: AuthRequest, res) => {
  try {
    const userId = req.userId!;
    const { boardItemId } = req.params;
    const { estimatedLikePct, justification } = req.body;

    const estimate = await prisma.itemEstimate.upsert({
      where: { boardItemId_userId: { boardItemId, userId } },
      update: { estimatedLikePct, justification, updatedAt: new Date() },
      create: { boardItemId, userId, estimatedLikePct, justification },
    });

    return res.json({ estimate });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Erro ao salvar estimativa do item' });
  }
});

router.delete('/:id', authenticate, async (req: AuthRequest, res) => {
  try {
    const userId = req.userId!;
    const { id } = req.params;

    const boardItem = await prisma.boardItem.findUnique({ where: { id } });
    if (!boardItem) {
      return res.status(404).json({ error: 'Item não encontrado' });
    }

    // Somente o criador ou qualquer membro do casal pode remover (simplificado: qualquer membro)
    const member = await prisma.coupleMember.findUnique({
      where: { userId },
      include: { couple: true },
    });
    if (!member || member.coupleId !== boardItem.coupleId) {
      return res.status(403).json({ error: 'Não autorizado a remover este item' });
    }

    // As estimativas referenciam o item (ON DELETE RESTRICT), então saem primeiro.
    await prisma.$transaction([
      prisma.itemEstimate.deleteMany({ where: { boardItemId: id } }),
      prisma.boardItem.delete({ where: { id } }),
    ]);
    return res.json({ success: true });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Erro ao remover item do board' });
  }
});

export default router;
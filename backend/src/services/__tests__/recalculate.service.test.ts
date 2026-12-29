import { describe, it, expect, vi } from 'vitest';
import { recalculateUserEstimates } from '../estimate.service';
import { prisma } from '../../lib/prisma';

vi.mock('../../lib/prisma', () => ({
  prisma: {
    user: { findUnique: vi.fn() },
    boardItem: { findMany: vi.fn() },
    itemEstimate: { upsert: vi.fn() },
    $transaction: vi.fn(),
  },
}));

describe('recalculateUserEstimates', () => {
  it('atualiza a estimativa de cada item usando os traços do catálogo quando houver', async () => {
    vi.mocked(prisma.boardItem.findMany).mockResolvedValue([
      { id: 'b1', type: 'MOVIE', externalId: 'catalogo:movie:shrek' },
      { id: 'b2', type: 'MOVIE', externalId: null },
    ] as any);

    // Exatamente os traços de Shrek no catálogo.
    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      personality: { scores: { aventura: 65, social: 90, planejamento: 15, abertura: 20 } },
      tasteEntries: [],
      coupleMember: { coupleId: 'c1' },
    } as any);
    await recalculateUserEstimates('u1');

    const chamadas = vi.mocked(prisma.itemEstimate.upsert).mock.calls.map(([args]) => args);
    expect(chamadas).toHaveLength(2);
    expect(chamadas[0].update.estimatedLikePct).toBe(100);
    expect(chamadas[1].update.estimatedLikePct).toBeLessThan(100);
    expect(chamadas[1].where).toEqual({ boardItemId_userId: { boardItemId: 'b2', userId: 'u1' } });
  });
});

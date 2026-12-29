import { describe, it, expect, vi, beforeEach } from 'vitest';
import { calculateCoupleCompatibility } from '../compatibility.service';
import { prisma } from '../../lib/prisma';

vi.mock('../../lib/prisma', () => ({
  prisma: {
    coupleMember: {
      findMany: vi.fn(),
    },
    coupleCompatibility: {
      upsert: vi.fn(),
    },
  },
}));

describe('calculateCoupleCompatibility', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('deve lançar erro se o casal tiver menos de 2 membros', async () => {
    vi.mocked(prisma.coupleMember.findMany).mockResolvedValue([
      { userId: 'u1', coupleId: 'c1', id: 'm1', joinedAt: new Date(), user: { id: 'u1', email: 'u1@test.com', passwordHash: 'x', name: 'U1', createdAt: new Date(), personality: { scores: { aventura: 50, social: 50, planejamento: 50, abertura: 50 } } } } as any,
    ]);

    await expect(calculateCoupleCompatibility(Promise.resolve('c1'))).rejects.toThrow(
      'pelo menos 2 membros'
    );
  });

  it('deve calcular score de compatibilidade entre dois perfis idênticos', async () => {
    const scores = { aventura: 80, social: 60, planejamento: 40, abertura: 70 };
    vi.mocked(prisma.coupleMember.findMany).mockResolvedValue([
      { userId: 'u1', coupleId: 'c1', id: 'm1', joinedAt: new Date(), user: { id: 'u1', email: 'u1@test.com', passwordHash: 'x', name: 'U1', createdAt: new Date(), personality: { scores } } } as any,
      { userId: 'u2', coupleId: 'c1', id: 'm2', joinedAt: new Date(), user: { id: 'u2', email: 'u2@test.com', passwordHash: 'x', name: 'U2', createdAt: new Date(), personality: { scores } } } as any,
    ]);
    vi.mocked(prisma.coupleCompatibility.upsert).mockResolvedValue({
      id: 'cx',
      coupleId: 'c1',
      score: 100,
      factors: {},
      updatedAt: new Date(),
    });

    const result = await calculateCoupleCompatibility(Promise.resolve('c1'));
    expect(result.score).toBe(100);
    expect(prisma.coupleCompatibility.upsert).toHaveBeenCalledTimes(1);
  });

  it('deve calcular score menor para perfis muito diferentes', async () => {
    vi.mocked(prisma.coupleMember.findMany).mockResolvedValue([
      { userId: 'u1', coupleId: 'c1', id: 'm1', joinedAt: new Date(), user: { id: 'u1', email: 'u1@test.com', passwordHash: 'x', name: 'U1', createdAt: new Date(), personality: { scores: { aventura: 100, social: 100, planejamento: 100, abertura: 100 } } } } as any,
      { userId: 'u2', coupleId: 'c1', id: 'm2', joinedAt: new Date(), user: { id: 'u2', email: 'u2@test.com', passwordHash: 'x', name: 'U2', createdAt: new Date(), personality: { scores: { aventura: 0, social: 0, planejamento: 0, abertura: 0 } } } } as any,
    ]);
    vi.mocked(prisma.coupleCompatibility.upsert).mockResolvedValue({
      id: 'cx',
      coupleId: 'c1',
      score: 0,
      factors: {},
      updatedAt: new Date(),
    });

    const result = await calculateCoupleCompatibility(Promise.resolve('c1'));
    expect(result.score).toBe(0);
  });
});
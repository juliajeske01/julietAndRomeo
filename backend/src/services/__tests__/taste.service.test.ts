import { beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '../../lib/prisma';
import { getCoupleTasteSummary } from '../taste.service';

vi.mock('../../lib/prisma', () => ({
  prisma: {
    coupleMember: {
      findMany: vi.fn(),
    },
  },
}));

describe('getCoupleTasteSummary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns JSON-safe profiles when the couple has fewer than two members', async () => {
    vi.mocked(prisma.coupleMember.findMany).mockResolvedValue([
      {
        user: {
          id: 'u1',
          name: 'Romeu',
          tasteEntries: [
            { itemType: 'MOVIE', title: 'Interestelar', genres: ['Ficção científica'] },
          ],
        },
      },
    ] as never);

    const result = await getCoupleTasteSummary('c1');

    expect(result.ready).toBe(false);
    expect(JSON.parse(JSON.stringify(result)).profiles[0].topGenres).toEqual([
      'Ficção científica',
    ]);
  });

  it('normalizes accented shared genres when choosing a vibe category', async () => {
    const tasteEntries = [
      { itemType: 'MOVIE', title: 'Interestelar', genres: ['Ficção científica'] },
    ];
    vi.mocked(prisma.coupleMember.findMany).mockResolvedValue([
      { user: { id: 'u1', name: 'Romeu', tasteEntries } },
      { user: { id: 'u2', name: 'Julieta', tasteEntries } },
    ] as never);

    const result = await getCoupleTasteSummary('c1');

    expect(result.category?.title).toBe('Dupla de outras galáxias');
    expect(result.sharedGenres).toEqual(['Ficção científica']);
  });
});

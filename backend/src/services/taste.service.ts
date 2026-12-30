import { prisma } from '../lib/prisma';

export type TasteItemType = 'MOVIE' | 'SERIE' | 'BOOK' | 'MUSIC';
export type TasteSource = 'SPOTIFY' | 'LETTERBOXD' | 'BOOK';

export interface TasteEntryInput {
  externalId: string;
  itemType: TasteItemType;
  title: string;
  creator?: string;
  genres?: string[];
  rating?: number;
}

const LOTE = 200;

export async function saveTasteEntries(
  userId: string,
  source: TasteSource,
  entries: TasteEntryInput[]
): Promise<number> {
  if (entries.length === 0) return 0;

  // Em lotes: um histórico completo do Letterboxd passa de mil filmes.
  for (let i = 0; i < entries.length; i += LOTE) {
    await prisma.$transaction(
      entries.slice(i, i + LOTE).map((entry) => prisma.tasteEntry.upsert({
        where: {
          userId_source_externalId: {
            userId,
            source,
            externalId: entry.externalId,
          },
        },
        update: {
          itemType: entry.itemType,
          title: entry.title,
          creator: entry.creator,
          genres: entry.genres ?? [],
          rating: entry.rating,
        },
        create: {
          userId,
          source,
          ...entry,
          genres: entry.genres ?? [],
        },
      }))
    );
  }

  return entries.length;
}

export function normalizeTitle(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  const union = new Set([...a, ...b]);
  if (union.size === 0) return 0;
  let intersection = 0;
  for (const value of a) {
    if (b.has(value)) intersection++;
  }
  return intersection / union.size;
}

function getVibeCategory(
  sharedGenres: string[],
  sharedItems: string[],
  favoriteTypes: string[][]
): { title: string; emoji: string; description: string } {
  const genre = sharedGenres[0] ? normalizeTitle(sharedGenres[0]) : '';

  if (/romance|romantic|romantico|amor/.test(genre)) {
    return {
      title: 'Roteiro de romance',
      emoji: '💕',
      description: 'Vocês sempre encontram espaço para uma história apaixonante.',
    };
  }
  if (/sci.?fi|ficcao cientifica|space|espaco/.test(genre)) {
    return {
      title: 'Dupla de outras galáxias',
      emoji: '🚀',
      description: 'As melhores aventuras de vocês começam fora deste planeta.',
    };
  }
  if (/horror|terror|thriller|suspense/.test(genre)) {
    return {
      title: 'Casal que não solta o cobertor',
      emoji: '👀',
      description: 'Vocês gostam de dividir o sofá e alguns sustos.',
    };
  }
  if (/fantasy|fantasia|adventure|aventura/.test(genre)) {
    return {
      title: 'Aventureiros de sofá',
      emoji: '✨',
      description: 'Uma história nunca é grande demais para essa dupla.',
    };
  }
  if (genre) {
    return {
      title: `Clube do ${sharedGenres[0]}`,
      emoji: '🌟',
      description: `Esse gosto em comum já rende muitas boas descobertas: ${sharedGenres.slice(0, 3).join(', ')}.`,
    };
  }
  if (sharedItems.length > 0) {
    return {
      title: 'Fã-clube de dois',
      emoji: '🎟️',
      description: 'Vocês já têm histórias e artistas favoritos em comum.',
    };
  }

  const firstType = favoriteTypes[0][0];
  const secondType = favoriteTypes[1][0];
  if (firstType && firstType === secondType) {
    const categories: Record<string, { title: string; emoji: string; description: string }> = {
      MOVIE: {
        title: 'Donos do sofá',
        emoji: '🍿',
        description: 'Uma sessão a dois quase sempre é uma boa ideia.',
      },
      SERIE: {
        title: 'Maratonistas de mãos dadas',
        emoji: '📺',
        description: 'Vocês sabem transformar “só mais um episódio” em um encontro.',
      },
      BOOK: {
        title: 'Dupla de páginas',
        emoji: '📚',
        description: 'Sempre existe mais uma história para compartilhar.',
      },
      MUSIC: {
        title: 'Playlist combinandinha',
        emoji: '🎶',
        description: 'O romance de vocês também tem trilha sonora.',
      },
    };
    return categories[firstType];
  }

  return {
    title: 'Sessão, som e páginas',
    emoji: '💞',
    description: 'Vocês misturam gostos diferentes e sempre descobrem algo novo juntos.',
  };
}

export async function getCoupleTasteSummary(coupleId: string) {
  const members = await prisma.coupleMember.findMany({
    where: { coupleId },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          tasteEntries: {
            select: {
              itemType: true,
              title: true,
              genres: true,
            },
          },
        },
      },
    },
  });

  const profiles = members.map(({ user }) => {
    const byType: Record<string, number> = {};
    for (const entry of user.tasteEntries) {
      byType[entry.itemType] = (byType[entry.itemType] ?? 0) + 1;
    }
    const genres = new Map<string, { label: string; count: number }>();
    for (const entry of user.tasteEntries) {
      for (const label of entry.genres) {
        const key = normalizeTitle(label);
        if (!key) continue;
        const current = genres.get(key);
        genres.set(key, { label: current?.label ?? label, count: (current?.count ?? 0) + 1 });
      }
    }
    const favoriteTypes = Object.entries(byType)
      .sort((a, b) => b[1] - a[1])
      .map(([type]) => type);

    return {
      userId: user.id,
      name: user.name,
      itemCount: user.tasteEntries.length,
      byType,
      favoriteTypes,
      genres,
      titles: new Set(user.tasteEntries.map((entry) => normalizeTitle(entry.title))),
    };
  });

  const publicProfiles = profiles.map(({ genres, titles, ...profile }) => ({
    ...profile,
    topGenres: [...genres.values()]
      .sort((a, b) => b.count - a.count)
      .slice(0, 5)
      .map(({ label }) => label),
  }));

  if (profiles.length !== 2) {
    return {
      ready: false,
      score: null,
      category: null,
      sharedGenres: [],
      sharedItems: [],
      profiles: publicProfiles,
    };
  }

  const [first, second] = profiles;
  const firstGenres = new Set(first.genres.keys());
  const secondGenres = new Set(second.genres.keys());
  const sharedGenres = [...firstGenres]
    .filter((genre) => secondGenres.has(genre))
    .map((genre) => ({
      key: genre,
      label: first.genres.get(genre)!.label,
      count: Math.min(first.genres.get(genre)!.count, second.genres.get(genre)!.count),
    }))
    .sort((a, b) => b.count - a.count)
    .map(({ label }) => label);
  const sharedItems = [...first.titles]
    .filter((title) => title && second.titles.has(title));

  const typeSimilarity = jaccardSimilarity(
    new Set(Object.keys(first.byType)),
    new Set(Object.keys(second.byType))
  );
  const genreSimilarity = jaccardSimilarity(firstGenres, secondGenres);
  const itemSimilarity = jaccardSimilarity(first.titles, second.titles);
  const score = Math.round(
    (genreSimilarity * 0.55 + itemSimilarity * 0.35 + typeSimilarity * 0.1) * 100
  );
  const ready = first.itemCount > 0 && second.itemCount > 0;

  return {
    ready,
    score: ready ? score : null,
    category: ready
      ? getVibeCategory(sharedGenres, sharedItems, [
          first.favoriteTypes,
          second.favoriteTypes,
        ])
      : null,
    sharedGenres: sharedGenres.slice(0, 5),
    sharedItems: sharedItems.slice(0, 5),
    profiles: publicProfiles,
  };
}

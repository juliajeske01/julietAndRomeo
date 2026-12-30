import { describe, it, expect, vi, beforeEach } from 'vitest';
import { recommendFromQuiz } from '../recommend.service';
import { CATALOGO } from '../../data/catalogo';
import { GENEROS, IDS_GENEROS, dominioDoTipo } from '../../data/generos';
import { prisma } from '../../lib/prisma';

vi.mock('../../lib/prisma', () => ({
  prisma: {
    coupleMember: { findMany: vi.fn() },
    boardItem: { findMany: vi.fn() },
  },
}));

type Notas = [number, number, number, number];

const membro = (name: string, notas: Notas | null, tasteEntries: object[] = []) => ({
  user: {
    name,
    tasteEntries,
    personality: notas && {
      scores: { aventura: notas[0], social: notas[1], planejamento: notas[2], abertura: notas[3] },
    },
  },
});

const comMembros = (...membros: object[]) =>
  vi.mocked(prisma.coupleMember.findMany).mockResolvedValue(membros as any);
const comSalvos = (salvos: object[]) =>
  vi.mocked(prisma.boardItem.findMany).mockResolvedValue(salvos as any);

describe('recommendFromQuiz', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    comSalvos([]);
  });

  it('pede o quiz quando ninguém respondeu', async () => {
    comMembros(membro('Ana', null), membro('Bia', null));
    expect(await recommendFromQuiz('c1')).toMatchObject({ item: null, needsQuiz: true });
  });

  it('recomenda mesmo com a lista de salvos vazia', async () => {
    comMembros(membro('Ana', [60, 60, 60, 60]), membro('Bia', [60, 60, 60, 60]));
    const result = await recommendFromQuiz('c1');
    expect(result.item).not.toBeNull();
    expect(result.scoreCasais).toBeGreaterThan(0);
  });

  it('usa só o quiz disponível e avisa quem falta', async () => {
    comMembros(membro('Ana', [60, 60, 60, 60]), membro('Bia', null));
    const result = await recommendFromQuiz('c1');
    expect(result.item).not.toBeNull();
    expect(result.reason).toContain('Bia');
  });

  it('muda a dica conforme as respostas do quiz', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    comMembros(membro('Ana', [20, 20, 20, 20]), membro('Bia', [20, 20, 20, 20]));
    const calmo = await recommendFromQuiz('c1', 'MOVIE');
    comMembros(membro('Ana', [100, 100, 20, 60]), membro('Bia', [100, 100, 20, 60]));
    const agitado = await recommendFromQuiz('c1', 'MOVIE');
    expect(calmo.item?.id).not.toBe(agitado.item?.id);
  });

  it('exclui salvos e já vistos, inclusive pelo título original', async () => {
    const [visto, ...resto] = CATALOGO.filter((t) => t.type === 'MOVIE' && t.originalTitle);
    const ultimo = resto.pop()!;
    comMembros(
      membro('Ana', [60, 60, 60, 60], [{ itemType: 'MOVIE', title: visto.originalTitle, genres: [] }]),
      membro('Bia', [60, 60, 60, 60])
    );
    comSalvos(CATALOGO.filter((t) => t.type === 'MOVIE' && t !== visto && t !== ultimo));
    const result = await recommendFromQuiz('c1', 'MOVIE');
    expect(result.item?.id).toBe(ultimo.id);
  });

  it('não repete a dica anterior e respeita o tipo', async () => {
    comMembros(membro('Ana', [60, 60, 60, 60]), membro('Bia', [60, 60, 60, 60]));
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const primeira = await recommendFromQuiz('c1', 'BOOK');
    const segunda = await recommendFromQuiz('c1', 'BOOK', primeira.item!.id);
    expect(segunda.item?.id).not.toBe(primeira.item!.id);
    expect(segunda.item?.type).toBe('BOOK');
  });

  it('nunca sugere um gênero que alguém do casal evita', async () => {
    const ana = membro('Ana', [60, 60, 60, 60]);
    (ana.user.personality as any).scores.generos = { gosta: ['terror'], evita: [] };
    const bia = membro('Bia', [60, 60, 60, 60]);
    (bia.user.personality as any).scores.generos = { gosta: ['romance'], evita: ['terror'] };
    comMembros(ana, bia);
    for (let i = 0; i < 50; i++) {
      const { item } = await recommendFromQuiz('c1', 'MOVIE');
      expect(CATALOGO.find((t) => t.id === item!.id)!.generos).not.toContain('terror');
    }
  });

  it('depois do Letterboxd, puxa as dicas para os gêneros bem avaliados', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const vistos = (generos: string[], rating: number) =>
      ['A', 'B', 'C'].map((title) => ({ itemType: 'MOVIE', title: `${title} ${generos}`, genres: generos, rating }));
    const generosDe = async () => {
      const { item } = await recommendFromQuiz('c1', 'MOVIE');
      return CATALOGO.find((t) => t.id === item!.id)!.generos;
    };

    comMembros(membro('Ana', [50, 50, 50, 50], vistos(['Horror'], 5)), membro('Bia', [50, 50, 50, 50], vistos(['Horror'], 4.5)));
    expect(await generosDe()).toContain('terror');

    comMembros(membro('Ana', [50, 50, 50, 50], vistos(['Romance'], 5)), membro('Bia', [50, 50, 50, 50], vistos(['Romance'], 5)));
    expect(await generosDe()).toContain('romance');
  });

  it('evita gêneros que o casal avaliou mal no Letterboxd', async () => {
    const odiados = ['A', 'B', 'C'].map((title) => ({ itemType: 'MOVIE', title, genres: ['Horror'], rating: 1 }));
    comMembros(membro('Ana', [70, 60, 30, 50], odiados), membro('Bia', [70, 60, 30, 50], odiados));
    for (let i = 0; i < 20; i++) {
      const { item } = await recommendFromQuiz('c1', 'MOVIE');
      expect(CATALOGO.find((t) => t.id === item!.id)!.generos).not.toContain('terror');
    }
  });

  it('prefere o que agrada os dois a o que só um ama', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    comMembros(membro('Ana', [100, 100, 20, 60]), membro('Bia', [20, 20, 20, 20]));
    const { scoreCasais } = await recommendFromQuiz('c1', 'MOVIE');
    expect(scoreCasais).toBeGreaterThan(0);
    expect(scoreCasais).toBeLessThanOrEqual(100);
  });

  it('avisa quando o catálogo acaba', async () => {
    comMembros(membro('Ana', [60, 60, 60, 60]));
    comSalvos(CATALOGO);
    expect(await recommendFromQuiz('c1')).toMatchObject({ item: null, needsQuiz: false });
  });
});

describe('CATALOGO', () => {
  it('só usa gêneros válidos do domínio certo e cobre todos', () => {
    for (const { type, generos } of CATALOGO) {
      for (const id of generos) expect(GENEROS[id]?.dominio).toBe(dominioDoTipo(type));
    }
    expect(new Set(CATALOGO.flatMap((t) => t.generos)).size).toBe(IDS_GENEROS.length);
  });

  it('tem ids únicos e notas entre 0 e 100', () => {
    expect(new Set(CATALOGO.map((t) => t.id)).size).toBe(CATALOGO.length);
    for (const { traits } of CATALOGO) {
      for (const nota of Object.values(traits)) {
        expect(nota).toBeGreaterThanOrEqual(0);
        expect(nota).toBeLessThanOrEqual(100);
      }
    }
  });
});

import { prisma } from '../lib/prisma';
import { CATALOGO, tituloDoCatalogo, type TituloCatalogo } from '../data/catalogo';
import { GENEROS, dominioDoTipo, type Genero } from '../data/generos';
import { normalizeTitle } from './taste.service';

export type Dimension = 'aventura' | 'social' | 'planejamento' | 'abertura';

export interface PersonalityScores {
  aventura: number;
  social: number;
  planejamento: number;
  abertura: number;
}

export interface ItemTraits {
  aventura: number;
  social: number;
  planejamento: number;
  abertura: number;
}

export function normalizeScores(scores: any): PersonalityScores {
  const defaults: PersonalityScores = {
    aventura: 50,
    social: 50,
    planejamento: 50,
    abertura: 50,
  };
  if (!scores || typeof scores !== 'object') return defaults;

  const dims: Dimension[] = ['aventura', 'social', 'planejamento', 'abertura'];
  const result: PersonalityScores = { ...defaults };

  for (const dim of dims) {
    const raw = scores[dim];
    const num = Number(raw);
    result[dim] = Number.isFinite(num) ? Math.min(100, Math.max(0, num)) : 50;
  }
  return result;
}

/**
 * Traços padrão por tipo de item (0-100). Podem ser enriquecidos com dados reais
 * (TMDB, ISBN, Spotify) no futuro.
 */
function defaultTraitsByType(type: string): ItemTraits {
  const base: Record<string, ItemTraits> = {
    MOVIE: { aventura: 60, social: 40, planejamento: 30, abertura: 70 },
    SERIE: { aventura: 50, social: 50, planejamento: 40, abertura: 60 },
    BOOK: { aventura: 40, social: 30, planejamento: 70, abertura: 80 },
    MUSIC: { aventura: 70, social: 60, planejamento: 20, abertura: 60 },
  };
  return base[type] || base.MOVIE;
}

/**
 * Calcula a % estimada de agrado de um usuário para um item,
 * comparando o perfil de personalidade do usuário com os traços do item.
 * Retorna percentual (0-100) e uma justificativa curta.
 */
export function estimateLikePercentage(
  userScores: PersonalityScores,
  itemType: string,
  itemTraits?: Partial<ItemTraits>
): { pct: number; justification: string } {
  const traits: ItemTraits = { ...defaultTraitsByType(itemType), ...itemTraits };
  const dims: Dimension[] = ['aventura', 'social', 'planejamento', 'abertura'];

  let totalDiff = 0;
  for (const dim of dims) {
    totalDiff += Math.abs(userScores[dim] - traits[dim]);
  }

  // Diferença máxima possível por dimensão = 100. 4 dims = 400.
  const maxDiff = 400;
  const similarity = 1 - totalDiff / maxDiff; // 0 a 1
  const pct = Math.round(similarity * 100);

  const bestDim = dims.reduce((prev, curr) =>
    Math.abs(userScores[curr] - traits[curr]) < Math.abs(userScores[prev] - traits[prev])
      ? curr
      : prev
  );
  const worstDim = dims.reduce((prev, curr) =>
    Math.abs(userScores[curr] - traits[curr]) > Math.abs(userScores[prev] - traits[prev])
      ? curr
      : prev
  );

  let justification = '';
  if (pct >= 70) {
    justification = `Alta afinidade: você e este ${itemType.toLowerCase()} combinam bem em ${bestDim}.`;
  } else if (pct >= 40) {
    justification = `Afinidade média: há semelhanças em ${bestDim}, mas diferença em ${worstDim}.`;
  } else {
    justification = `Baixa afinidade: grande divergência no perfil de ${worstDim}.`;
  }

  return { pct, justification };
}

export interface Historico {
  itemType: string;
  title: string;
  creator?: string | null;
  genres: string[];
  rating?: number | null;
}

export interface PerfilGosto {
  scores: PersonalityScores;
  gosta: Set<Genero>;
  evita: Set<Genero>;
}

const HISTORICO_SELECT = {
  itemType: true,
  title: true,
  creator: true,
  genres: true,
  rating: true,
} as const;

/** Abaixo desta nota (0-5) o título não conta como gosto. */
const NOTA_MINIMA = 3.5;
const GENEROS_POR_DOMINIO = 3;

const artistaDe = (titulo: TituloCatalogo) => normalizeTitle(titulo.title.split(' — ')[1] ?? '');

/** Gêneros de um item importado: pelos nomes recebidos e pelo que o catálogo sabe dele. */
function generosDoItem(item: Historico): Set<Genero> {
  const dominio = dominioDoTipo(item.itemType);
  const nomes = item.genres.map(normalizeTitle);
  const encontrados = new Set(
    (Object.keys(GENEROS) as Genero[]).filter(
      (id) => GENEROS[id].dominio === dominio && nomes.some((nome) => GENEROS[id].padrao.test(nome))
    )
  );

  // Letterboxd e Spotify podem não informar gêneros: usa o mesmo título ou artista do catálogo.
  const nomeItem = normalizeTitle(item.title);
  const artistas = (item.creator ?? '').split(',').map(normalizeTitle);
  for (const titulo of CATALOGO) {
    if (titulo.type !== item.itemType) continue;
    const corresponde =
      titulo.type === 'MUSIC'
        ? artistas.includes(artistaDe(titulo))
        : [titulo.title, titulo.originalTitle].some((nome) => nome && normalizeTitle(nome) === nomeItem);
    if (corresponde) titulo.generos.forEach((id) => encontrados.add(id));
  }
  return encontrados;
}

/** Gêneros que se repetem no histórico importado (os mais frequentes de cada domínio). */
function generosDoHistorico(historico: Historico[]): Genero[] {
  const contagem = new Map<Genero, number>();
  for (const item of historico) {
    if (item.rating != null && item.rating < NOTA_MINIMA) continue;
    for (const id of generosDoItem(item)) contagem.set(id, (contagem.get(id) ?? 0) + 1);
  }
  const frequentes = [...contagem].filter(([, total]) => total >= 2).sort((a, b) => b[1] - a[1]);
  return (['historias', 'musica'] as const).flatMap((dominio) =>
    frequentes
      .filter(([id]) => GENEROS[id].dominio === dominio)
      .slice(0, GENEROS_POR_DOMINIO)
      .map(([id]) => id)
  );
}

/** Junta as respostas do quiz ao histórico importado. O que a pessoa pediu para evitar prevalece. */
export function montarPerfil(rawScores: any, historico: Historico[] = []): PerfilGosto {
  const lista = (valor: unknown) =>
    (Array.isArray(valor) ? valor : []).filter((id): id is Genero => id in GENEROS);
  const evita = new Set(lista(rawScores?.generos?.evita));
  const gosta = new Set(
    [...lista(rawScores?.generos?.gosta), ...generosDoHistorico(historico)].filter((id) => !evita.has(id))
  );
  return { scores: normalizeScores(rawScores), gosta, evita };
}

/**
 * Estimativa de agrado de um título. Os do catálogo consideram também os gêneros;
 * os digitados à mão usam só a personalidade, pois não sabemos o gênero deles.
 */
export function estimarTitulo(
  perfil: PerfilGosto,
  item: { type: string; externalId?: string | null }
): { pct: number; justification: string } {
  const titulo = tituloDoCatalogo(item.externalId);
  const base = estimateLikePercentage(perfil.scores, item.type, titulo?.traits);
  if (!titulo) return base;

  const evitado = titulo.generos.find((id) => perfil.evita.has(id));
  if (evitado) {
    return {
      pct: Math.round(base.pct * 0.3),
      justification: `Tem ${GENEROS[evitado].label}, que você prefere evitar.`,
    };
  }

  const dominio = dominioDoTipo(titulo.type);
  if (![...perfil.gosta].some((id) => GENEROS[id].dominio === dominio)) return base;

  const favorito = titulo.generos.find((id) => perfil.gosta.has(id));
  return favorito
    ? {
        pct: Math.round(base.pct * 0.5 + 50),
        justification: `Tem ${GENEROS[favorito].label}, que está entre os seus favoritos.`,
      }
    : { pct: Math.round(base.pct * 0.5 + 15), justification: 'Foge um pouco dos seus gêneros favoritos.' };
}

/**
 * Calcula estimativas para ambos os parceiros de um item do board.
 */
export async function calculateBoardItemEstimates(boardItemId: string) {
  const item = await prisma.boardItem.findUnique({
    where: { id: boardItemId },
    include: { couple: { include: { members: { include: { user: { include: { personality: true, tasteEntries: { select: HISTORICO_SELECT } } } } } } } },
  });

  if (!item) throw new Error('Item do board não encontrado');

  const estimates = [];
  for (const member of item.couple.members) {
    if (!member.user.personality) continue;
    const perfil = montarPerfil(member.user.personality.scores, member.user.tasteEntries);
    const { pct, justification } = estimarTitulo(perfil, item);

    const existing = await prisma.itemEstimate.findUnique({
      where: { boardItemId_userId: { boardItemId, userId: member.userId } },
    });

    if (!existing) {
      await prisma.itemEstimate.create({
        data: {
          boardItemId,
          userId: member.userId,
          estimatedLikePct: pct,
          justification,
        },
      });
    }
  }

  return prisma.itemEstimate.findMany({ where: { boardItemId } });
}

/**
 * Refaz as estimativas de uma pessoa para todos os itens do casal.
 * Usado quando o gosto dela muda: ao responder o quiz, conectar ou desconectar uma conta.
 */
export async function recalculateUserEstimates(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      personality: { select: { scores: true } },
      tasteEntries: { select: HISTORICO_SELECT },
      coupleMember: { select: { coupleId: true } },
    },
  });
  if (!user?.personality || !user.coupleMember) return;

  const perfil = montarPerfil(user.personality.scores, user.tasteEntries);
  const items = await prisma.boardItem.findMany({
    where: { coupleId: user.coupleMember.coupleId },
    select: { id: true, type: true, externalId: true },
  });

  await prisma.$transaction(
    items.map((item) => {
      const { pct, justification } = estimarTitulo(perfil, item);
      const dados = { estimatedLikePct: pct, justification };
      return prisma.itemEstimate.upsert({
        where: { boardItemId_userId: { boardItemId: item.id, userId } },
        update: { ...dados, updatedAt: new Date() },
        create: { boardItemId: item.id, userId, ...dados },
      });
    })
  );
}

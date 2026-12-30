import { prisma } from '../lib/prisma';
import { CATALOGO, tituloDoCatalogo, type TituloCatalogo } from '../data/catalogo';
import { GENEROS, dominioDoTipo, type Genero } from '../data/generos';
import { normalizeTitle } from './taste.service';
import {
  DIMENSOES,
  proximidade,
  similaridade,
  vetorDoCatalogo,
  vetorizar,
  type Dimension,
  type Notas,
  type PesosGenero,
  type Vetor,
} from './vetor.service';

export type { Dimension };
export type PersonalityScores = Notas;
export type ItemTraits = Notas;

export function normalizeScores(scores: any): PersonalityScores {
  const defaults: PersonalityScores = {
    aventura: 50,
    social: 50,
    planejamento: 50,
    abertura: 50,
  };
  if (!scores || typeof scores !== 'object') return defaults;

  const result: PersonalityScores = { ...defaults };

  for (const dim of DIMENSOES) {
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
  const dims = [...DIMENSOES];
  const pct = Math.round(proximidade(vetorizar(userScores), vetorizar(traits)) * 100);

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
  /** Gêneros que dá para citar como favoritos nas explicações. */
  gosta: Set<Genero>;
  evita: Set<Genero>;
  /** Gosto por gênero de -1 a 1 (quiz + histórico). */
  pesos: PesosGenero;
  /** Posição da pessoa no espaço vetorial (personalidade + gosto por gênero). */
  vetor: Vetor;
}

const HISTORICO_SELECT = {
  itemType: true,
  title: true,
  creator: true,
  genres: true,
  rating: true,
} as const;

/** Abaixo desta nota (0-5) o título não conta como favorito. */
const NOTA_MINIMA = 3.5;
const GENEROS_POR_DOMINIO = 3;
/**
 * Divisor das somas por gênero: com poucos itens, cada um conta bastante; com milhares,
 * o gênero precisa ser uma fatia relevante do histórico para virar gosto forte.
 */
const ESCALA_MINIMA = 2;
const FRACAO_DA_ESCALA = 0.15;
/** Quanto o histórico pode mover a personalidade do quiz (no máximo). */
const PESO_MAX_HISTORICO = 0.3;
const PESO_POR_TITULO = 0.05;

const artistaDe = (titulo: TituloCatalogo) => normalizeTitle(titulo.title.split(' — ')[1] ?? '');

/**
 * Quanto um título visto puxa o gosto: nota 5 → +1, 3 → 0, 1 → -1.
 * Sem nota (Spotify, diário sem estrelas), conta como um gosto leve.
 */
export const pesoDaNota = (rating?: number | null) =>
  rating == null ? 0.5 : Math.max(-1, Math.min(1, (rating - 3) / 2));

/** Catálogo indexado por tipo + nome (ou artista, nas músicas): históricos têm milhares de itens. */
const CATALOGO_POR_NOME = new Map<string, TituloCatalogo[]>();
for (const titulo of CATALOGO) {
  const nomes = titulo.type === 'MUSIC' ? [artistaDe(titulo)] : [titulo.title, titulo.originalTitle];
  for (const nome of new Set(nomes.filter(Boolean).map((n) => normalizeTitle(n!)))) {
    const chave = `${titulo.type}:${nome}`;
    CATALOGO_POR_NOME.set(chave, [...(CATALOGO_POR_NOME.get(chave) ?? []), titulo]);
  }
}

/** Títulos do catálogo que correspondem a um item importado (pelo nome ou pelo artista). */
function titulosDoItem(item: Historico): TituloCatalogo[] {
  const nomes =
    item.itemType === 'MUSIC' ? (item.creator ?? '').split(',').map(normalizeTitle) : [normalizeTitle(item.title)];
  return [...new Set(nomes.flatMap((nome) => CATALOGO_POR_NOME.get(`${item.itemType}:${nome}`) ?? []))];
}

/** Gêneros de um item importado: pelos nomes recebidos e pelo que o catálogo sabe dele. */
function generosDoItem(item: Historico, noCatalogo: TituloCatalogo[]): Set<Genero> {
  const dominio = dominioDoTipo(item.itemType);
  const nomes = item.genres.map(normalizeTitle);
  const encontrados = new Set(
    (Object.keys(GENEROS) as Genero[]).filter(
      (id) => GENEROS[id].dominio === dominio && nomes.some((nome) => GENEROS[id].padrao.test(nome))
    )
  );
  // Letterboxd e Spotify podem não informar gêneros: usa o mesmo título ou artista do catálogo.
  for (const titulo of noCatalogo) titulo.generos.forEach((id) => encontrados.add(id));
  return encontrados;
}

interface Aprendizado {
  /** Gêneros que se repetem entre os bem avaliados (os mais frequentes de cada domínio). */
  favoritos: Genero[];
  /** Gosto por gênero de -1 a 1, somando as notas de tudo que foi visto. */
  pesos: PesosGenero;
  /** Média da personalidade dos títulos do catálogo que a pessoa curtiu. */
  centro: PersonalityScores | null;
  /** Quanto esse centro deve pesar (cresce com o número de títulos). */
  pesoCentro: number;
}

function aprenderDoHistorico(historico: Historico[]): Aprendizado {
  const contagem = new Map<Genero, number>();
  const soma = new Map<Genero, number>();
  const centro: PersonalityScores = { aventura: 0, social: 0, planejamento: 0, abertura: 0 };
  let massa = 0;
  let curtidos = 0;
  const porDominio = new Map<string, number>();

  for (const item of historico) {
    const dominio = dominioDoTipo(item.itemType);
    porDominio.set(dominio, (porDominio.get(dominio) ?? 0) + 1);
    const noCatalogo = titulosDoItem(item);
    const peso = pesoDaNota(item.rating);
    for (const id of generosDoItem(item, noCatalogo)) {
      soma.set(id, (soma.get(id) ?? 0) + peso);
      if (item.rating == null || item.rating >= NOTA_MINIMA) contagem.set(id, (contagem.get(id) ?? 0) + 1);
    }
    // Só o que a pessoa curtiu move a personalidade; músicas repetem o artista, então conta uma.
    const titulo = noCatalogo[0];
    if (titulo && peso > 0) {
      for (const dim of DIMENSOES) centro[dim] += titulo.traits[dim] * peso;
      massa += peso;
      curtidos++;
    }
  }

  const frequentes = [...contagem].filter(([, total]) => total >= 2).sort((a, b) => b[1] - a[1]);
  const favoritos = (['historias', 'musica'] as const).flatMap((dominio) =>
    frequentes
      .filter(([id]) => GENEROS[id].dominio === dominio)
      .slice(0, GENEROS_POR_DOMINIO)
      .map(([id]) => id)
  );
  // tanh satura: um título dá um empurrão, vários do mesmo gênero chegam perto de ±1.
  const escala = (id: Genero) =>
    Math.max(ESCALA_MINIMA, FRACAO_DA_ESCALA * (porDominio.get(GENEROS[id].dominio) ?? 0));
  const pesos = Object.fromEntries(
    [...soma].map(([id, total]) => [id, Math.tanh(total / escala(id))])
  ) as PesosGenero;
  if (massa > 0) for (const dim of DIMENSOES) centro[dim] /= massa;

  return {
    favoritos,
    pesos,
    centro: massa > 0 ? centro : null,
    pesoCentro: Math.min(PESO_MAX_HISTORICO, curtidos * PESO_POR_TITULO),
  };
}

/**
 * Junta as respostas do quiz ao histórico importado. O histórico ajusta a personalidade
 * e o gosto por gênero; o que a pessoa marcou no quiz (gosta/evita) prevalece.
 */
export function montarPerfil(rawScores: any, historico: Historico[] = []): PerfilGosto {
  const lista = (valor: unknown) =>
    (Array.isArray(valor) ? valor : []).filter((id): id is Genero => id in GENEROS);
  const evita = new Set(lista(rawScores?.generos?.evita));
  const declarados = lista(rawScores?.generos?.gosta);
  const aprendido = aprenderDoHistorico(historico);

  const scores = normalizeScores(rawScores);
  if (aprendido.centro) {
    for (const dim of DIMENSOES) {
      scores[dim] = (1 - aprendido.pesoCentro) * scores[dim] + aprendido.pesoCentro * aprendido.centro[dim];
    }
  }

  const pesos: PesosGenero = { ...aprendido.pesos };
  for (const id of declarados) pesos[id] = 1;
  for (const id of evita) pesos[id] = -1;

  const gosta = new Set([...declarados, ...aprendido.favoritos].filter((id) => !evita.has(id)));
  return { scores, gosta, evita, pesos, vetor: vetorizar(scores, pesos) };
}

/**
 * Estimativa de agrado de um título. Os do catálogo são comparados no espaço vetorial
 * (personalidade + gêneros); os digitados à mão usam só a personalidade, pois não
 * sabemos o gênero deles.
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

  const { valor, genero } = similaridade(perfil.vetor, vetorDoCatalogo(titulo), dominioDoTipo(titulo.type));
  if (genero === null) return base;

  const pct = Math.round(valor * 100);
  const favorito = titulo.generos.find((id) => perfil.gosta.has(id));
  if (favorito) {
    return { pct, justification: `Tem ${GENEROS[favorito].label}, que está entre os seus favoritos.` };
  }
  if (genero > 0) return { pct, justification: 'Lembra o que você costuma curtir.' };
  if (titulo.generos.some((id) => (perfil.pesos[id] ?? 0) < 0)) {
    return { pct, justification: 'Tem gêneros que você costuma avaliar mal.' };
  }
  return { pct, justification: 'Foge um pouco dos seus gêneros favoritos.' };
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

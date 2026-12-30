import { CATALOGO, type TituloCatalogo } from '../data/catalogo';
import { GENEROS, IDS_GENEROS, dominioDoTipo, type Dominio, type Genero } from '../data/generos';

export const DIMENSOES = ['aventura', 'social', 'planejamento', 'abertura'] as const;
export type Dimension = (typeof DIMENSOES)[number];
export type Notas = Record<Dimension, number>;
/** Gosto por gênero, de -1 (não curte) a 1 (adora). Gênero ausente = sem opinião. */
export type PesosGenero = Partial<Record<Genero, number>>;

/**
 * Pessoas e títulos vivem no mesmo espaço: as 4 dimensões do quiz (0 a 1)
 * seguidas de um eixo por gênero. Recomendar é buscar os títulos mais próximos.
 */
export type Vetor = number[];
export const EIXOS: readonly string[] = [...DIMENSOES, ...IDS_GENEROS];

const POSICAO = new Map(IDS_GENEROS.map((id, i) => [id, DIMENSOES.length + i]));
const eixosDe = (dominio: Dominio) =>
  IDS_GENEROS.filter((id) => GENEROS[id].dominio === dominio).map((id) => POSICAO.get(id)!);
const EIXOS_DO_DOMINIO: Record<Dominio, number[]> = { historias: eixosDe('historias'), musica: eixosDe('musica') };

/** O quanto o gênero pode puxar a nota: metade da distância até 100% (ou até 0%). */
export const PESO_GENERO = 0.5;
/** Fugir de todos os favoritos conta contra, na proporção do gosto mais forte. */
const PENALIDADE_SEM_FAVORITO = 0.4;
/** No casal, a nota mais baixa pesa: a dica tem que agradar os dois. */
const PESO_DO_MENOR = 0.3;

export function vetorizar(notas: Notas, generos: PesosGenero = {}): Vetor {
  const vetor: Vetor = new Array(EIXOS.length).fill(0);
  DIMENSOES.forEach((dim, i) => (vetor[i] = notas[dim] / 100));
  for (const [id, peso] of Object.entries(generos)) {
    const posicao = POSICAO.get(id as Genero);
    if (posicao !== undefined && peso) vetor[posicao] = peso;
  }
  return vetor;
}

export const vetorDoTitulo = (titulo: Pick<TituloCatalogo, 'traits' | 'generos'>): Vetor =>
  vetorizar(titulo.traits, Object.fromEntries(titulo.generos.map((id) => [id, 1])));

/** Índice do catálogo, calculado uma vez. */
const INDICE = new Map(CATALOGO.map((titulo) => [titulo.id, vetorDoTitulo(titulo)]));
export const vetorDoCatalogo = (titulo: TituloCatalogo): Vetor => INDICE.get(titulo.id) ?? vetorDoTitulo(titulo);

/** 1 = personalidades idênticas, 0 = opostas em todas as dimensões (distância de Manhattan). */
export function proximidade(a: Vetor, b: Vetor): number {
  let distancia = 0;
  for (let i = 0; i < DIMENSOES.length; i++) distancia += Math.abs(a[i] - b[i]);
  return 1 - distancia / DIMENSOES.length;
}

/**
 * Afinidade de gênero, de -1 a 1, nos eixos do domínio do título: o gosto mais forte entre
 * os gêneros dele somado ao mais negativo. Não usa cosseno de propósito: quem curte muitos
 * gêneros não deve ser penalizado, nem um título por ter um gênero a mais.
 * null quando a pessoa não tem gosto nenhum nesse domínio.
 */
export function afinidadeDeGenero(pessoa: Vetor, titulo: Vetor, dominio: Dominio): number | null {
  const eixos = EIXOS_DO_DOMINIO[dominio];
  if (eixos.every((i) => pessoa[i] === 0)) return null;
  const doTitulo = eixos.filter((i) => titulo[i] > 0).map((i) => pessoa[i]);
  const melhor = Math.max(0, ...doTitulo);
  const pior = Math.min(0, ...doTitulo);
  if (melhor === 0 && pior === 0) {
    return -PENALIDADE_SEM_FAVORITO * Math.max(0, ...eixos.map((i) => pessoa[i]));
  }
  return Math.max(-1, Math.min(1, melhor + pior));
}

/**
 * Afinidade (0 a 1) de uma pessoa com um título. Parte da proximidade de personalidade, e o
 * gênero puxa para cima (rumo a 1) ou para baixo (rumo a 0). Gostos de música não contam
 * para filmes e vice-versa. `genero` é null quando a pessoa não tem gosto no domínio.
 */
export function similaridade(pessoa: Vetor, titulo: Vetor, dominio: Dominio) {
  const personalidade = proximidade(pessoa, titulo);
  const genero = afinidadeDeGenero(pessoa, titulo, dominio);
  if (genero === null) return { valor: personalidade, genero };
  const espaco = genero > 0 ? 1 - personalidade : personalidade;
  return { valor: personalidade + PESO_GENERO * genero * espaco, genero };
}

/** Junta as afinidades de cada pessoa numa nota do casal. */
export function afinidadeDoCasal(valores: number[]): number {
  if (valores.length === 0) return 0;
  const media = valores.reduce((a, b) => a + b, 0) / valores.length;
  return (1 - PESO_DO_MENOR) * media + PESO_DO_MENOR * Math.min(...valores);
}

/** Os k títulos mais próximos do casal, do mais para o menos compatível. */
export function buscarMaisProximos(pessoas: Vetor[], titulos: TituloCatalogo[], k: number) {
  return titulos
    .map((titulo) => {
      const vetor = vetorDoCatalogo(titulo);
      const dominio = dominioDoTipo(titulo.type);
      const valores = pessoas.map((pessoa) => similaridade(pessoa, vetor, dominio).valor);
      return { titulo, score: afinidadeDoCasal(valores) };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}

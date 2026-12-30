import type { gotScraping as GotScraping } from 'got-scraping' with { 'resolution-mode': 'import' };
import { LinkError } from './spotify.service';

/**
 * Lê o histórico completo de um perfil público do Letterboxd. As páginas de filmes do
 * perfil ficam atrás de uma verificação anti-robô que recusa o fetch comum; o got-scraping
 * (open source, da Apify) imita os cabeçalhos e a assinatura TLS de um navegador.
 */

const BASE = 'https://letterboxd.com';
/** Um pedido por vez, espaçados: é o site de outra pessoa, não uma API. */
const INTERVALO_MS = 500;
const TIMEOUT_MS = 15_000;
/** 72 filmes por página: até 3.600 filmes por perfil. */
export const MAX_PAGINAS = 50;
/** A verificação às vezes pega uma assinatura sorteada; outra tentativa costuma passar. */
const TENTATIVAS = 3;
const NAVEGADOR = { browsers: ['chrome' as const], devices: ['desktop' as const], operatingSystems: ['windows' as const] };

/** Gêneros do Letterboxd que o app reconhece (ver data/generos.ts), pelo slug da URL. */
export const GENEROS_LETTERBOXD: Record<string, string> = {
  romance: 'Romance',
  comedy: 'Comedy',
  drama: 'Drama',
  thriller: 'Thriller',
  mystery: 'Mystery',
  crime: 'Crime',
  horror: 'Horror',
  'science-fiction': 'Science Fiction',
  fantasy: 'Fantasy',
  action: 'Action',
  adventure: 'Adventure',
  animation: 'Animation',
};

export interface FilmeDoPerfil {
  slug: string;
  title: string;
  year?: number;
  /** De 0,5 a 5 estrelas. */
  rating?: number;
  genres: string[];
}

export type Baixar = (url: string) => Promise<string | null>;

// O got-scraping só é publicado como ESM; o import() dinâmico funciona a partir do CommonJS.
let cliente: Promise<typeof GotScraping> | undefined;
const carregarCliente = () => (cliente ??= import('got-scraping').then(({ gotScraping }) => gotScraping));

let fila: Promise<unknown> = Promise.resolve();
function naFila<T>(tarefa: () => Promise<T>): Promise<T> {
  const vez = fila.then(tarefa);
  fila = vez.catch(() => undefined).then(() => new Promise((ok) => setTimeout(ok, INTERVALO_MS)));
  return vez;
}

const ehDesafio = (html: string) => /<title>Just a moment/i.test(html);

/** HTML da página; null se ela não existe. */
export const baixarComNavegador: Baixar = async (url) => {
  const got = await carregarCliente();
  for (let tentativa = 0; tentativa < TENTATIVAS; tentativa++) {
    const resposta = await naFila(() =>
      got({ url, throwHttpErrors: false, timeout: { request: TIMEOUT_MS }, headerGeneratorOptions: NAVEGADOR })
    );
    if (resposta.statusCode === 404) return null;
    if (resposta.statusCode === 200 && !ehDesafio(resposta.body)) return resposta.body;
  }
  throw new LinkError('O Letterboxd não deixou ler seu histórico agora. Tente mais tarde.', 502);
};

const decodificar = (texto: string) =>
  texto
    .replace(/&#(\d+);/g, (_, codigo) => String.fromCodePoint(Number(codigo)))
    .replace(/&#x([0-9a-f]+);/gi, (_, codigo) => String.fromCodePoint(parseInt(codigo, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

/** Filmes de uma página de grade (/usuario/films/...) e o número da última página. */
export function parsePaginaDeFilmes(html: string): { filmes: FilmeDoPerfil[]; ultimaPagina: number } {
  const filmes = html
    .split('<li class="griditem">')
    .slice(1)
    .flatMap((trecho) => {
      const item = trecho.split('</li>')[0];
      const slug = item.match(/data-item-slug="([^"]+)"/)?.[1];
      const nome = item.match(/data-item-name="([^"]+)"/)?.[1];
      if (!slug || !nome) return [];
      const [, title, ano] = decodificar(nome).match(/^(.*?)(?: \((\d{4})\))?$/)!;
      const nota = Number(item.match(/\brated-(\d+)\b/)?.[1]);
      return [{ slug, title, year: ano ? Number(ano) : undefined, rating: nota ? nota / 2 : undefined, genres: [] }];
    });
  const paginas = [...html.matchAll(/\/page\/(\d+)\//g)].map(([, numero]) => Number(numero));
  return { filmes, ultimaPagina: Math.max(1, ...paginas) };
}

/** Percorre todas as páginas de uma grade. false se a primeira não existe. */
async function percorrer(baixar: Baixar, caminho: string, aoLer: (filmes: FilmeDoPerfil[]) => void) {
  const primeira = await baixar(`${BASE}${caminho}`);
  if (primeira === null) return false;
  const { filmes, ultimaPagina } = parsePaginaDeFilmes(primeira);
  aoLer(filmes);
  for (let pagina = 2; pagina <= Math.min(ultimaPagina, MAX_PAGINAS); pagina++) {
    const html = await baixar(`${BASE}${caminho}page/${pagina}/`);
    if (html === null) break;
    aoLer(parsePaginaDeFilmes(html).filmes);
  }
  return true;
}

/**
 * Todos os filmes marcados como vistos, com nota, e os gêneros de cada um. Os gêneros vêm
 * das grades filtradas do próprio perfil (/usuario/films/genre/horror/): umas dezenas de
 * páginas, em vez de abrir a página de cada filme.
 */
export async function lerHistoricoCompleto(
  username: string,
  aoProgredir: (filmes: number) => void = () => {},
  baixar: Baixar = baixarComNavegador
): Promise<FilmeDoPerfil[]> {
  const filmes = new Map<string, FilmeDoPerfil>();
  const existe = await percorrer(baixar, `/${username}/films/`, (lidos) => {
    for (const filme of lidos) filmes.set(filme.slug, filme);
    aoProgredir(filmes.size);
  });
  if (!existe) throw new LinkError(`Não encontrei o perfil "${username}" no Letterboxd.`, 404);

  for (const [slug, genero] of Object.entries(GENEROS_LETTERBOXD)) {
    await percorrer(baixar, `/${username}/films/genre/${slug}/`, (lidos) => {
      for (const { slug: filme } of lidos) filmes.get(filme)?.genres.push(genero);
    });
  }
  return [...filmes.values()];
}

import { prisma } from '../lib/prisma';
import { LinkError } from './spotify.service';
import { saveTasteEntries } from './taste.service';
import { lerHistoricoCompleto, type Baixar } from './letterboxd-scraper.service';

interface LetterboxdEntry {
  title: string;
  year?: number;
  type: 'MOVIE' | 'SERIE';
  rating?: number;
  genres?: string[];
  /** Página do filme: slug do diário ou link boxd.it do CSV. Usada para buscar os gêneros. */
  url?: string;
}

const TIMEOUT_MS = 10_000;
const TIMEOUT_FILME_MS = 4_000;
/** O app desiste em 15 s: depois disto não começa novas buscas (ficam para a próxima). */
const ORCAMENTO_GENEROS_MS = 7_000;
/** Páginas de filme lidas por sincronização: o resto fica para a próxima. */
const MAX_FILMES_POR_SYNC = 60;
const BUSCAS_SIMULTANEAS = 4;

/** Aceita "usuario", "@usuario" ou o link do perfil. */
export function parseLetterboxdUsername(input: string): string | null {
  const limpo = input
    .trim()
    .replace(/^(https?:\/\/)?(www\.)?letterboxd\.com\//i, '')
    .replace(/^@/, '')
    .split(/[/?#]/)[0];
  return /^\w{2,30}$/.test(limpo) ? limpo.toLowerCase() : null;
}

/**
 * O Letterboxd não oferece login para apps: a conta é vinculada pelo nome de usuário.
 * Conectar lê na hora o diário público (RSS), com as atividades recentes; depois,
 * importarHistoricoCompleto lê todos os filmes do perfil em segundo plano.
 */
export async function connectLetterboxd(userId: string, input: string) {
  const username = parseLetterboxdUsername(input);
  if (!username) throw new LinkError('Informe um nome de usuário válido do Letterboxd.');

  const items = await fetchDiary(username);
  const link = { providerId: username, connectedAt: new Date() };
  await prisma.linkAccount.upsert({
    where: { userId_provider: { userId, provider: 'LETTERBOXD' } },
    update: link,
    create: { userId, provider: 'LETTERBOXD', ...link },
  });
  return { username, synced: await saveHistory(userId, items) };
}

export async function syncLetterboxd(userId: string): Promise<{ username: string; synced: number }> {
  const link = await prisma.linkAccount.findUnique({
    where: { userId_provider: { userId, provider: 'LETTERBOXD' } },
  });
  if (!link?.providerId) throw new LinkError('Conecte sua conta do Letterboxd primeiro.', 409);
  return { username: link.providerId, synced: await saveHistory(userId, await fetchDiary(link.providerId)) };
}

/** Importações em andamento, por usuário, com quantos filmes já foram lidos. */
const importacoes = new Map<string, { filmes: number }>();

export const importacaoEmAndamento = (userId: string) => importacoes.get(userId) ?? null;

/**
 * Lê todos os filmes do perfil (leva de segundos a alguns minutos) e grava no histórico.
 * Devolve quantos filmes salvou; null se já havia uma importação ou se a conta foi
 * desconectada no meio do caminho.
 */
export async function importarHistoricoCompleto(
  userId: string,
  username: string,
  baixar?: Baixar
): Promise<number | null> {
  if (importacoes.has(userId)) return null;
  const progresso = { filmes: 0 };
  importacoes.set(userId, progresso);
  try {
    const filmes = await lerHistoricoCompleto(username, (lidos) => (progresso.filmes = lidos), baixar);
    const link = await prisma.linkAccount.findUnique({
      where: { userId_provider: { userId, provider: 'LETTERBOXD' } },
    });
    if (link?.providerId !== username) return null;
    return await saveHistory(userId, filmes.map((filme) => ({ ...filme, type: 'MOVIE' as const })));
  } finally {
    importacoes.delete(userId);
  }
}

/** Importa o CSV exportado pelo Letterboxd (watched.csv, ratings.csv ou diary.csv). */
export async function importLetterboxdCsv(userId: string, csv: string): Promise<number> {
  const items = parseCSV(csv);
  if (items.length === 0) throw new LinkError('Não encontrei nenhum filme nesse CSV.');
  return saveHistory(userId, items);
}

const idDoFilme = (entry: LetterboxdEntry) => `letterboxd:${normalizeTitle(entry.title)}:${entry.year ?? ''}`;

/** São títulos já vistos: entram nos gostos, não nos Salvos. */
async function saveHistory(userId: string, items: LetterboxdEntry[]): Promise<number> {
  const completos = await completarGeneros(userId, items);
  return saveTasteEntries(userId, 'LETTERBOXD', completos.map((entry) => ({
    externalId: idDoFilme(entry),
    itemType: entry.type,
    title: entry.title,
    genres: entry.genres ?? [],
    rating: entry.rating,
  })));
}

/**
 * O diário e o CSV não trazem gêneros, e sem eles o histórico quase não ajuda nas dicas.
 * Reaproveita os já buscados e lê a página pública dos filmes que faltam.
 */
async function completarGeneros(userId: string, items: LetterboxdEntry[]): Promise<LetterboxdEntry[]> {
  const salvos = await prisma.tasteEntry.findMany({
    where: { userId, source: 'LETTERBOXD', NOT: { genres: { isEmpty: true } } },
    select: { externalId: true, genres: true },
  });
  const conhecidos = new Map(salvos.map(({ externalId, genres }) => [externalId, genres]));

  const completos = items.map((entry) =>
    entry.genres?.length ? entry : { ...entry, genres: conhecidos.get(idDoFilme(entry)) ?? [] }
  );
  const faltando = completos.filter((entry) => entry.genres!.length === 0 && entry.url).slice(0, MAX_FILMES_POR_SYNC);
  const limite = Date.now() + ORCAMENTO_GENEROS_MS;
  for (let i = 0; i < faltando.length && Date.now() < limite; i += BUSCAS_SIMULTANEAS) {
    await Promise.all(
      faltando.slice(i, i + BUSCAS_SIMULTANEAS).map(async (entry) => {
        entry.genres = await fetchFilmGenres(entry.url!);
      })
    );
  }
  return completos;
}

/** Gêneros da página do filme; vazio se ela não abrir (não impede a sincronização). */
export async function fetchFilmGenres(url: string): Promise<string[]> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_FILME_MS) });
    return response.ok ? parseFilmGenres(await response.text()) : [];
  } catch {
    return [];
  }
}

/** A página traz os dados do filme em JSON-LD: "genre":["Action","Science Fiction"]. */
export function parseFilmGenres(html: string): string[] {
  const lista = html.match(/"genre"\s*:\s*\[([^\]]*)\]/)?.[1] ?? '';
  return [...lista.matchAll(/"([^"]+)"/g)].map(([, genre]) => genre).slice(0, 10);
}

/** Só aceita links do próprio Letterboxd, para não buscar endereços arbitrários. */
function filmUrl(link?: string): string | undefined {
  if (!link) return undefined;
  const slug = link.match(/^https:\/\/letterboxd\.com\/(?:\w+\/)?film\/([\w-]+)/)?.[1];
  if (slug) return `https://letterboxd.com/film/${slug}/`;
  return /^https:\/\/boxd\.it\/\w+$/.test(link) ? link : undefined;
}

async function fetchDiary(username: string): Promise<LetterboxdEntry[]> {
  const response = await fetch(`https://letterboxd.com/${username}/rss/`, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (response.status === 404) {
    throw new LinkError(`Não encontrei o perfil "${username}" no Letterboxd.`, 404);
  }
  if (!response.ok) {
    throw new LinkError('O Letterboxd não respondeu agora. Tente mais tarde.', 502);
  }
  return parseDiary(await response.text());
}

const decodeXml = (texto: string) =>
  texto
    .replace(/&#(\d+);/g, (_, codigo) => String.fromCodePoint(Number(codigo)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');

export function parseDiary(xml: string): LetterboxdEntry[] {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].flatMap(([, item]) => {
    const campo = (nome: string) =>
      item.match(new RegExp(`<letterboxd:${nome}>([^<]*)</letterboxd:${nome}>`))?.[1].trim();
    const title = campo('filmTitle');
    if (!title) return []; // listas publicadas também aparecem no feed
    return [{
      title: decodeXml(title),
      type: 'MOVIE' as const,
      year: Number(campo('filmYear')) || undefined,
      rating: Number(campo('memberRating')) || undefined,
      url: filmUrl(item.match(/<link>([^<]*)<\/link>/)?.[1].trim()),
    }];
  });
}

function parseCSV(csv: string): LetterboxdEntry[] {
  const lines = csv.replace(/^\uFEFF/, '').trim().split(/\r?\n/);
  if (lines.length < 2) return [];

  const header = parseCSVRow(lines[0]).map((h) => h.trim().toLowerCase());
  const items: LetterboxdEntry[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCSVRow(lines[i]).map((c) => c.trim());
    const row: Record<string, string> = {};
    header.forEach((h, idx) => {
      row[h] = cols[idx] ?? '';
    });

    items.push({
      title: row.title || row.name || row['título'] || '',
      year: row.year ? Number(row.year) : undefined,
      type: (row.type || row['tipo'] || 'MOVIE').toUpperCase() === 'SERIE' ? 'SERIE' : 'MOVIE',
      rating: row.rating ? Number(row.rating) : undefined,
      genres: (row.genres || row.tags || '')
        .split(/[;|]/)
        .map((genre) => genre.trim())
        .filter(Boolean)
        .slice(0, 10),
      url: filmUrl(row['letterboxd uri']),
    });
  }

  return items.filter((item) => item.title);
}

function parseCSVRow(line: string): string[] {
  const columns: string[] = [];
  let value = '';
  let quoted = false;

  for (let index = 0; index < line.length; index++) {
    const character = line[index];
    if (character === '"') {
      if (quoted && line[index + 1] === '"') {
        value += '"';
        index++;
      } else {
        quoted = !quoted;
      }
    } else if (character === ',' && !quoted) {
      columns.push(value);
      value = '';
    } else {
      value += character;
    }
  }

  columns.push(value);
  return columns;
}

function normalizeTitle(title: string): string {
  return title.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

import { prisma } from '../lib/prisma';
import { LinkError } from './spotify.service';
import { saveTasteEntries } from './taste.service';

interface LetterboxdEntry {
  title: string;
  year?: number;
  type: 'MOVIE' | 'SERIE';
  rating?: number;
  genres?: string[];
}

const TIMEOUT_MS = 10_000;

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
 * O Letterboxd não oferece login para apps: a conta é vinculada pelo nome de usuário,
 * lendo o diário público (RSS), que traz só as atividades mais recentes.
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

export async function syncLetterboxd(userId: string): Promise<number> {
  const link = await prisma.linkAccount.findUnique({
    where: { userId_provider: { userId, provider: 'LETTERBOXD' } },
  });
  if (!link?.providerId) throw new LinkError('Conecte sua conta do Letterboxd primeiro.', 409);
  return saveHistory(userId, await fetchDiary(link.providerId));
}

/** Importa o CSV exportado pelo Letterboxd (watched.csv, ratings.csv ou diary.csv). */
export async function importLetterboxdCsv(userId: string, csv: string): Promise<number> {
  const items = parseCSV(csv);
  if (items.length === 0) throw new LinkError('Não encontrei nenhum filme nesse CSV.');
  return saveHistory(userId, items);
}

/** São títulos já vistos: entram nos gostos, não nos Salvos. */
function saveHistory(userId: string, items: LetterboxdEntry[]): Promise<number> {
  return saveTasteEntries(userId, 'LETTERBOXD', items.map((entry) => ({
    externalId: `letterboxd:${normalizeTitle(entry.title)}:${entry.year ?? ''}`,
    itemType: entry.type,
    title: entry.title,
    genres: entry.genres ?? [],
    rating: entry.rating,
  })));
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

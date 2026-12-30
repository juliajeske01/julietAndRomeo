import { prisma } from '../lib/prisma';
import { signToken, verifyToken } from '../lib/jwt';
import { saveTasteEntries } from './taste.service';
import { generosDoArtista } from './deezer.service';

const CLIENT_ID = process.env.SPOTIFY_CLIENT_ID ?? '';
const CLIENT_SECRET = process.env.SPOTIFY_CLIENT_SECRET ?? '';
// O Spotify devolve o usuário direto para o app, que envia o código para /links/spotify/exchange.
const REDIRECT_URI = 'romeujulieta://links';
const SCOPES = 'user-top-read user-read-recently-played';
const TIMEOUT_MS = 10_000;

/** Erro com mensagem que pode ser mostrada ao usuário. */
export class LinkError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

const EXPIRADO = 'A conexão com o Spotify expirou. Conecte novamente.';
const NAO_LIBERADA =
  'Esta conta do Spotify não foi liberada. A conexão só funciona com Spotify Premium e com a conta cadastrada pelo dono do app.';
/** Artistas consultados no Deezer por sincronização; o resto fica para a próxima. */
const MAX_ARTISTAS_POR_SYNC = 80;

/** As credenciais do Spotify têm 32 caracteres hexadecimais; valores de exemplo não contam. */
export function isSpotifyConfigured(): boolean {
  return [CLIENT_ID, CLIENT_SECRET].every((valor) => /^[0-9a-f]{32}$/i.test(valor));
}

export function getSpotifyAuth(userId: string) {
  if (!isSpotifyConfigured()) {
    throw new LinkError('O Spotify ainda não foi configurado neste app.', 503);
  }
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: CLIENT_ID,
    redirect_uri: REDIRECT_URI,
    scope: SCOPES,
    // Assinado: impede que alguém vincule a própria conta Spotify a outro usuário.
    state: signToken({ spotifyUserId: userId }, '10m'),
  });
  return {
    authUrl: `https://accounts.spotify.com/authorize?${params.toString()}`,
    redirectUri: REDIRECT_URI,
  };
}

async function requestToken(body: Record<string, string>) {
  const response = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: `Basic ${Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString('base64')}`,
    },
    body: new URLSearchParams(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    console.error('Spotify token:', response.status, await response.text());
    return { ok: false as const, status: response.status };
  }
  const data = (await response.json()) as { access_token: string; refresh_token?: string };
  return { ok: true as const, data };
}

export async function connectSpotify(userId: string, code: string, state: string) {
  let dono: unknown;
  try {
    dono = verifyToken(state).spotifyUserId;
  } catch {
    dono = null;
  }
  if (dono !== userId) {
    throw new LinkError('Este pedido de conexão expirou. Tente conectar de novo.');
  }

  const token = await requestToken({
    grant_type: 'authorization_code',
    code,
    redirect_uri: REDIRECT_URI,
  });
  if (!token.ok) throw new LinkError('O Spotify não autorizou a conexão. Tente novamente.', 502);

  const tokens = {
    accessToken: token.data.access_token,
    refreshToken: token.data.refresh_token ?? null,
    connectedAt: new Date(),
  };
  await prisma.linkAccount.upsert({
    where: { userId_provider: { userId, provider: 'SPOTIFY' } },
    update: tokens,
    create: { userId, provider: 'SPOTIFY', ...tokens },
  });
}

/** Renova o acesso (dura 1 hora). Se o Spotify recusar, a conta precisa ser conectada de novo. */
async function renovarAcesso(userId: string, refreshToken: string | null): Promise<string> {
  const token = refreshToken
    ? await requestToken({ grant_type: 'refresh_token', refresh_token: refreshToken })
    : { ok: false as const, status: 400 };
  if (!token.ok) {
    if (token.status >= 500 || token.status === 429) {
      throw new LinkError('O Spotify está indisponível agora. Tente mais tarde.', 502);
    }
    await prisma.linkAccount.update({
      where: { userId_provider: { userId, provider: 'SPOTIFY' } },
      data: { accessToken: null, refreshToken: null },
    });
    throw new LinkError(EXPIRADO, 409);
  }

  await prisma.linkAccount.update({
    where: { userId_provider: { userId, provider: 'SPOTIFY' } },
    data: {
      accessToken: token.data.access_token,
      // Nem sempre vem um novo; nesse caso o atual continua valendo.
      refreshToken: token.data.refresh_token ?? refreshToken,
    },
  });
  return token.data.access_token;
}

interface SpotifyTrack {
  id: string;
  name: string;
  artists: { id: string; name: string }[];
}

/**
 * Lê o histórico: os mais ouvidos das últimas 4 semanas, 6 meses e de sempre, mais as
 * 50 últimas tocadas. Uma música que aparece em vários deles conta uma vez.
 * Os gêneros chegam depois, por completarGenerosSpotify.
 */
export async function syncSpotifyTaste(userId: string): Promise<{ synced: number; artistas: Map<string, string[]> }> {
  const link = await prisma.linkAccount.findUnique({
    where: { userId_provider: { userId, provider: 'SPOTIFY' } },
  });
  if (!link?.accessToken) throw new LinkError('Conecte sua conta do Spotify primeiro.', 409);

  const caminhos = [
    ...['short_term', 'medium_term', 'long_term'].map((periodo) => `/me/top/tracks?limit=50&time_range=${periodo}`),
    '/me/player/recently-played?limit=50',
  ];
  const buscar = (accessToken: string) =>
    Promise.all(
      caminhos.map((caminho) =>
        fetch(`https://api.spotify.com/v1${caminho}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: AbortSignal.timeout(TIMEOUT_MS),
        })
      )
    );

  let respostas = await buscar(link.accessToken);
  if (respostas.some(({ status }) => status === 401)) {
    respostas = await buscar(await renovarAcesso(userId, link.refreshToken));
  }
  // As tocadas recentemente são extras: contas conectadas antes dessa permissão recebem 403 nelas.
  const [maisOuvidas, recentes] = [respostas.slice(0, 3), respostas[3]];
  if (maisOuvidas.some(({ status }) => status === 403)) throw new LinkError(NAO_LIBERADA, 403);
  if (maisOuvidas.some(({ ok }) => !ok)) {
    throw new LinkError('O Spotify não conseguiu enviar suas músicas agora. Tente mais tarde.', 502);
  }

  const listas = await Promise.all(
    maisOuvidas.map(async (resposta) => ((await resposta.json()) as { items: SpotifyTrack[] }).items)
  );
  if (recentes.ok) {
    const { items } = (await recentes.json()) as { items: { track: SpotifyTrack }[] };
    listas.push(items.map(({ track }) => track));
  }
  const tracks = new Map(listas.flat().filter((track) => track?.id).map((track) => [track.id, track]));

  // Ressincronizar não pode apagar os gêneros já descobertos.
  const salvos = await prisma.tasteEntry.findMany({
    where: { userId, source: 'SPOTIFY', NOT: { genres: { isEmpty: true } } },
    select: { externalId: true, genres: true },
  });
  const generosSalvos = new Map(salvos.map(({ externalId, genres }) => [externalId, genres]));

  const synced = await saveTasteEntries(
    userId,
    'SPOTIFY',
    [...tracks.values()].map((track) => ({
      externalId: track.id,
      itemType: 'MUSIC' as const,
      title: track.name,
      creator: track.artists.map((artist) => artist.name).join(', '),
      genres: generosSalvos.get(track.id) ?? [],
    }))
  );

  // Artista principal → músicas dele ainda sem gênero.
  const artistas = new Map<string, string[]>();
  for (const track of tracks.values()) {
    const artista = track.artists[0]?.name;
    if (!artista || generosSalvos.has(track.id)) continue;
    artistas.set(artista, [...(artistas.get(artista) ?? []), track.id]);
  }
  return { synced, artistas };
}

/**
 * Busca no Deezer os gêneros dos artistas e grava nas músicas. Demora (o Deezer limita
 * os pedidos), por isso roda depois da resposta ao app. Devolve quantas músicas ganharam gênero.
 */
export async function completarGenerosSpotify(userId: string, artistas: Map<string, string[]>): Promise<number> {
  // Os artistas com mais músicas primeiro: são os que mais dizem sobre o gosto.
  const fila = [...artistas].sort((a, b) => b[1].length - a[1].length).slice(0, MAX_ARTISTAS_POR_SYNC);
  let atualizadas = 0;
  for (const [artista, ids] of fila) {
    const genres = await generosDoArtista(artista);
    if (!genres?.length) continue;
    const { count } = await prisma.tasteEntry.updateMany({
      where: { userId, source: 'SPOTIFY', externalId: { in: ids } },
      data: { genres },
    });
    atualizadas += count;
  }
  return atualizadas;
}

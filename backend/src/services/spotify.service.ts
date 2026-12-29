import { prisma } from '../lib/prisma';
import { signToken, verifyToken } from '../lib/jwt';
import { saveTasteEntries } from './taste.service';

const CLIENT_ID = process.env.SPOTIFY_CLIENT_ID ?? '';
const CLIENT_SECRET = process.env.SPOTIFY_CLIENT_SECRET ?? '';
// O Spotify devolve o usuário direto para o app, que envia o código para /links/spotify/exchange.
const REDIRECT_URI = 'romeujulieta://links';
const SCOPES = 'user-top-read';
const TIMEOUT_MS = 10_000;

/** Erro com mensagem que pode ser mostrada ao usuário. */
export class LinkError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

const EXPIRADO = 'A conexão com o Spotify expirou. Conecte novamente.';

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

export async function syncSpotifyTaste(userId: string): Promise<number> {
  const link = await prisma.linkAccount.findUnique({
    where: { userId_provider: { userId, provider: 'SPOTIFY' } },
  });
  if (!link?.accessToken) throw new LinkError('Conecte sua conta do Spotify primeiro.', 409);

  const buscar = (accessToken: string) =>
    Promise.all(
      ['tracks', 'artists'].map((tipo) =>
        fetch(`https://api.spotify.com/v1/me/top/${tipo}?limit=50&time_range=medium_term`, {
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: AbortSignal.timeout(TIMEOUT_MS),
        })
      )
    );

  let respostas = await buscar(link.accessToken);
  if (respostas.some(({ status }) => status === 401)) {
    respostas = await buscar(await renovarAcesso(userId, link.refreshToken));
  }
  if (respostas.some(({ status }) => status === 403)) {
    throw new LinkError('Esta conta do Spotify ainda não foi liberada para usar o app.', 403);
  }
  if (respostas.some(({ ok }) => !ok)) {
    throw new LinkError('O Spotify não conseguiu enviar suas músicas agora. Tente mais tarde.', 502);
  }

  const tracks = (await respostas[0].json()) as {
    items: { id: string; name: string; artists: { id: string; name: string }[] }[];
  };
  // `genres` não aparece mais na documentação atual do Spotify: usa se vier.
  const artists = (await respostas[1].json()) as { items: { id: string; genres?: string[] }[] };
  const generos = new Map(artists.items.map((artist) => [artist.id, artist.genres ?? []]));

  return saveTasteEntries(
    userId,
    'SPOTIFY',
    tracks.items.map((track) => ({
      externalId: track.id,
      itemType: 'MUSIC' as const,
      title: track.name,
      creator: track.artists.map((artist) => artist.name).join(', '),
      genres: [...new Set(track.artists.flatMap((artist) => generos.get(artist.id) ?? []))],
    }))
  );
}

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '../../lib/prisma';
import { saveTasteEntries } from '../taste.service';
import { generosDoArtista } from '../deezer.service';
import { completarGenerosSpotify, getSpotifyAuth, syncSpotifyTaste } from '../spotify.service';
import { montarPerfil } from '../estimate.service';

vi.mock('../../lib/prisma', () => ({
  prisma: {
    linkAccount: { findUnique: vi.fn(), update: vi.fn() },
    tasteEntry: { findMany: vi.fn(), updateMany: vi.fn() },
  },
}));
vi.mock('../../lib/jwt', () => ({ signToken: vi.fn(() => 'state'), verifyToken: vi.fn() }));
vi.mock('../taste.service', async (original) => ({
  ...(await original<typeof import('../taste.service')>()),
  saveTasteEntries: vi.fn(async (_u: string, _s: string, entries: unknown[]) => entries.length),
}));
vi.mock('../deezer.service', () => ({ generosDoArtista: vi.fn() }));

const fetchMock = vi.fn();
const track = (id: string, ...artists: string[]) => ({ id, name: `Música ${id}`, artists: artists.map((name) => ({ id: name, name })) });
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });

function spotifyResponde(porCaminho: (url: string) => Response) {
  fetchMock.mockImplementation(async (url: string) => porCaminho(url));
}

describe('Spotify', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('fetch', fetchMock);
    vi.mocked(prisma.linkAccount.findUnique).mockResolvedValue({ accessToken: 'tok', refreshToken: 'r' } as any);
    vi.mocked(prisma.tasteEntry.findMany).mockResolvedValue([]);
  });

  it('sem credenciais reais, avisa que o Spotify não está configurado', () => {
    expect(() => getSpotifyAuth('u1')).toThrow('não foi configurado');
  });

  it('junta os mais ouvidos dos 3 períodos e as recentes, sem repetir', async () => {
    spotifyResponde((url) => {
      if (url.includes('short_term')) return json({ items: [track('1', 'Anitta'), track('2', 'Queen')] });
      if (url.includes('medium_term')) return json({ items: [track('2', 'Queen')] });
      if (url.includes('long_term')) return json({ items: [track('3', 'Tyler, The Creator', 'Kali Uchis')] });
      return json({ items: [{ track: track('1', 'Anitta') }, { track: track('4', 'Anitta') }] });
    });
    const { synced, artistas } = await syncSpotifyTaste('u1');
    expect(synced).toBe(4);
    const salvos = vi.mocked(saveTasteEntries).mock.calls[0][2];
    expect(salvos.map(({ externalId }) => externalId)).toEqual(['1', '2', '3', '4']);
    expect(salvos[2].creator).toBe('Tyler, The Creator, Kali Uchis');
    expect(artistas).toEqual(
      new Map([['Anitta', ['1', '4']], ['Queen', ['2']], ['Tyler, The Creator', ['3']]])
    );
  });

  it('segue sem as recentes se a conexão antiga não tem essa permissão', async () => {
    spotifyResponde((url) => (url.includes('recently') ? json({}, 403) : json({ items: [track('1', 'Queen')] })));
    expect((await syncSpotifyTaste('u1')).synced).toBe(1);
  });

  it('avisa sobre Premium quando o Spotify recusa a conta', async () => {
    spotifyResponde(() => json({}, 403));
    await expect(syncSpotifyTaste('u1')).rejects.toThrow('Premium');
  });

  it('não apaga gêneros já descobertos ao sincronizar de novo', async () => {
    vi.mocked(prisma.tasteEntry.findMany).mockResolvedValue([{ externalId: '2', genres: ['Rock'] }] as any);
    spotifyResponde((url) => (url.includes('recently') ? json({ items: [] }) : json({ items: [track('2', 'Queen')] })));
    const { artistas } = await syncSpotifyTaste('u1');
    expect(vi.mocked(saveTasteEntries).mock.calls[0][2][0].genres).toEqual(['Rock']);
    expect(artistas.size).toBe(0);
  });

  it('grava os gêneros do Deezer, começando pelos artistas mais ouvidos', async () => {
    vi.mocked(generosDoArtista).mockImplementation(async (nome) =>
      nome === 'Anitta' ? ['Pop', 'Rap/Funk Brasileiro'] : nome === 'Queen' ? null : []
    );
    vi.mocked(prisma.tasteEntry.updateMany).mockResolvedValue({ count: 2 });
    const total = await completarGenerosSpotify(
      'u1',
      new Map([['Queen', ['2']], ['Anitta', ['1', '4']], ['Desconhecido', ['5']]])
    );
    expect(total).toBe(2);
    expect(vi.mocked(generosDoArtista).mock.calls[0][0]).toBe('Anitta');
    expect(prisma.tasteEntry.updateMany).toHaveBeenCalledTimes(1);
    expect(prisma.tasteEntry.updateMany).toHaveBeenCalledWith({
      where: { userId: 'u1', source: 'SPOTIFY', externalId: { in: ['1', '4'] } },
      data: { genres: ['Pop', 'Rap/Funk Brasileiro'] },
    });
  });

  it('os gêneros do Deezer viram gosto no perfil, junto com o quiz', () => {
    const musica = (title: string, genres: string[]) => ({ itemType: 'MUSIC', title, creator: 'X', genres });
    const perfil = montarPerfil(
      { aventura: 50, social: 50, planejamento: 50, abertura: 50, generos: { gosta: ['romance'], evita: [] } },
      [musica('A', ['Sertanejo']), musica('B', ['Sertanejo', 'Pop']), musica('C', ['Axé/Forró'])]
    );
    expect(perfil.gosta.has('sertanejo')).toBe(true);
    expect(perfil.gosta.has('romance')).toBe(true);
    expect(perfil.pesos.samba).toBeGreaterThan(0);
    expect(perfil.pesos.pop).toBeGreaterThan(0);
  });
});

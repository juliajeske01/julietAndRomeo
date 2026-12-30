import { beforeEach, describe, expect, it, vi } from 'vitest';
import { generosDoArtista, limparCacheDeezer } from '../deezer.service';

const fetchMock = vi.fn();
const json = (data: unknown) => new Response(JSON.stringify(data));

describe('generosDoArtista', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    limparCacheDeezer();
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  it('usa os gêneros mais frequentes nos álbuns do artista com o nome exato', async () => {
    fetchMock.mockImplementation(async (url: string) =>
      url.includes('/search/')
        ? json({ data: [{ id: 1, name: 'Marilia Mendonca Cover' }, { id: 2, name: 'Marília Mendonça' }] })
        : json({ data: [{ genre_id: 80 }, { genre_id: 80 }, { genre_id: 80 }, { genre_id: 80 }, { genre_id: 132 }, { genre_id: 132 }, { genre_id: 106 }, { genre_id: -1 }] })
    );
    expect(await generosDoArtista('Marília Mendonça')).toEqual(['Sertanejo', 'Pop']);
    expect(fetchMock).toHaveBeenCalledWith('https://api.deezer.com/artist/2/albums?limit=25', expect.anything());
  });

  it('ignora pontuação no nome e gênero raro nos álbuns', async () => {
    fetchMock.mockImplementation(async (url: string) =>
      url.includes('/search/')
        ? json({ data: [{ id: 5, name: "Racionais MC's" }] })
        : json({ data: [{ genre_id: 472 }, { genre_id: 472 }, { genre_id: 472 }, { genre_id: 106 }] })
    );
    expect(await generosDoArtista('Racionais MCs')).toEqual(['Rap/Funk Brasileiro']);
  });

  it('guarda em cache e não confunde com outro artista', async () => {
    fetchMock.mockResolvedValue(json({ data: [{ id: 9, name: 'Queens of the Stone Age' }] }));
    expect(await generosDoArtista('Queen')).toEqual([]);
    expect(await generosDoArtista('queen')).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('devolve null (sem cache) quando o Deezer recusa, para tentar de novo depois', async () => {
    fetchMock.mockResolvedValue(json({ error: { code: 4, message: 'Quota limit exceeded' } }));
    expect(await generosDoArtista('Anitta')).toBeNull();
    fetchMock.mockImplementation(async (url: string) =>
      url.includes('/search/') ? json({ data: [{ id: 3, name: 'Anitta' }] }) : json({ data: [{ genre_id: 472 }] })
    );
    expect(await generosDoArtista('Anitta')).toEqual(['Rap/Funk Brasileiro']);
  });
});

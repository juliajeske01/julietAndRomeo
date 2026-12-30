import { beforeEach, describe, expect, it, vi } from 'vitest';
import { saveTasteEntries } from '../taste.service';
import { prisma } from '../../lib/prisma';
import {
  importLetterboxdCsv,
  parseDiary,
  parseFilmGenres,
  parseLetterboxdUsername,
  syncLetterboxd,
} from '../letterboxd.service';

vi.mock('../../lib/prisma', () => ({
  prisma: { tasteEntry: { findMany: vi.fn() }, linkAccount: { findUnique: vi.fn() } },
}));
vi.mock('../../lib/jwt', () => ({ signToken: vi.fn(), verifyToken: vi.fn() }));
vi.mock('../taste.service', () => ({ saveTasteEntries: vi.fn() }));

describe('letterboxd', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockResolvedValue(new Response('', { status: 404 }));
    vi.mocked(prisma.tasteEntry.findMany).mockResolvedValue([]);
  });

  const pagina = (generos: string[]) =>
    new Response(`<script type="application/ld+json">{"name":"X","genre":${JSON.stringify(generos)}}</script>`);

  it('importa o CSV no formato exportado pelo Letterboxd', async () => {
    await importLetterboxdCsv(
      'u1',
      'Date,Name,Year,Letterboxd URI,Rating\r\n2025-01-01,"Crouching Tiger, Hidden Dragon",2000,https://boxd.it/x,4.5'
    );
    expect(saveTasteEntries).toHaveBeenCalledWith('u1', 'LETTERBOXD', [
      expect.objectContaining({ title: 'Crouching Tiger, Hidden Dragon', rating: 4.5, itemType: 'MOVIE' }),
    ]);
  });

  it('recusa CSV sem filmes', async () => {
    await expect(importLetterboxdCsv('u1', 'qualquer coisa')).rejects.toThrow('nenhum filme');
  });

  it('lê título, ano e nota do diário e ignora listas', () => {
    const xml = `
      <item> <title>It&#039;s a Wonderful Life, 1946 - ★★★★★</title>
        <letterboxd:filmTitle>It&#039;s a Wonderful Life</letterboxd:filmTitle>
        <letterboxd:filmYear>1946</letterboxd:filmYear>
        <letterboxd:memberRating>5.0</letterboxd:memberRating> </item>
      <item> <title>Minha lista</title> </item>`;
    expect(parseDiary(xml)).toEqual([
      { title: "It's a Wonderful Life", type: 'MOVIE', year: 1946, rating: 5 },
    ]);
  });

  it('aceita usuário ou link do perfil e recusa outros endereços', () => {
    expect(parseLetterboxdUsername('@Dave')).toBe('dave');
    expect(parseLetterboxdUsername('https://letterboxd.com/dave/films/')).toBe('dave');
    expect(parseLetterboxdUsername('http://localhost:3333/x')).toBeNull();
  });

  it('lê os gêneros do JSON-LD da página do filme', () => {
    expect(parseFilmGenres('{"genre":["Action","Science Fiction","Crime"],"x":1}')).toEqual([
      'Action',
      'Science Fiction',
      'Crime',
    ]);
    expect(parseFilmGenres('<html>sem dados</html>')).toEqual([]);
  });

  it('guarda o link do filme do diário, inclusive de revisões', () => {
    const xml = `<item>
      <link>https://letterboxd.com/dave/film/the-fantastic-4-first-steps/1/</link>
      <letterboxd:filmTitle>The Fantastic 4</letterboxd:filmTitle></item>
      <item><link>https://evil.example/film/x/</link><letterboxd:filmTitle>Y</letterboxd:filmTitle></item>`;
    const [comLink, semLink] = parseDiary(xml);
    expect(comLink.url).toBe('https://letterboxd.com/film/the-fantastic-4-first-steps/');
    expect(semLink.url).toBeUndefined();
  });

  it('na sincronização busca os gêneros que faltam e reaproveita os já salvos', async () => {
    vi.mocked(prisma.linkAccount.findUnique).mockResolvedValue({ providerId: 'dave' } as any);
    vi.mocked(prisma.tasteEntry.findMany).mockResolvedValue([
      { externalId: 'letterboxd:antigo:2001', genres: ['Drama'] },
    ] as any);
    fetchMock.mockImplementation(async (url: string) => {
      if (url.endsWith('/rss/')) {
        return new Response(`
          <item><link>https://letterboxd.com/dave/film/novo/</link>
            <letterboxd:filmTitle>Novo</letterboxd:filmTitle><letterboxd:filmYear>2024</letterboxd:filmYear></item>
          <item><link>https://letterboxd.com/dave/film/antigo/</link>
            <letterboxd:filmTitle>Antigo</letterboxd:filmTitle><letterboxd:filmYear>2001</letterboxd:filmYear></item>
          <item><link>https://letterboxd.com/dave/film/fora-do-ar/</link>
            <letterboxd:filmTitle>Fora do Ar</letterboxd:filmTitle></item>`);
      }
      if (url.includes('/film/novo/')) return pagina(['Horror', 'Thriller']);
      throw new Error('rede caiu');
    });

    await syncLetterboxd('u1');

    const buscadas = fetchMock.mock.calls.map(([url]) => url);
    expect(buscadas).not.toContain('https://letterboxd.com/film/antigo/');
    const salvos = vi.mocked(saveTasteEntries).mock.calls[0][2];
    expect(salvos).toEqual([
      expect.objectContaining({ title: 'Novo', genres: ['Horror', 'Thriller'] }),
      expect.objectContaining({ title: 'Antigo', genres: ['Drama'] }),
      expect.objectContaining({ title: 'Fora do Ar', genres: [] }),
    ]);
  });

  it('no CSV usa o link boxd.it para achar os gêneros', async () => {
    fetchMock.mockResolvedValue(pagina(['Romance']));
    await importLetterboxdCsv('u1', 'Date,Name,Year,Letterboxd URI,Rating\n2025-01-01,Amor,2020,https://boxd.it/abc,5');
    expect(fetchMock).toHaveBeenCalledWith('https://boxd.it/abc', expect.anything());
    expect(vi.mocked(saveTasteEntries).mock.calls[0][2][0].genres).toEqual(['Romance']);
  });
});

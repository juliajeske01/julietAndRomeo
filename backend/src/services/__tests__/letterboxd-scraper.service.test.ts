import { beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '../../lib/prisma';
import { saveTasteEntries } from '../taste.service';
import { lerHistoricoCompleto, parsePaginaDeFilmes } from '../letterboxd-scraper.service';
import { importacaoEmAndamento, importarHistoricoCompleto } from '../letterboxd.service';

vi.mock('../../lib/prisma', () => ({
  prisma: { tasteEntry: { findMany: vi.fn() }, linkAccount: { findUnique: vi.fn() } },
}));
vi.mock('../../lib/jwt', () => ({ signToken: vi.fn(), verifyToken: vi.fn() }));
vi.mock('../taste.service', async (original) => ({
  ...(await original<typeof import('../taste.service')>()),
  saveTasteEntries: vi.fn(async (_u: string, _s: string, entries: unknown[]) => entries.length),
}));

/** Igual ao HTML das grades do Letterboxd (dezembro de 2026), só com o que o parser usa. */
const item = (slug: string, nome: string, nota?: number) => `
  <li class="griditem">
    <div class="react-component" data-component-class="LazyPoster" data-item-name="${nome}"
      data-item-slug="${slug}" data-item-link="/film/${slug}/"> <div class="poster film-poster"></div> </div>
    <p class="poster-viewingdata" data-item-uid="film:1">
      ${nota ? `<span class="rating -micro -darker rated-${nota}">★</span>` : ''}
    </p>
  </li>`;
const pagina = (itens: string[], ultima = 1, base = '/dave/films/') =>
  `<html><title>Dave’s films</title><div class="poster-grid"><ul class="grid">${itens.join('')}</ul></div>
   <div class="paginate-pages">${Array.from({ length: ultima }, (_, i) => `<a href="${base}page/${i + 1}/">${i + 1}</a>`).join('')}</div></html>`;

describe('parsePaginaDeFilmes', () => {
  it('lê título, ano, nota e o número de páginas', () => {
    const html = pagina(
      [item('its-a-wonderful-life', 'It&#039;s a Wonderful Life (1946)', 10), item('sem-ano', 'Sem Ano'), item('dune', 'Dune: Part Two (2024)', 7)],
      37
    );
    expect(parsePaginaDeFilmes(html)).toEqual({
      ultimaPagina: 37,
      filmes: [
        { slug: 'its-a-wonderful-life', title: "It's a Wonderful Life", year: 1946, rating: 5, genres: [] },
        { slug: 'sem-ano', title: 'Sem Ano', year: undefined, rating: undefined, genres: [] },
        { slug: 'dune', title: 'Dune: Part Two', year: 2024, rating: 3.5, genres: [] },
      ],
    });
  });
});

describe('lerHistoricoCompleto', () => {
  const sites = (paginas: Record<string, string>) =>
    vi.fn(async (url: string) => paginas[url.replace('https://letterboxd.com', '')] ?? null);

  it('percorre todas as páginas e marca os gêneros pelas grades filtradas', async () => {
    const baixar = sites({
      '/dave/films/': pagina([item('a', 'A (2001)', 8), item('b', 'B (2002)')], 2),
      '/dave/films/page/2/': pagina([item('c', 'C (2003)', 2)], 2),
      '/dave/films/genre/horror/': pagina([item('a', 'A (2001)'), item('c', 'C (2003)')], 1, '/dave/films/genre/horror/'),
      '/dave/films/genre/romance/': pagina([item('b', 'B (2002)')], 1, '/dave/films/genre/romance/'),
      '/dave/films/genre/science-fiction/': pagina([item('a', 'A (2001)'), item('fora', 'Fora (1999)')]),
    });
    const progresso = vi.fn();
    const filmes = await lerHistoricoCompleto('dave', progresso, baixar);

    expect(filmes.map(({ slug, genres, rating }) => ({ slug, genres, rating }))).toEqual([
      { slug: 'a', genres: ['Horror', 'Science Fiction'], rating: 4 },
      { slug: 'b', genres: ['Romance'], rating: undefined },
      { slug: 'c', genres: ['Horror'], rating: 1 },
    ]);
    expect(progresso).toHaveBeenLastCalledWith(3);
  });

  it('avisa quando o perfil não existe', async () => {
    await expect(lerHistoricoCompleto('ninguem', undefined, sites({}))).rejects.toThrow('Não encontrei o perfil');
  });
});

describe('importarHistoricoCompleto', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.tasteEntry.findMany).mockResolvedValue([]);
  });

  const baixarUmFilme = vi.fn(async (url: string) =>
    url.endsWith('/dave/films/') ? pagina([item('a', 'Alien (1979)', 9)]) : null
  );

  it('grava os filmes no histórico do Letterboxd e mostra o andamento', async () => {
    vi.mocked(prisma.linkAccount.findUnique).mockResolvedValue({ providerId: 'dave' } as any);
    const importando = importarHistoricoCompleto('u1', 'dave', baixarUmFilme);
    expect(importacaoEmAndamento('u1')).toEqual({ filmes: 0 });
    expect(await importarHistoricoCompleto('u1', 'dave', baixarUmFilme)).toBeNull(); // uma por vez
    expect(await importando).toBe(1);
    expect(importacaoEmAndamento('u1')).toBeNull();
    expect(vi.mocked(saveTasteEntries).mock.calls[0][2]).toEqual([
      expect.objectContaining({ externalId: 'letterboxd:alien:1979', itemType: 'MOVIE', title: 'Alien', rating: 4.5 }),
    ]);
  });

  it('não grava nada se a conta foi desconectada durante a importação', async () => {
    vi.mocked(prisma.linkAccount.findUnique).mockResolvedValue(null);
    expect(await importarHistoricoCompleto('u1', 'dave', baixarUmFilme)).toBeNull();
    expect(saveTasteEntries).not.toHaveBeenCalled();
  });
});

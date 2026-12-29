import { beforeEach, describe, expect, it, vi } from 'vitest';
import { saveTasteEntries } from '../taste.service';
import { importLetterboxdCsv, parseDiary, parseLetterboxdUsername } from '../letterboxd.service';

vi.mock('../../lib/prisma', () => ({ prisma: {} }));
vi.mock('../../lib/jwt', () => ({ signToken: vi.fn(), verifyToken: vi.fn() }));
vi.mock('../taste.service', () => ({ saveTasteEntries: vi.fn() }));

describe('letterboxd', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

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
});

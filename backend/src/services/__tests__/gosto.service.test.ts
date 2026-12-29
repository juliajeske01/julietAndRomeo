import { describe, expect, it, vi } from 'vitest';
import { estimarTitulo, montarPerfil } from '../estimate.service';

vi.mock('../../lib/prisma', () => ({ prisma: {} }));

const notas = { aventura: 60, social: 60, planejamento: 60, abertura: 60 };
const terror = { type: 'MOVIE', externalId: 'catalogo:movie:invocacao-do-mal' };
const filme = (title: string, rating?: number) => ({ itemType: 'MOVIE', title, genres: [], rating });

describe('gosto por gênero', () => {
  it('sobe com gênero favorito e cai com gênero evitado', () => {
    const neutro = estimarTitulo(montarPerfil(notas), terror).pct;
    const gosta = estimarTitulo(montarPerfil({ ...notas, generos: { gosta: ['terror'], evita: [] } }), terror).pct;
    const evita = estimarTitulo(montarPerfil({ ...notas, generos: { gosta: [], evita: ['terror'] } }), terror).pct;
    expect(gosta).toBeGreaterThan(neutro);
    expect(evita).toBeLessThan(neutro);
  });

  it('gosto musical não penaliza filmes', () => {
    const perfil = montarPerfil({ ...notas, generos: { gosta: ['rock'], evita: [] } });
    expect(estimarTitulo(perfil, terror)).toEqual(estimarTitulo(montarPerfil(notas), terror));
  });

  it('aprende com o histórico, mas ignora nota baixa e respeita o que evitar', () => {
    const vistos = [filme('Get Out', 5), filme('The Conjuring', 4)];
    expect(montarPerfil(notas, vistos).gosta.has('terror')).toBe(true);
    expect(montarPerfil(notas, vistos.map((v) => ({ ...v, rating: 2 }))).gosta.size).toBe(0);
    const evita = { ...notas, generos: { gosta: [], evita: ['terror'] } };
    expect(montarPerfil(evita, vistos).gosta.has('terror')).toBe(false);
  });

  it('reconhece gênero musical pelo artista', () => {
    const musica = (title: string) => ({ itemType: 'MUSIC', title, creator: 'Queen', genres: [] });
    expect(montarPerfil(notas, [musica('A'), musica('B')]).gosta.has('rock')).toBe(true);
  });
});

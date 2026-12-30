import { describe, expect, it, vi } from 'vitest';
import { estimarTitulo, montarPerfil, pesoDaNota } from '../estimate.service';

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

  it('reconhece gêneros que vieram da página do filme no Letterboxd', () => {
    const vistos = [
      { itemType: 'MOVIE', title: 'Filme A', genres: ['Science Fiction', 'Action'], rating: 5 },
      { itemType: 'MOVIE', title: 'Filme B', genres: ['Science Fiction'], rating: 4.5 },
    ];
    expect(montarPerfil(notas, vistos).gosta.has('ficcao')).toBe(true);
  });
});

describe('histórico no vetor do perfil', () => {
  const interestelar = { type: 'MOVIE', externalId: 'catalogo:movie:interestelar' };
  const ficcao = (title: string, rating?: number) => ({ itemType: 'MOVIE', title, genres: ['Science Fiction'], rating });

  it('converte a nota em peso de -1 a 1', () => {
    expect(pesoDaNota(5)).toBe(1);
    expect(pesoDaNota(3)).toBe(0);
    expect(pesoDaNota(0.5)).toBe(-1);
    expect(pesoDaNota(null)).toBe(0.5);
  });

  it('nota alta aproxima e nota baixa afasta títulos do mesmo gênero', () => {
    const neutro = estimarTitulo(montarPerfil(notas), interestelar).pct;
    const curtiu = estimarTitulo(montarPerfil(notas, [ficcao('X', 5), ficcao('Y', 4.5)]), interestelar);
    const odiou = estimarTitulo(montarPerfil(notas, [ficcao('X', 1), ficcao('Y', 1.5)]), interestelar);
    expect(curtiu.pct).toBeGreaterThan(neutro);
    expect(odiou.pct).toBeLessThan(neutro);
    expect(odiou.justification).toContain('avaliar mal');
  });

  it('títulos do catálogo que a pessoa curtiu puxam a personalidade para perto deles', () => {
    const calmo = { aventura: 20, social: 20, planejamento: 20, abertura: 20 };
    const sozinho = montarPerfil(calmo).scores;
    const comHistorico = montarPerfil(calmo, [filme('Mad Max: Fury Road', 5), filme('Inception', 5)]).scores;
    expect(comHistorico.aventura).toBeGreaterThan(sozinho.aventura);
    expect(comHistorico.aventura).toBeLessThan(50); // o quiz continua mandando
    const odiados = montarPerfil(calmo, [filme('Mad Max: Fury Road', 1)]).scores;
    expect(odiados).toEqual(sozinho);
  });

  it('num histórico grande, o gênero dominante pesa mais que o raro', () => {
    const muitos = (genero: string, total: number) =>
      Array.from({ length: total }, (_, i) => ({ itemType: 'MOVIE', title: `${genero} ${i}`, genres: [genero] }));
    const { pesos } = montarPerfil(notas, [...muitos('Horror', 400), ...muitos('Romance', 40), ...muitos('Drama', 1000)]);
    expect(pesos.terror!).toBeGreaterThan(pesos.romance!);
    expect(pesos.drama!).toBeGreaterThan(pesos.terror!);
    expect(pesos.romance!).toBeLessThan(0.2);
    expect(pesos.drama!).toBeLessThan(1);
  });

  it('o que foi marcado no quiz vence o histórico', () => {
    const evita = { ...notas, generos: { gosta: [], evita: ['ficcao'] } };
    const perfil = montarPerfil(evita, [ficcao('X', 5), ficcao('Y', 5)]);
    expect(estimarTitulo(perfil, interestelar).justification).toContain('evitar');
  });
});

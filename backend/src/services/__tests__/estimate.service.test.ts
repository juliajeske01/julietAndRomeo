import { describe, it, expect } from 'vitest';
import { estimateLikePercentage } from '../estimate.service';

describe('estimateLikePercentage', () => {
  it('deve retornar 100% quando os perfis são idênticos', () => {
    const userScores = { aventura: 70, social: 60, planejamento: 50, abertura: 80 };
    const result = estimateLikePercentage(userScores, 'MOVIE', {
      aventura: 70,
      social: 60,
      planejamento: 50,
      abertura: 80,
    });
    expect(result.pct).toBe(100);
  });

  it('deve retornar 0% quando os perfis são opostos em todas as dimensões', () => {
    const userScores = { aventura: 100, social: 100, planejamento: 100, abertura: 100 };
    const result = estimateLikePercentage(userScores, 'MOVIE', {
      aventura: 0,
      social: 0,
      planejamento: 0,
      abertura: 0,
    });
    expect(result.pct).toBe(0);
  });

  it('deve retornar justificativa não vazia', () => {
    const userScores = { aventura: 50, social: 50, planejamento: 50, abertura: 50 };
    const result = estimateLikePercentage(userScores, 'BOOK');
    expect(result.justification).toBeTruthy();
    expect(typeof result.justification).toBe('string');
  });

  it('deve limitar o percentual entre 0 e 100', () => {
    const userScores = { aventura: 0, social: 0, planejamento: 0, abertura: 0 };
    const result = estimateLikePercentage(userScores, 'MUSIC', {
      aventura: 100,
      social: 100,
      planejamento: 100,
      abertura: 100,
    });
    expect(result.pct).toBeGreaterThanOrEqual(0);
    expect(result.pct).toBeLessThanOrEqual(100);
  });
});
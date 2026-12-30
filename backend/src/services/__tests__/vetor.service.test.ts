import { describe, expect, it } from 'vitest';
import { CATALOGO } from '../../data/catalogo';
import { IDS_GENEROS } from '../../data/generos';
import {
  EIXOS,
  afinidadeDoCasal,
  buscarMaisProximos,
  afinidadeDeGenero,
  proximidade,
  similaridade,
  vetorDoTitulo,
  vetorizar,
} from '../vetor.service';

const notas = (a: number, s: number, p: number, o: number) => ({ aventura: a, social: s, planejamento: p, abertura: o });
const meio = notas(50, 50, 50, 50);
const titulo = (generos: string[], traits = meio) => vetorDoTitulo({ traits, generos: generos as any });

describe('vetorizar', () => {
  it('põe a personalidade de 0 a 1 e um eixo por gênero', () => {
    const vetor = vetorizar(notas(100, 0, 50, 20), { terror: -1, rock: 0.5 });
    expect(vetor).toHaveLength(4 + IDS_GENEROS.length);
    expect(vetor.slice(0, 4)).toEqual([1, 0, 0.5, 0.2]);
    expect(vetor[EIXOS.indexOf('terror')]).toBe(-1);
    expect(vetor[EIXOS.indexOf('rock')]).toBe(0.5);
    expect(vetor[EIXOS.indexOf('romance')]).toBe(0);
  });
});

describe('proximidade e afinidade de gênero', () => {
  it('proximidade vai de 1 (idênticos) a 0 (opostos)', () => {
    expect(proximidade(vetorizar(meio), vetorizar(meio))).toBe(1);
    expect(proximidade(vetorizar(notas(0, 0, 0, 0)), vetorizar(notas(100, 100, 100, 100)))).toBe(0);
  });

  it('afinidade é null sem gosto no domínio e usa o melhor e o pior gênero do título', () => {
    const afinidade = (gostos: object, generos: string[]) =>
      afinidadeDeGenero(vetorizar(meio, gostos), titulo(generos), 'historias');
    expect(afinidade({ rock: 1 }, ['romance'])).toBeNull();
    expect(afinidade({ romance: 1 }, ['romance', 'drama'])).toBe(1);
    expect(afinidade({ terror: -1 }, ['terror'])).toBe(-1);
    expect(afinidade({ romance: 1, terror: -0.6 }, ['romance', 'terror'])).toBeCloseTo(0.4);
    expect(afinidade({ romance: 1 }, ['terror'])).toBeCloseTo(-0.4);
  });

  it('não penaliza quem curte muitos gêneros', () => {
    const muitos = { romance: 1, comedia: 1, drama: 1, terror: 1, fantasia: 1 };
    expect(afinidadeDeGenero(vetorizar(meio, muitos), titulo(['terror']), 'historias')).toBe(1);
  });
});

describe('similaridade', () => {
  const pessoa = (generos = {}) => vetorizar(notas(70, 50, 50, 50), generos);
  const filme = titulo(['romance', 'comedia']);

  it('sem gosto no domínio, usa só a personalidade', () => {
    const { valor, genero } = similaridade(pessoa({ rock: 1 }), filme, 'historias');
    expect(genero).toBeNull();
    expect(valor).toBeCloseTo(proximidade(pessoa(), filme));
  });

  it('gênero que a pessoa curte puxa para cima e o que ela rejeita, para baixo', () => {
    const outro = similaridade(pessoa({ terror: 1 }), filme, 'historias');
    const curte = similaridade(pessoa({ romance: 1 }), filme, 'historias');
    const rejeita = similaridade(pessoa({ romance: -1 }), filme, 'historias');
    expect(outro.genero).toBeLessThan(0);
    expect(curte.valor).toBeGreaterThan(outro.valor);
    expect(rejeita.valor).toBeLessThan(outro.valor);
  });

  it('gosto fraco pesa menos que gosto forte', () => {
    const base = proximidade(pessoa(), filme);
    const fraco = similaridade(pessoa({ romance: 0.2 }), filme, 'historias').valor;
    const forte = similaridade(pessoa({ romance: 1 }), filme, 'historias').valor;
    expect(fraco).toBeGreaterThan(base);
    expect(forte).toBeGreaterThan(fraco);
  });

  it('fica sempre entre 0 e 1', () => {
    for (const peso of [-1, -0.3, 0.3, 1]) {
      const { valor } = similaridade(vetorizar(notas(0, 100, 0, 100), { romance: peso }), filme, 'historias');
      expect(valor).toBeGreaterThanOrEqual(0);
      expect(valor).toBeLessThanOrEqual(1);
    }
  });
});

describe('afinidadeDoCasal', () => {
  it('prefere o que agrada os dois a o que só um ama', () => {
    expect(afinidadeDoCasal([0.7, 0.7])).toBeGreaterThan(afinidadeDoCasal([1, 0.4]));
    expect(afinidadeDoCasal([0.8])).toBeCloseTo(0.8);
    expect(afinidadeDoCasal([])).toBe(0);
  });
});

describe('buscarMaisProximos', () => {
  it('devolve os k mais próximos em ordem e acha o próprio título primeiro', () => {
    const alvo = CATALOGO.find((t) => t.type === 'MOVIE')!;
    const resultado = buscarMaisProximos([vetorDoTitulo(alvo)], CATALOGO, 5);
    expect(resultado).toHaveLength(5);
    expect(resultado[0].titulo.id).toBe(alvo.id);
    expect(resultado[0].score).toBeCloseTo(1);
    for (let i = 1; i < resultado.length; i++) {
      expect(resultado[i].score).toBeLessThanOrEqual(resultado[i - 1].score);
    }
  });
});

import type { ItemTraits } from '../services/estimate.service';
import type { Genero } from './generos';

export type TipoCatalogo = 'MOVIE' | 'SERIE' | 'BOOK' | 'MUSIC';

export interface TituloCatalogo {
  id: string;
  type: TipoCatalogo;
  title: string;
  /** Nome original, para reconhecer títulos importados do Letterboxd/Spotify. */
  originalTitle?: string;
  generos: Genero[];
  traits: ItemTraits;
}

/**
 * [título, aventura, social, planejamento, abertura, gêneros separados por espaço, título original?]
 *
 * Notas de 0 a 100 na mesma escala do quiz (respostas valem 20, 60 ou 100). Curadoria editorial:
 * - aventura: calmo → cheio de ação
 * - social: íntimo, para dois → divertido em grupo
 * - planejamento: leve, sem compromisso → pede dedicação
 * - abertura: familiar, popular → fora do comum
 */
type Linha = [string, number, number, number, number, string, string?];

const FILMES: Linha[] = [
  ['Orgulho e Preconceito', 25, 30, 50, 35, 'romance drama', 'Pride & Prejudice'],
  ['Antes do Amanhecer', 40, 15, 25, 70, 'romance drama', 'Before Sunrise'],
  ['La La Land: Cantando Estações', 45, 50, 45, 60, 'romance drama', 'La La Land'],
  ['O Fabuloso Destino de Amélie Poulain', 45, 30, 40, 90, 'romance comedia', 'Amélie'],
  ['Questão de Tempo', 35, 40, 30, 40, 'romance comedia fantasia', 'About Time'],
  ['Como se Fosse a Primeira Vez', 35, 60, 15, 15, 'romance comedia', '50 First Dates'],
  ['10 Coisas que Eu Odeio em Você', 35, 70, 15, 20, 'romance comedia', '10 Things I Hate About You'],
  ['O Auto da Compadecida', 60, 90, 20, 35, 'comedia'],
  ['Mad Max: Estrada da Fúria', 100, 70, 25, 70, 'aventura ficcao', 'Mad Max: Fury Road'],
  ['Os Caçadores da Arca Perdida', 95, 75, 30, 25, 'aventura', 'Raiders of the Lost Ark'],
  ['Interestelar', 85, 35, 85, 75, 'ficcao drama', 'Interstellar'],
  ['A Origem', 85, 50, 90, 75, 'ficcao suspense aventura', 'Inception'],
  ['A Viagem de Chihiro', 70, 35, 40, 90, 'fantasia animacao', 'Spirited Away'],
  ['Tudo em Todo o Lugar ao Mesmo Tempo', 90, 60, 60, 100, 'ficcao comedia aventura', 'Everything Everywhere All at Once'],
  ['Entre Facas e Segredos', 55, 85, 65, 45, 'suspense comedia', 'Knives Out'],
  ['Parasita', 60, 45, 70, 90, 'suspense drama', 'Parasite'],
  ['Shrek', 65, 90, 15, 20, 'animacao comedia fantasia'],
  ['Cidade de Deus', 80, 45, 60, 65, 'drama', 'City of God'],
  ['Homem-Aranha no Aranhaverso', 90, 80, 30, 65, 'animacao aventura', 'Spider-Man: Into the Spider-Verse'],
  ['Corra!', 60, 60, 45, 80, 'terror suspense', 'Get Out'],
  ['Um Lugar Silencioso', 75, 50, 25, 50, 'terror suspense', 'A Quiet Place'],
  ['Invocação do Mal', 70, 75, 20, 25, 'terror', 'The Conjuring'],
];

const SERIES: Linha[] = [
  ['Friends', 20, 90, 15, 15, 'comedia romance'],
  ['Modern Family', 25, 85, 15, 20, 'comedia'],
  ['Brooklyn Nine-Nine', 50, 90, 15, 30, 'comedia'],
  ['Bridgerton', 40, 55, 45, 35, 'romance drama'],
  ['Normal People', 20, 15, 35, 70, 'romance drama'],
  ['This Is Us', 20, 35, 60, 35, 'drama'],
  ['Fleabag', 35, 25, 25, 90, 'comedia drama'],
  ['Heartstopper', 25, 35, 20, 50, 'romance drama'],
  ['Stranger Things', 90, 80, 55, 45, 'ficcao terror suspense'],
  ['Dark', 75, 25, 100, 95, 'ficcao suspense'],
  ['Breaking Bad', 85, 45, 90, 55, 'drama suspense'],
  ['The Last of Us', 95, 35, 65, 60, 'drama aventura terror'],
  ['Sherlock', 70, 40, 85, 50, 'suspense'],
  ['Black Mirror', 60, 50, 35, 100, 'ficcao suspense'],
  ['Outlander', 85, 20, 85, 55, 'romance aventura fantasia'],
  ['Avatar: A Lenda de Aang', 90, 60, 60, 60, 'animacao aventura fantasia', 'Avatar: The Last Airbender'],
  ['A Maldição da Residência Hill', 55, 35, 60, 60, 'terror drama', 'The Haunting of Hill House'],
  ['Arcane', 90, 50, 45, 75, 'animacao fantasia aventura'],
  ['The Good Place', 45, 70, 20, 65, 'comedia fantasia'],
];

const LIVROS: Linha[] = [
  ['Orgulho e Preconceito', 25, 30, 65, 35, 'romance', 'Pride and Prejudice'],
  ['Romeu e Julieta', 55, 30, 70, 45, 'romance drama', 'Romeo and Juliet'],
  ['Dom Casmurro', 20, 25, 75, 50, 'drama romance'],
  ['O Pequeno Príncipe', 45, 30, 15, 40, 'fantasia', 'Le Petit Prince'],
  ['A Culpa é das Estrelas', 30, 30, 25, 20, 'romance drama', 'The Fault in Our Stars'],
  ['Os Sete Maridos de Evelyn Hugo', 45, 55, 40, 50, 'romance drama', 'The Seven Husbands of Evelyn Hugo'],
  ['Vermelho, Branco e Sangue Azul', 45, 65, 25, 40, 'romance comedia', 'Red, White & Royal Blue'],
  ['O Hobbit', 95, 45, 60, 45, 'fantasia aventura', 'The Hobbit'],
  ['Harry Potter e a Pedra Filosofal', 80, 75, 40, 15, 'fantasia aventura', "Harry Potter and the Philosopher's Stone"],
  ['Duna', 90, 25, 100, 85, 'ficcao aventura', 'Dune'],
  ['O Guia do Mochileiro das Galáxias', 85, 65, 20, 95, 'ficcao comedia', "The Hitchhiker's Guide to the Galaxy"],
  ['E Não Sobrou Nenhum', 65, 70, 75, 35, 'suspense', 'And Then There Were None'],
  ['Cem Anos de Solidão', 55, 20, 95, 95, 'drama fantasia', 'Cien años de soledad'],
  ['Torto Arado', 40, 25, 70, 75, 'drama'],
  ['A Biblioteca da Meia-Noite', 40, 20, 35, 60, 'fantasia drama', 'The Midnight Library'],
  ['O Iluminado', 55, 20, 70, 50, 'terror suspense', 'The Shining'],
  ['Drácula', 60, 25, 70, 45, 'terror', 'Dracula'],
  ['Garota Exemplar', 55, 40, 45, 45, 'suspense drama', 'Gone Girl'],
];

const MUSICAS: Linha[] = [
  ['Velha Infância — Tribalistas', 20, 30, 15, 25, 'mpb'],
  ['Eu Sei que Vou Te Amar — Tom Jobim', 15, 15, 50, 40, 'mpb'],
  ["Can't Help Falling in Love — Elvis Presley", 15, 20, 25, 15, 'rock pop'],
  ['Perfect — Ed Sheeran', 15, 35, 25, 15, 'pop'],
  ['Evidências — Chitãozinho & Xororó', 40, 100, 15, 15, 'sertanejo'],
  ['Dancing Queen — ABBA', 65, 100, 20, 20, 'pop'],
  ['Mas que Nada — Jorge Ben Jor', 65, 85, 20, 40, 'mpb samba'],
  ['Baianidade Nagô — Banda Mel', 85, 100, 15, 30, 'samba'],
  ['Bohemian Rhapsody — Queen', 80, 85, 70, 65, 'rock'],
  ['Construção — Chico Buarque', 50, 20, 90, 85, 'mpb'],
  ['Mr. Blue Sky — Electric Light Orchestra', 75, 65, 40, 60, 'rock'],
  ['Dog Days Are Over — Florence + The Machine', 90, 60, 30, 65, 'indie'],
  ['Space Song — Beach House', 35, 15, 30, 85, 'indie'],
  ['Tiny Dancer — Elton John', 35, 60, 40, 30, 'rock'],
  ['Anunciação — Alceu Valença', 70, 75, 25, 45, 'mpb'],
  ['Redbone — Childish Gambino', 50, 50, 30, 80, 'soul'],
  ['Fio de Cabelo — Chitãozinho & Xororó', 20, 70, 20, 15, 'sertanejo'],
  ['Deixa a Vida Me Levar — Zeca Pagodinho', 40, 95, 10, 20, 'samba'],
  ['Blinding Lights — The Weeknd', 80, 75, 20, 30, 'pop eletronica'],
  ['Get Lucky — Daft Punk', 70, 95, 20, 35, 'eletronica pop'],
  ['Midnight City — M83', 80, 45, 30, 75, 'eletronica indie'],
  ['AmarElo — Emicida', 60, 60, 45, 65, 'rap mpb'],
  ['Empire State of Mind — JAY-Z', 75, 80, 30, 35, 'rap'],
  ["Let's Stay Together — Al Green", 20, 25, 25, 35, 'soul'],
];

const slug = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const montar = (type: TipoCatalogo, linhas: Linha[]): TituloCatalogo[] =>
  linhas.map(([title, aventura, social, planejamento, abertura, generos, originalTitle]) => ({
    // O id é gravado em BoardItem.externalId: mudar um título muda o id.
    id: `catalogo:${type.toLowerCase()}:${slug(title)}`,
    type,
    title,
    originalTitle,
    generos: generos.split(' ') as Genero[],
    traits: { aventura, social, planejamento, abertura },
  }));

export const CATALOGO: TituloCatalogo[] = [
  ...montar('MOVIE', FILMES),
  ...montar('SERIE', SERIES),
  ...montar('BOOK', LIVROS),
  ...montar('MUSIC', MUSICAS),
];

const porId = new Map(CATALOGO.map((titulo) => [titulo.id, titulo]));

export const tituloDoCatalogo = (externalId?: string | null): TituloCatalogo | undefined =>
  externalId ? porId.get(externalId) : undefined;

export type Dominio = 'historias' | 'musica';

/**
 * Gêneros do quiz. Os ids são os mesmos de mobile/constants/generos.ts.
 * `padrao` reconhece os nomes vindos de importações (texto sem acento, em minúsculas).
 */
export const GENEROS = {
  romance: { label: 'romance', dominio: 'historias', padrao: /romanc|romantic/ },
  comedia: { label: 'comédia', dominio: 'historias', padrao: /comed/ },
  drama: { label: 'drama', dominio: 'historias', padrao: /drama/ },
  suspense: { label: 'suspense', dominio: 'historias', padrao: /suspense|thriller|misterio|mystery|crime/ },
  terror: { label: 'terror', dominio: 'historias', padrao: /terror|horror/ },
  ficcao: { label: 'ficção científica', dominio: 'historias', padrao: /ficcao cientifica|sci.?fi|science fiction/ },
  fantasia: { label: 'fantasia', dominio: 'historias', padrao: /fantas/ },
  aventura: { label: 'ação e aventura', dominio: 'historias', padrao: /aventura|adventure|\bacao\b|\baction\b/ },
  animacao: { label: 'animação', dominio: 'historias', padrao: /animac|animat|anime/ },
  pop: { label: 'pop', dominio: 'musica', padrao: /\bpop\b/ },
  rock: { label: 'rock', dominio: 'musica', padrao: /rock|metal|punk/ },
  mpb: { label: 'MPB', dominio: 'musica', padrao: /\bmpb\b|bossa/ },
  sertanejo: { label: 'sertanejo', dominio: 'musica', padrao: /sertanej/ },
  samba: { label: 'samba e axé', dominio: 'musica', padrao: /samba|pagode|\baxe\b/ },
  indie: { label: 'indie', dominio: 'musica', padrao: /indie|alternativ/ },
  soul: { label: 'soul e R&B', dominio: 'musica', padrao: /soul|r&b/ },
  eletronica: { label: 'eletrônica', dominio: 'musica', padrao: /electro|eletro|house|techno|\bedm\b|\bdance\b/ },
  rap: { label: 'rap', dominio: 'musica', padrao: /\brap\b|hip.?hop|\btrap\b/ },
} satisfies Record<string, { label: string; dominio: Dominio; padrao: RegExp }>;

export type Genero = keyof typeof GENEROS;

export const IDS_GENEROS = Object.keys(GENEROS) as [Genero, ...Genero[]];

export const dominioDoTipo = (type: string): Dominio => (type === 'MUSIC' ? 'musica' : 'historias');

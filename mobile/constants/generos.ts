// Os ids são os mesmos de backend/src/data/generos.ts.
export interface OpcaoGenero {
  id: string;
  label: string;
}

export const GENEROS_HISTORIAS: OpcaoGenero[] = [
  { id: 'romance', label: 'Romance' },
  { id: 'comedia', label: 'Comédia' },
  { id: 'drama', label: 'Drama' },
  { id: 'suspense', label: 'Suspense e mistério' },
  { id: 'terror', label: 'Terror' },
  { id: 'ficcao', label: 'Ficção científica' },
  { id: 'fantasia', label: 'Fantasia' },
  { id: 'aventura', label: 'Ação e aventura' },
  { id: 'animacao', label: 'Animação' },
];

export const GENEROS_MUSICA: OpcaoGenero[] = [
  { id: 'pop', label: 'Pop' },
  { id: 'rock', label: 'Rock' },
  { id: 'mpb', label: 'MPB' },
  { id: 'sertanejo', label: 'Sertanejo' },
  { id: 'samba', label: 'Samba e axé' },
  { id: 'indie', label: 'Indie' },
  { id: 'soul', label: 'Soul e R&B' },
  { id: 'eletronica', label: 'Eletrônica' },
  { id: 'rap', label: 'Rap' },
];

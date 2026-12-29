export const colors = {
  // Rosa suave (fundo de cards primários)
  rosaSuave: '#FFB7C5',
  // Rosa profundo (títulos, botões principais)
  rosaProfundo: '#E96479',
  // Verde azeitona (fundo alternativo, contraste)
  verdeAzeitona: '#6B8E23',
  // Verde escuro (texto em fundos verdes, bordas)
  verdeEscuro: '#556B2F',
  // Creme / off-white (fundo de textos, áreas de leitura)
  creme: '#FDF5E6',
  // Amarelo pastel (destaques, ícones)
  amareloPastel: '#FFE156',
  // Lilás suave (elementos de "ela", suavidade)
  lilasSuave: '#C3B1E1',
  // Pêssego / laranja claro (botões terciários, tags)
  pespego: '#FF9F6B',
  // Neutros
  branco: '#FFFFFF',
  preto: '#1A1A1A',
  cinzaClaro: '#F5F0EE',
  cinzaMedio: '#C9B8AE',
  cinzaEscuro: '#8E7D77',
} as const;

export type ColorName = keyof typeof colors;

export const gradienteRomantico = ['#FFB7C5', '#FDF5E6', '#6B8E23'] as const;
export const gradienteRosa = ['#FFB7C5', '#E96479'] as const;
export const gradienteCremeVerde = ['#FDF5E6', '#6B8E23'] as const;

export const corPorTipo: Record<string, string> = {
  MOVIE: '#FFB7C5',
  SERIE: '#FF9F6B',
  BOOK: '#C3B1E1',
  MUSIC: '#6B8E23',
};
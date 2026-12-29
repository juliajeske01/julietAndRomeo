import { randomInt } from 'node:crypto';

const words = [
  'amor', 'beijo', 'brisa', 'calma', 'cafune', 'canto', 'chamego', 'dengo',
  'doce', 'encanto', 'estrela', 'festa', 'flor', 'jardim', 'laco', 'lago',
  'leve', 'luz', 'lua', 'mar', 'mel', 'mimo', 'mundo', 'ninho', 'nuvem',
  'oliva', 'ouro', 'paz', 'perola', 'poema', 'porto', 'querer', 'riso',
  'rosa', 'sereno', 'sol', 'sonho', 'sorte', 'terno', 'toque', 'tulipa',
  'vela', 'verso', 'vida', 'vinho', 'viola', 'vivo',
];

export function generateInviteCode(): string {
  const word = words[randomInt(words.length)];
  const number = randomInt(100_000, 1_000_000);
  return `${word}-${number}`;
}

export function normalizeInviteCode(code: string): string {
  return code.trim().toLowerCase().replace(/\s+/g, '-');
}

export function isShortInviteCode(code: string): boolean {
  return /^[a-z]+-\d{6}$/.test(code);
}

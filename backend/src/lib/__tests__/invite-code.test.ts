import { describe, expect, it } from 'vitest';
import {
  generateInviteCode,
  isShortInviteCode,
  normalizeInviteCode,
} from '../invite-code';

describe('invite codes', () => {
  it('generates a short word-and-number code', () => {
    const code = generateInviteCode();

    expect(isShortInviteCode(code)).toBe(true);
  });

  it('normalizes codes typed with capitals or spaces', () => {
    expect(normalizeInviteCode(' FLOR 123456 ')).toBe('flor-123456');
  });
});

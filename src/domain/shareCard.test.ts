import { describe, expect, it } from 'vitest';
import { shareCode } from './shareCard';

describe('cartão de partilha', () => {
  it('mostra só o código de convite, nunca o endereço', () => {
    expect(shareCode('https://josehenriquemonteiro0-bot.github.io/nefesh-life/?amigo=AB12&reset=x')).toBe('AB12');
    expect(shareCode('https://josehenriquemonteiro0-bot.github.io/nefesh-life/')).toBeNull();
    expect(shareCode('não é um link')).toBeNull();
  });
});

import { afterEach, describe, expect, it } from 'vitest';
import { convertText } from './locale';
import { setFeminine } from './ptBR';

describe('femininos nas duas versões', () => {
  afterEach(() => setFeminine(false));
  it('Portugal: só muda para quem indicou mulher', () => {
    expect(convertText('Bem-vindo ao NEFESH Premium!', 'pt-PT')).toBe('Bem-vindo ao NEFESH Premium!');
    setFeminine(true);
    expect(convertText('Bem-vindo ao NEFESH Premium!', 'pt-PT')).toBe('Bem-vinda ao NEFESH Premium!');
    expect(convertText('Sente-se cansado ou stressado?', 'pt-PT')).toBe('Sente-se cansada ou stressada?');
  });
  it('Brasil continua igual', () => {
    setFeminine(true);
    expect(convertText('Não, obrigado', 'pt-BR')).toBe('Não, obrigada');
  });
});

import { describe, expect, it } from 'vitest';
import { coachModel, isSimpleLog, photoModel } from './modelRoute';

const env = { MODEL: 'principal', MODEL_LIGHT: 'leve', MODEL_PHOTO: 'foto' };
describe('escolha do modelo', () => {
  it('registos simples vão para o modelo leve', () => {
    for (const t of ['bebi 2 copos de água', 'almocei arroz, feijão e bife', 'tomei minhas cápsulas de spirulina', 'dormi 7 horas', 'andei 8500 passos hoje', 'Pesei-me hoje: 82,4 kg', 'minha energia hoje tá 4'])
      expect(isSimpleLog(t), t).toBe(true);
  });
  it('perguntas e temas de saúde nunca são registos simples', () => {
    for (const t of ['Tomo varfarina, posso continuar a tomar a Spirulina?', 'Estou muito ansiosa e não consigo dormir', 'comi pouco porque estou grávida', 'A Spirulina cura a anemia?', 'faz-me um treino de pernas', 'me sugere uma receita para o jantar', 'bebi água e tive tonturas'])
      expect(isSimpleLog(t), t).toBe(false);
  });
  it('sensível → principal sempre; conversa: Premium no principal, grátis no leve', () => {
    expect(coachModel(env, 'bebi 2 copos', true)).toBe('leve');
    expect(coachModel(env, 'estou com dor de cabeça', false)).toBe('principal');
    expect(coachModel(env, 'me sugere ideias de receitas leves para o jantar', true)).toBe('principal');
    expect(coachModel(env, 'me sugere ideias de receitas leves para o jantar', false)).toBe('leve');
  });
  it('MODEL_CHAT substitui o principal só na conversa', () => {
    const e = { ...env, MODEL_CHAT: 'conversa' };
    expect(coachModel(e, 'estou com dor de cabeça', false)).toBe('conversa');
    expect(coachModel(e, 'me sugere ideias de receitas leves para o jantar', true)).toBe('conversa');
    expect(coachModel(e, 'bebi 2 copos', true)).toBe('leve');
  });
  it('sem modelo leve configurado, tudo fica como estava', () => {
    expect(coachModel({}, 'bebi 2 copos', false)).toBe('claude-opus-5-5');
    expect(photoModel({})).toBe('claude-opus-5-5');
    expect(photoModel(env)).toBe('foto');
  });
});

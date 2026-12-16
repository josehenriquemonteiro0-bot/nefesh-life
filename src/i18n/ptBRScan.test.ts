/**
 * Varredura da vista Brasil: nenhum termo de Portugal da revisão de 16/12 pode sobrar.
 * Passa todo o texto da app pelo conversor (como a app faz no ecrã) e procura os termos proibidos.
 * As receitas do Brasil são escritas à mão (não passam pelo conversor) e são verificadas como estão.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import BOOK from '../domain/recipeBook.json';
import { toBR } from './ptBR';

const FORBIDDEN = /(?<![\p{L}-])(défices?|repete esta|pôr uma foto|encomend\p{L}*|separador(es)?|investigação e desenvolvimento|de investigação|pipocas|citrinos|stressad[oa]|ajuda-me|deixei-lhe|a app|tomas|batidos?|espinafres|palhinha|poupa)(?![\p{L}])/giu;

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return files(p);
    return /\.(tsx?|json)$/.test(f) && !/\.test\.tsx?$/.test(f) && !p.includes('/i18n/') && !f.startsWith('recipeBook') ? [p] : [];
  });

/** Textos entre aspas e texto de JSX (aproximado, chega para a varredura). */
const texts = (src: string) => [...src.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`([^`]*)`|>([^<>{}]+)</g)].map((m) => m[1] ?? m[2] ?? m[3] ?? m[4] ?? '');

describe('vista Brasil sem termos de Portugal', () => {
  it('textos da app depois do conversor', () => {
    const left: string[] = [];
    for (const f of files(join(__dirname, '..'))) {
      for (const t of texts(readFileSync(f, 'utf8'))) {
        if (!/\s/.test(t)) continue; // identificadores e chaves
        for (const m of toBR(t).matchAll(FORBIDDEN)) left.push(`${f.split('/src/')[1]}: "${m[0]}" em «${toBR(t).slice(0, 80)}»`);
      }
    }
    expect(left).toEqual([]);
  });
  it('receitas do Brasil', () => {
    const left: string[] = [];
    const walk = (v: unknown): void => {
      if (typeof v === 'string') left.push(...(v.replace(/abacate batido/gi, '').match(FORBIDDEN) ?? []));
      else if (Array.isArray(v)) v.forEach(walk);
      else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) if (k !== 'id' && k !== 'img') walk(x);
    };
    walk((BOOK as { br: unknown }).br);
    expect(left).toEqual([]);
  });
  it('concordância com o perfil', () => {
    expect(toBR('Não, obrigado')).toBe('Não, obrigado');
    expect(toBR('Toma anticoagulantes ou imunossupressores')).toBe('Você toma anticoagulantes ou imunossupressores');
    expect(toBR('Diga ao Assistente: "estou stressado, ajuda-me a fazer uma pausa".')).toBe('Diga ao Assistente: "estou estressado, me ajuda a fazer uma pausa".');
  });
});

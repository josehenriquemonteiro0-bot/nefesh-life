/**
 * Idioma da app. Hoje: português de Portugal (texto original) e português do Brasil.
 * Para juntar outro idioma: acrescentar a LOCALES e um conversor/tradução em convertText.
 */
import { toBR, toFem } from './ptBR';

export type Locale = 'pt-PT' | 'pt-BR';

export const LOCALES: { id: Locale; flag: string; name: string; short: string }[] = [
  { id: 'pt-BR', flag: '🇧🇷', name: 'Português (Brasil)', short: 'Brasil' },
  { id: 'pt-PT', flag: '🇵🇹', name: 'Português (Portugal)', short: 'Portugal' },
];

const KEY = 'nefesh-life-idioma';

/** Idioma sugerido pelo telemóvel: pt-PT só quando o aparelho está em português de Portugal. */
export function guessLocale(nav = typeof navigator !== 'undefined' ? navigator.language : ''): Locale {
  return /^pt-PT/i.test(nav || '') ? 'pt-PT' : 'pt-BR';
}

/** O servidor (Worker) também usa este ficheiro: lá não há localStorage nem location. */
type KV = { getItem(k: string): string | null; setItem(k: string, v: string): void };
const store = () => (globalThis as { localStorage?: KV }).localStorage;

/** Idioma escolhido (ou null se a pessoa ainda não escolheu). */
export function storedLocale(): Locale | null {
  try {
    const v = store()?.getItem(KEY) ?? null;
    return v === 'pt-PT' || v === 'pt-BR' ? v : null;
  } catch {
    return null;
  }
}

export const currentLocale = (): Locale => storedLocale() ?? guessLocale();

/** Guarda a escolha. Recarrega a app para todos os textos mudarem de uma vez. */
/** A app regista aqui o que guardar antes de recarregar (separador e avaliação a meio). */
let beforeReload: (() => void) | null = null;
export const onLocaleReload = (fn: (() => void) | null) => { beforeReload = fn; };

export function setLocale(l: Locale, reload = true) {
  try {
    if (reload) beforeReload?.();
  } catch {
    /* nada a guardar */
  }
  try {
    store()?.setItem(KEY, l);
  } catch {
    /* sem armazenamento */
  }
  const loc = (globalThis as { location?: { reload(): void } }).location;
  if (reload && loc) loc.reload();
}

/** Texto no idioma escolhido (o texto da app está escrito em português de Portugal). */
export function convertText(t: string, l: Locale = currentLocale()) {
  return l === 'pt-BR' ? toBR(t) : toFem(t);
}

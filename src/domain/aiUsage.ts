/** Uso da IA neste aparelho (só no app; o servidor tem os seus próprios contadores). */
import { AI_LIMITS } from './aiLimits';

type K = 'coach' | 'foto';
const day = (d = new Date()) => d.toLocaleDateString('en-CA');
/** Segunda-feira da semana (as fotos grátis contam por semana). */
const week = (d = new Date()) => { const x = new Date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return `s${day(x)}`; };
const useKey = (k: K, period: string) => `nefesh-ia-uso:${period}:${k}`;
const read = (key: string) => { try { return Number(localStorage.getItem(key) || 0) || 0; } catch { return 0; } };
const FIRST = 'nefesh-ia-inicio';

/** Os primeiros dias de uso da IA (boas-vindas): limites dos 7 dias grátis. */
export function inWelcome(now = new Date()): boolean {
  try {
    let first = localStorage.getItem(FIRST);
    if (!first) { first = day(now); localStorage.setItem(FIRST, first); }
    return (now.getTime() - new Date(`${first}T00:00:00`).getTime()) / 86400000 < AI_LIMITS.welcomeDays;
  } catch { return false; }
}
export const usedToday = (k: K) => read(useKey(k, day()));
export const usedThisWeek = (k: K) => read(useKey(k, week()));
export function noteUse(k: K) {
  try {
    localStorage.setItem(useKey(k, day()), String(usedToday(k) + 1));
    localStorage.setItem(useKey(k, week()), String(usedThisWeek(k) + 1));
  } catch { /* sem armazenamento */ }
}
/** Limite grátis em vigor e o período ("hoje" ou "esta semana"). */
export function freeLimit(k: K): { n: number; per: 'hoje' | 'esta semana' } {
  if (inWelcome()) return { n: k === 'coach' ? AI_LIMITS.coach.trial : AI_LIMITS.foto.trial, per: 'hoje' };
  return k === 'coach' ? { n: AI_LIMITS.coach.free, per: 'hoje' } : { n: AI_LIMITS.foto.freeWeek, per: 'esta semana' };
}
/** Quantas restam no plano grátis (hoje, ou esta semana nas fotos depois das boas-vindas). */
export function freeLeft(k: K) {
  const l = freeLimit(k);
  return Math.max(0, l.n - (l.per === 'hoje' ? usedToday(k) : usedThisWeek(k)));
}

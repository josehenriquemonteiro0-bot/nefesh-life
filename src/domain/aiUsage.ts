/** Uso diário da IA neste aparelho (só no app; o servidor não usa este ficheiro). */
import { AI_LIMITS } from './aiLimits';

/** Uso de hoje neste aparelho (para o contador do plano grátis bater sempre com o limite mostrado). */
const useKey = (k: 'coach' | 'foto', day = new Date().toLocaleDateString('en-CA')) => `nefesh-ia-uso:${day}:${k}`;
export function usedToday(k: 'coach' | 'foto'): number {
  try { return Number(localStorage.getItem(useKey(k)) || 0) || 0; } catch { return 0; }
}
export function noteUse(k: 'coach' | 'foto') {
  try { localStorage.setItem(useKey(k), String(usedToday(k) + 1)); } catch { /* sem armazenamento */ }
}
/** Quantas restam hoje no plano grátis. */
export const freeLeft = (k: 'coach' | 'foto') => Math.max(0, AI_LIMITS[k].free - usedToday(k));

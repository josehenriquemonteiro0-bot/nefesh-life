/**
 * Uso da IA: o número que conta é o do servidor (pedido /restam e a resposta de cada uso).
 * Este aparelho guarda também a sua conta, só para quando não há ligação.
 */
import { AI_LIMITS, coachText, fotoText } from './aiLimits';
import { getAuth } from './account';
import { PHOTO_API, deviceId } from './photo';
import { premiumProof } from './premium';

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
    const first = localStorage.getItem(FIRST);
    // ainda não usou a IA: as boas-vindas começam no primeiro uso (como no servidor)
    if (!first) return true;
    return (now.getTime() - new Date(`${first}T00:00:00`).getTime()) / 86400000 < AI_LIMITS.welcomeDays;
  } catch { return false; }
}
const startWelcome = () => { try { if (!localStorage.getItem(FIRST)) localStorage.setItem(FIRST, day()); } catch { /* sem armazenamento */ } };
export const usedToday = (k: K) => read(useKey(k, day()));
export const usedThisWeek = (k: K) => read(useKey(k, week()));
export function noteUse(k: K) {
  startWelcome();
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

/** O que resta, como o servidor conta: quantas, de quantas, e se é por dia ou por semana. */
export interface Left { remaining: number; limit: number; per: 'hoje' | 'esta semana' }
type Snap = { coach?: Left; foto?: Left; tier?: string; at: number };
let snap: Snap = { at: 0 };
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
export const subscribeLeft = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const leftSnapshot = () => snap;

/** Pergunta ao servidor quantas mensagens e fotos restam (não gasta nada). */
export async function refreshLeft(force = false) {
  if (!force && Date.now() - snap.at < 30_000) return;
  try {
    const r = await fetch(`${PHOTO_API}/restam`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ device: deviceId(), ...premiumProof(getAuth()?.token) }) });
    if (!r.ok) return;
    const j = (await r.json()) as { tier?: string; coach?: Left; foto?: Left };
    if (!j.coach || !j.foto) return;
    startWelcome();
    snap = { coach: j.coach, foto: j.foto, tier: j.tier, at: Date.now() };
    emit();
  } catch { /* sem ligação: fica a conta deste aparelho */ }
}

/** Depois de um uso, o servidor diz quantas restam: atualiza o número em todo o lado. */
export function noteLeft(k: K, remaining: number, limit?: number) {
  const cur = snap[k];
  snap = { ...snap, [k]: { remaining, limit: limit ?? cur?.limit ?? remaining, per: cur?.per ?? (k === 'foto' && !inWelcome() ? 'esta semana' : 'hoje') } };
  emit();
}

/** O que resta: o número do servidor quando o temos; sem ligação, a conta deste aparelho. */
export function left(k: K, premium: boolean): Left {
  const s = snap[k];
  if (s) return s;
  if (premium) {
    const n = k === 'coach' ? AI_LIMITS.coach.premium : AI_LIMITS.foto.premium;
    return { remaining: Math.max(0, n - usedToday(k)), limit: n, per: 'hoje' };
  }
  const l = freeLimit(k);
  return { remaining: freeLeft(k), limit: l.n, per: l.per };
}

/** "Restam 2 mensagens hoje" / "Restam 3 fotos esta semana". */
export function leftText(k: K, premium: boolean) {
  const x = left(k, premium);
  const base = `Restam ${k === 'coach' ? coachText(x.remaining) : fotoText(x.remaining)} ${x.per}`;
  // nos dias com mais folga, diz o que vem a seguir (para não contradizer a tabela do Premium)
  const tier = snap.tier ?? (!premium && inWelcome() ? 'boasvindas' : undefined);
  if (tier === 'boasvindas')
    return `${base} (boas-vindas nos primeiros dias; depois, ${k === 'coach' ? `${coachText(AI_LIMITS.coach.free)} por dia` : `${fotoText(AI_LIMITS.foto.freeWeek)} por semana`})`;
  if (tier === 'trial')
    return `${base} (7 dias grátis; depois, ${k === 'coach' ? `${AI_LIMITS.coach.premium} mensagens` : fotoText(AI_LIMITS.foto.premium)} por dia)`;
  return base;
}
/** Está nos primeiros dias com mais folga (boas-vindas) ou nos 7 dias grátis? */
export const bonusActive = () => snap.tier ? snap.tier === 'boasvindas' || snap.tier === 'trial' : inWelcome();

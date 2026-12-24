/**
 * Dados do app Saúde (iPhone, Apple Watch e relógios que escrevem no app Saúde),
 * enviados pelo atalho NEFESH Saúde para a conta e trazidos para a app.
 */
import type { AppState, DataSource } from './types';
import { setSource } from './sources';
import { keyDaysAgo } from './dates';

export interface HealthDay {
  steps?: number;
  sleepH?: number;
  exMin?: number;
  /** coração em repouso (bpm, média do dia), variabilidade cardíaca (ms, média do dia) e peso (kg, última pesagem) */
  rhr?: number;
  hrv?: number;
  kg?: number;
  at: string;
}

/** Link do atalho partilhado pelo iCloud (definido quando o atalho oficial estiver criado). */
export const HEALTH_SHORTCUT_URL: string =
  (import.meta.env.VITE_HEALTH_SHORTCUT as string | undefined)?.trim() || '';

export const HEALTH_WORKOUT_ID = 'saude-exercicio';

/**
 * Junta os dias recebidos aos registos. Devolve true se mudou alguma coisa.
 * Os minutos de exercício do relógio entram como atividade, descontando os treinos
 * registados à mão nesse dia (para não contar duas vezes).
 */
export function applyHealthDays(S: AppState, days: Record<string, HealthDay>, source: DataSource = 'integration'): boolean {
  let changed = false;
  for (const [date, h] of Object.entries(days)) {
    const l = (S.logs[date] = S.logs[date] || {});
    if (h.steps !== undefined && (l.steps !== h.steps || l.src?.steps !== source)) {
      l.steps = h.steps;
      setSource(l, 'steps', source);
      changed = true;
    }
    // o sono escrito pela pessoa tem prioridade; o medido atualiza-se (o relógio pode só terminar de gravar a noite mais tarde)
    if (h.sleepH !== undefined && (l.sleepH === undefined || (l.src?.sleepH !== undefined && l.sleepH !== h.sleepH))) {
      l.sleepH = h.sleepH;
      setSource(l, 'sleepH', source);
      changed = true;
    }
    if (h.exMin !== undefined) {
      const manual = (l.workouts || []).filter((w) => w.sessionId !== HEALTH_WORKOUT_ID);
      const extra = Math.max(0, h.exMin - manual.reduce((t, w) => t + w.minutes, 0));
      const prev = (l.workouts || []).find((w) => w.sessionId === HEALTH_WORKOUT_ID);
      if ((prev?.minutes ?? 0) !== extra) {
        l.workouts = extra ? [...manual, { sessionId: HEALTH_WORKOUT_ID, title: 'Exercício (app Saúde)', minutes: extra, mvpa: extra, strength: false }] : manual;
        changed = true;
      }
      if (extra && l.src?.exMin !== source) {
        setSource(l, 'exMin', source);
        changed = true;
      }
    }
    for (const f of ['rhr', 'hrv'] as const) {
      if (h[f] !== undefined && l[f] !== h[f]) {
        l[f] = h[f];
        changed = true;
      }
    }
    if (h.kg !== undefined && addHealthWeight(S, date, h.kg)) changed = true;
    if (Object.keys(l).length === 0) delete S.logs[date];
  }
  return changed;
}

/** Peso do app Saúde: entra no registo do corpo se nesse dia ainda não houver peso escrito. */
function addHealthWeight(S: AppState, date: string, kg: number): boolean {
  if (!(kg >= 25 && kg <= 350)) return false;
  const log = (S.bodyLog = S.bodyLog ?? []);
  const e = log.find((x) => x.date === date);
  if (e?.peso !== undefined && !e.saude) return false;
  const v = Math.round(kg * 10) / 10;
  if (e) {
    if (e.peso === v) return false;
    e.peso = v;
    e.saude = true;
  } else {
    log.push({ date, peso: v, saude: true });
    log.sort((a, b) => a.date.localeCompare(b.date));
  }
  return true;
}

/** Médias dos últimos n dias do coração em repouso e da variabilidade (só dias medidos). */
export function heartAverages(S: AppState, n = 7, now = new Date()) {
  const avg = (f: 'rhr' | 'hrv') => {
    const v: number[] = [];
    for (let i = 0; i < n; i++) {
      const x = S.logs[keyDaysAgo(i, now)]?.[f];
      if (x !== undefined) v.push(x);
    }
    return v.length ? { value: Math.round(v.reduce((a, b) => a + b, 0) / v.length), days: v.length } : null;
  };
  return { rhr: avg('rhr'), hrv: avg('hrv') };
}

/** Data da última receção, para mostrar "últimos dados: …". */
export function lastHealthAt(days: Record<string, HealthDay>) {
  return Object.values(days).map((d) => d.at).sort().pop();
}

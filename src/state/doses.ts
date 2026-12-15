import { todayKey } from '../domain/dates';
import { inAdaptation, planFor, slotsFor } from '../domain/plan';
import { addDaysKey, shortDate } from '../domain/dates';
import { applyDose } from '../domain/doses';
import { pushRitualDone } from '../domain/push';
import { streak, took } from '../domain/stats';
import type { AppState, DayLog } from '../domain/types';
import { useStore } from './store';

/** Com o ritual de hoje acabado de cumprir: cancela o lembrete e devolve a mensagem. */
export function ritualJustDone(S: AppState, before: DayLog | undefined, after: DayLog) {
  const S2 = { ...S, logs: { ...S.logs, [todayKey()]: after } };
  if (!took(S2, after) || took(S, before)) return null;
  if (S.notifications) pushRitualDone();
  const n = streak(S2);
  const adapt = adaptationNote(S);
  return `Ritual do dia cumprido. ${n} ${n === 1 ? 'dia seguido' : 'dias seguidos'}.${adapt ? ` ${adapt}` : ''}`;
}

/** Semana de adaptação: a toma é metade da dose até ao 8.º dia (a fórmula não muda, só explicamos). */
export function adaptationNote(S: AppState, now = new Date()) {
  if (!inAdaptation(S, now) || !S.planStart) return null;
  const full = planFor(S).caps;
  const half = Math.ceil(full / 2);
  if (half === full) return null;
  return `Semana de adaptação: metade da dose até ${shortDate(addDaysKey(S.planStart, 7))}.`;
}

const ofSlot = (label: string) => {
  const l = label.toLowerCase();
  if (l === 'manhã') return 'da manhã';
  if (/^(almoço|jantar|pré-treino)$/.test(l)) return `do ${l}`;
  if (/^antes do /.test(l)) return `de ${l}`;
  if (/^na /.test(l)) return `da ${l.slice(3)}`;
  return `(${l})`;
};

/** Depois de marcar uma toma sem fechar o dia: "dose 1 de 2 tomada — falta a dose do almoço". */
export function partialDoseMsg(S: AppState, after: DayLog) {
  const sl = slotsFor(S);
  if (sl.length < 2) return null;
  const d = after.doses ?? [];
  const done = sl.filter((_, i) => d[i]).length;
  const missing = sl.findIndex((_, i) => !d[i]);
  if (done === 0 || missing < 0) return null;
  return `Dose ${done} de ${sl.length} tomada — falta a dose ${ofSlot(sl[missing].l)}.`;
}

export function useDoseToggle() {
  const { S, todayLog: l, updateToday, toast } = useStore();
  const sl = slotsFor(S);
  const doses = l.doses || [];
  const toggle = (i: number) => {
    const after: DayLog = JSON.parse(JSON.stringify(l));
    applyDose(S, after, i, !doses[i]);
    updateToday((t) => applyDose(S, t, i, !doses[i]));
    const msg = ritualJustDone(S, l, after) ?? (!doses[i] ? partialDoseMsg(S, after) : null);
    if (msg) toast(msg);
  };
  return { slots: sl, doses, toggle };
}

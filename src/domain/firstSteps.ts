/**
 * Primeiros passos: nos 3 primeiros dias, o Início mostra só 3 coisas para aprender o essencial
 * (tomar a Spirulina, falar com o assistente, fazer o check-in). Cada uma marca-se sozinha quando é feita;
 * com as três feitas, o cartão dá os parabéns e sai.
 */
import { daysSince, todayKey } from './dates';
import type { AppState } from './types';

export type FirstStep = 'ritual' | 'assistente' | 'checkin';
export const FIRST_STEPS: { id: FirstStep; title: string; how: string }[] = [
  { id: 'ritual', title: 'Tomar a Spirulina', how: 'Toque em "Tomei" no cartão A seguir.' },
  { id: 'assistente', title: 'Falar com o assistente', how: 'Diga o que comeu ou bebeu, como falaria com um amigo.' },
  { id: 'checkin', title: 'Fazer o check-in de hoje', how: '30 segundos: energia, sono e disposição.' },
];

export function firstSteps(S: Pick<AppState, 'ans' | 'sample' | 'planStart' | 'logs' | 'usedCoach' | 'firstStepsDone'>, now = new Date()) {
  if (!S.ans || S.sample || !S.planStart || S.firstStepsDone) return null;
  if (daysSince(S.planStart, now) > 2) return null; // dias 1 a 3
  const l = S.logs[todayKey(now)];
  const done: Record<FirstStep, boolean> = {
    ritual: !!l?.doses?.some(Boolean) || Object.values(S.logs).some((x) => x?.doses?.some(Boolean)),
    assistente: !!S.usedCoach,
    checkin: l?.e !== undefined,
  };
  const n = FIRST_STEPS.filter((s) => done[s.id]).length;
  return { done, n, all: n === FIRST_STEPS.length };
}

/**
 * A primeira semana: o que a pessoa ganha e quando (dias 1 a 8).
 * Mostra logo no 1.º dia que o esforço tem retorno rápido: comparação ao 2.º check-in,
 * o primeiro insight ao 4.º, o relatório no domingo e a reavaliação ao 7.º dia.
 */
export interface Milestone { id: string; title: string; how: string; done: boolean }
export function firstWeekPath(S: Pick<AppState, 'ans' | 'sample' | 'planStart' | 'logs' | 'evals' | 'firstWeekHidden'>, now = new Date()) {
  if (!S.ans || S.sample || !S.planStart || S.firstWeekHidden) return null;
  const day = daysSince(S.planStart, now) + 1;
  if (day > 8) return null;
  const checkins = Object.entries(S.logs).filter(([k, l]) => k >= S.planStart! && k <= todayKey(now) && l?.e !== undefined).length;
  // primeiro domingo às 18h a partir do início (se começou ao domingo depois das 18h, o seguinte)
  const start = new Date(`${S.planStart}T12:00:00`);
  const sunday = new Date(start);
  sunday.setDate(start.getDate() + ((7 - start.getDay()) % 7));
  sunday.setHours(18, 0, 0, 0);
  if (sunday.getTime() < start.getTime() - 6 * 3600e3) sunday.setDate(sunday.getDate() + 7);
  const dd = `${String(sunday.getDate()).padStart(2, '0')}/${String(sunday.getMonth() + 1).padStart(2, '0')}`;
  const left = (n: number) => (checkins >= n ? 'Feito' : n - checkins === 1 ? 'Falta 1 check-in' : `Faltam ${n - checkins} check-ins`);
  const list: Milestone[] = [
    { id: 'partida', title: 'O seu ponto de partida', how: 'Índice NEFESH, plano da Spirulina e metas do dia', done: S.evals.length > 0 },
    { id: 'compara', title: 'Energia de ontem e de hoje lado a lado', how: left(2), done: checkins >= 2 },
    { id: 'insight', title: 'O primeiro insight: o que mais mexe com a sua energia', how: left(4), done: checkins >= 4 },
    { id: 'relatorio', title: `O relatório da sua semana, domingo (${dd}) às 18h`, how: 'Com tudo o que registar até lá', done: now.getTime() >= sunday.getTime() },
    { id: 'reavaliar', title: 'Reavaliação ao 7.º dia', how: 'Compare o Índice com o de partida', done: S.evals.length > 1 },
  ];
  if (list.every((m) => m.done)) return null;
  return { day, list, next: list.find((m) => !m.done)!.id };
}

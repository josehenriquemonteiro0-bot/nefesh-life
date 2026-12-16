/**
 * Próxima ação do dia no Início: a coisa mais útil a fazer agora, pela hora e pelo que já foi feito.
 * Ordem: a toma de Spirulina em falta → a medicação da hora → a água atrasada → a refeição da hora → o check-in à noite → tudo feito.
 */
import { todayKey } from './dates';
import { planFor, slotPhrase, slotsFor } from './plan';
import type { AppState, DayLog } from './types';
import { medsToday } from './meds';
import { MICRO, challengeState } from './firstWeek';
import type { AreaKey } from './types';
import { DEFAULT_BED, validTime } from './sleep';

export type ActionKind = 'dose' | 'med' | 'agua' | 'refeicao' | 'checkin' | 'treino' | 'desafio' | 'ritual' | 'feito';
export interface NextAction {
  kind: ActionKind;
  title: string;
  detail: string;
  /** índice da toma (para marcar com um toque) */
  slot?: number;
  /** toma de medicação (id@hora) */
  med?: string;
  /** hora sugerida (ex.: "08:30", "agora", "até às 15:00") */
  when?: string;
}

/** Desafio da semana: a partir de que hora entra no "A seguir" e a hora sugerida. */
const CH_TIME: Record<AreaKey, { from: number; to?: number; when: string }> = {
  movimento: { from: 13, when: '13:30, depois do almoço' },
  energia: { from: 15, when: '16:00' },
  sono: { from: 21, when: '22:30' },
  nutricao: { from: 11.5, to: 15, when: 'ao almoço' },
  hidratacao: { from: 7, when: 'ao longo do dia' },
};

/** Hora (0–24) a partir da qual cada toma "conta" como devida. */
const slotHour = (label: string) => (/almoço/i.test(label) ? 12 : /lanche|treino/i.test(label) ? 16 : /jantar/i.test(label) ? 19 : 8);

export function nextAction(S: AppState, l: DayLog, now = new Date()): NextAction {
  const h = now.getHours() + now.getMinutes() / 60;
  if (!S.ans) return { kind: 'feito', title: 'Faça a sua avaliação', detail: '2 minutos para o seu plano.' };
  const slots = slotsFor(S, now);
  const doses = l.doses ?? [];
  // 1. a toma de Spirulina devida (ou a primeira, de manhã)
  const due = slots.findIndex((s, i) => !doses[i] && h >= slotHour(s.l) - 1);
  const slotTime = (i: number) => {
    // jejum: a toma vai com a refeição, e o rótulo já traz a hora (ex.: "Na 1.ª refeição (almoço, 12:00)")
    const inLabel = slots[i].l.match(/\b(\d{2}:\d{2})\b/)?.[1];
    if (inLabel) return inLabel;
    return i === 0 && S.reminder ? S.reminder : `${String(slotHour(slots[i].l)).padStart(2, '0')}:00`;
  };
  // nunca mostra uma hora que já passou como "a seguir": passa a "em atraso"
  // no 1.º dia do plano nada está "em atraso": a pessoa acabou de se cadastrar
  const firstDay = S.planStart === todayKey(now);
  const late = (t: string) => !firstDay && h - (Number(t.slice(0, 2)) + Number(t.slice(3, 5)) / 60) > 0.25;
  const total = slots.length;
  const ofN = (i: number) => (total > 1 ? ` · dose ${i + 1} de ${total}` : '');
  if (due >= 0) {
    const t = slotTime(due);
    return late(t)
      ? { kind: 'dose', slot: due, title: `Toma em atraso: Spirulina${slotPhrase(slots[due].l)}`, detail: `Ainda vai a tempo${ofN(due)}. Um toque para marcar quando tomar.`, when: `em atraso (era às ${t})` }
      : { kind: 'dose', slot: due, title: firstDay && !doses.some(Boolean) ? 'A sua primeira dose de Spirulina' : `Tomar a Spirulina${slotPhrase(slots[due].l)}`, detail: `Um toque para marcar${ofN(due)}. É o centro do seu ritual.`, when: firstDay && h - (Number(t.slice(0, 2)) + Number(t.slice(3, 5)) / 60) > 0.25 ? 'hoje' : t };
  }
  // 1b. medicação ou suplemento já na hora e ainda por tomar (até 3 horas depois)
  const med = medsToday(S, l, now).find((t) => t.due && !t.taken && h - (Number(t.time.slice(0, 2)) + Number(t.time.slice(3)) / 60) <= 3);
  if (med) return { kind: 'med', med: med.key, title: late(med.time) ? `Em atraso: ${med.med.name}` : med.med.name, detail: `${med.med.dose ? `${med.med.dose}. ` : ''}Um toque quando tomar.`, when: late(med.time) ? `em atraso (era às ${med.time})` : med.time };
  // 2. água atrasada face ao ritmo do dia (das 8h às 22h)
  const goal = planFor(S).water;
  const expected = Math.floor((goal * Math.min(1, Math.max(0, (h - 8) / 14))));
  const w = l.water ?? 0;
  if (w < expected) return { kind: 'agua', title: 'Beber água', detail: `Já bebeu ${w} de ${goal} copos hoje. Beba mais ${expected - w} agora para chegar à meta a tempo.`, when: 'agora' };
  // 2b. o desafio da semana, à hora em que faz sentido
  const ch = challengeState(S, now);
  const chOpen = ch && !ch.ended && !ch.doneToday ? ch : null;
  if (chOpen) {
    const t = CH_TIME[chOpen.c.area];
    if (h >= t.from && (t.to === undefined || h < t.to)) return { kind: 'desafio', title: MICRO[chOpen.c.area].title, detail: `Desafio da semana · dia ${chOpen.day} de 7. ${MICRO[chOpen.c.area].text}`, when: t.when };
  }
  // 3. refeição da hora sem registo
  const meals = l.meals ?? {};
  const has = (k: keyof NonNullable<DayLog['meals']>) => (meals[k] ?? []).some((e) => !e.auto);
  if (h >= 12.5 && h < 15.5 && !has('almoco')) return { kind: 'refeicao', title: 'Registar o almoço', detail: 'Uma foto do prato chega.', when: 'até às 15:30' };
  if (h >= 20 && h < 22.5 && !has('jantar')) return { kind: 'refeicao', title: 'Registar o jantar', detail: 'Uma foto do prato chega.', when: 'até às 22:30' };
  // 4. check-in ao fim do dia
  if (h >= 18 && !l.e) return { kind: 'checkin', title: 'Fazer o check-in', detail: '30 segundos: como foi o seu dia?', when: 'antes de dormir' };
  // 4b. o ritual da noite, na hora antes de deitar (só para quem escolheu a hora de deitar ou ligou o lembrete)
  // (também para quem escolheu "dormir melhor" no cadastro, com a hora habitual)
  if (((S.sleep && (S.sleep.ritualRemind || S.sleep.bed)) || S.ans?.extras?.includes('sono')) && !l.ritual) {
    const bed = validTime(S.sleep?.bed) ? S.sleep!.bed! : DEFAULT_BED;
    let b = Number(bed.slice(0, 2)) + Number(bed.slice(3)) / 60;
    if (b < 12) b += 24;
    const hh = h < 12 ? h + 24 : h;
    if (hh >= b - 1.25 && hh < b + 1) return { kind: 'ritual', title: 'Ritual da noite', detail: 'Luzes baixas, esvaziar a cabeça, uma respiração e um som para adormecer.', when: `antes das ${bed}` };
  }
  // 5. a toma que ainda falta mais tarde
  const later = slots.findIndex((_, i) => !doses[i]);
  if (later >= 0) return { kind: 'dose', slot: later, title: `Spirulina${slotPhrase(slots[later].l)}`, detail: `Pode marcar já, se tomou${ofN(later)}.`, when: late(slotTime(later)) ? `em atraso (era às ${slotTime(later)})` : slotTime(later) };
  if (chOpen) return { kind: 'desafio', title: MICRO[chOpen.c.area].title, detail: `Desafio da semana · dia ${chOpen.day} de 7. Pode marcar já, se fez.`, when: CH_TIME[chOpen.c.area].when };
  return { kind: 'feito', title: 'Tudo em dia por agora 🎉', detail: 'Bom trabalho. Volte mais logo.' };
}

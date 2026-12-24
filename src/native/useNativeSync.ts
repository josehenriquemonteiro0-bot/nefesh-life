/**
 * Ligações nativas da app do iPhone, chamadas uma vez a partir da App:
 * - Apple Health: traz passos, sono e exercício ao abrir e ao voltar à app;
 * - lembretes: mantém agendadas no telemóvel as notificações da Spirulina, medicação, assistente, ciclo e jejum.
 */
import { useEffect } from 'react';
import { applyHealthDays } from '../domain/healthSync';
import { localReminders } from '../domain/localReminders';
import { isNative } from '../domain/platform';
import type { AppState } from '../domain/types';
import { readNativeHealth } from './health';
import { onDoseAction, snoozeDose, syncNativeReminders } from './notify';
import { applyDose } from '../domain/doses';
import { slotsFor } from '../domain/plan';
import { todayKey } from '../domain/dates';

export function useNativeSync(S: AppState, update: (fn: (d: AppState) => void) => void) {
  const native = isNative();
  const healthOn = native && !!S.health2?.native;

  useEffect(() => {
    if (!healthOn) return;
    let busy = false;
    const run = async () => {
      if (busy) return;
      busy = true;
      try {
        const days = await readNativeHealth();
        if (!Object.keys(days).length) return;
        update((d) => {
          const changed = applyHealthDays(d, days, 'device');
          const old = d.health2?.lastAt ? Date.parse(d.health2.lastAt) : 0;
          if (d.health2 && (changed || Date.now() - old > 3600e3)) d.health2.lastAt = new Date().toISOString();
        });
      } catch {
        /* sem autorização ou sem dados */
      } finally {
        busy = false;
      }
    };
    run();
    const onVis = () => !document.hidden && run();
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [healthOn]); // eslint-disable-line react-hooks/exhaustive-deps

  // botões da notificação da Spirulina: «Tomei» marca a próxima toma de hoje; «Em 15 min» lembra outra vez
  useEffect(() => {
    if (!native) return;
    return onDoseAction((action, n) => {
      if (action === 'depois') {
        snoozeDose(n.title ?? 'Hora do seu ritual NEFESH 🌿', n.body ?? 'Está na hora da sua Spirulina de hoje.');
        return;
      }
      update((d) => {
        const t = (d.logs[todayKey()] ??= {});
        const i = slotsFor(d).findIndex((_, k) => !t.doses?.[k]);
        if (i >= 0) applyDose(d, t, i, true);
      });
    });
  }, [native]); // eslint-disable-line react-hooks/exhaustive-deps

  const items = native && S.notifications && !S.sample ? localReminders(S) : [];
  const key = native ? JSON.stringify(items) : '';
  useEffect(() => {
    if (native) syncNativeReminders(items);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
}

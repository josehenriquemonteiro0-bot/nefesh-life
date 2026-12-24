/**
 * Lembretes nativos do iPhone (Capacitor Local Notifications): agendados no próprio telemóvel.
 * Só corre na app nativa; na versão web as notificações continuam a vir do servidor (Web Push).
 */
import { LocalNotifications } from '@capacitor/local-notifications';
import { isSim } from '../testDate';
import type { LocalReminder } from '../domain/localReminders';
import { isNative } from '../domain/platform';
import { convertText } from '../i18n/locale';

/** Pede autorização para notificações. Devolve null se ficou autorizado, ou a mensagem para a pessoa. */
export async function enableNativeNotifications(): Promise<string | null> {
  if (!isNative()) return 'Só na app do iPhone.';
  try {
    let p = await LocalNotifications.checkPermissions();
    if (p.display !== 'granted') p = await LocalNotifications.requestPermissions();
    return p.display === 'granted' ? null : 'As notificações foram bloqueadas. Pode autorizá-las em Definições → NEFESH Life → Notificações.';
  } catch {
    return 'Não foi possível ativar as notificações.';
  }
}

/** Botões do lembrete da Spirulina. Abrem a app (é o que funciona sempre, mesmo com a app fechada). */
export const DOSE_ACTIONS = 'NEFESH_DOSE';
let typesReady: Promise<void> | null = null;
function registerTypes() {
  typesReady ??= LocalNotifications.registerActionTypes({
    types: [{ id: DOSE_ACTIONS, actions: [{ id: 'tomei', title: convertText('Tomei ✓'), foreground: true }, { id: 'depois', title: convertText('Em 15 min'), foreground: true }] }],
  }).catch(() => {});
  return typesReady;
}

/** «Em 15 min»: volta a lembrar daqui a 15 minutos, com os mesmos botões. */
export async function snoozeDose(title: string, body: string) {
  if (!isNative()) return;
  await registerTypes();
  await LocalNotifications.schedule({
    notifications: [{ id: 2_000_000_001, title, body, actionTypeId: DOSE_ACTIONS, schedule: { at: new Date(Date.now() + 15 * 60e3), allowWhileIdle: true } }],
  }).catch(() => {});
}

/** Avisa quando a pessoa toca num botão da notificação. */
export function onDoseAction(fn: (action: 'tomei' | 'depois', n: { title?: string; body?: string }) => void) {
  if (!isNative()) return () => {};
  const h = LocalNotifications.addListener('localNotificationActionPerformed', (e) => {
    if (e.actionId === 'tomei' || e.actionId === 'depois') fn(e.actionId, e.notification);
  });
  return () => { h.then((x) => x.remove()).catch(() => {}); };
}

let last = '';
/** Deixa agendado exatamente o que a lista diz (cancela o que sobrou de antes). */
export async function syncNativeReminders(items: LocalReminder[]) {
  // modo simulação: os lembretes reais do iPhone ficam como estavam
  if (!isNative() || isSim()) return;
  const mark = JSON.stringify(items);
  if (mark === last) return;
  try {
    if ((await LocalNotifications.checkPermissions()).display !== 'granted') return;
    const pending = (await LocalNotifications.getPending()).notifications;
    await registerTypes();
    if (pending.length) await LocalNotifications.cancel({ notifications: pending.map((n) => ({ id: n.id })) });
    if (items.length) {
      await LocalNotifications.schedule({
        notifications: items.map((r) => {
          const [hour, minute] = (r.daily ?? '00:00').split(':').map(Number);
          return {
            id: r.id,
            title: convertText(r.title),
            body: convertText(r.body),
            ...(r.actions === 'dose' ? { actionTypeId: DOSE_ACTIONS } : {}),
            schedule: r.daily ? { on: { hour, minute }, repeats: true, allowWhileIdle: true } : { at: r.at, allowWhileIdle: true },
          };
        }),
      });
    }
    last = mark;
  } catch {
    /* tenta outra vez na próxima alteração */
  }
}

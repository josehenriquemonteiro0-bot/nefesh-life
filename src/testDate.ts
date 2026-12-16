/**
 * Modo simulação (só para testes da equipa): a app passa a usar uma "data interna" N dias à frente,
 * para ver o ritual, as sequências, os check-ins, a evolução semanal, os relatórios e o fim do Premium
 * sem esperar dias reais.
 *
 * Isolamento (os dados reais nunca mudam):
 * - ao entrar, os dados deste telemóvel são copiados para uma "caixa de simulação" (chaves `sim:…`);
 *   durante a simulação a app só lê e escreve nessa caixa; a conta (sessão) não é copiada,
 *   por isso não há sincronização com a conta, comunidade, liga nem Premium do servidor;
 * - nenhum pedido sai para outros servidores (IA, estatísticas, avisos de falhas, comunidade);
 * - os ficheiros dos planos vão para outra base de dados; os lembretes do iPhone não são alterados;
 * - ao sair, a caixa é apagada e a app volta exatamente ao estado real de antes.
 *
 * Ativar: `?simularDias=7` no endereço, ou 7 toques na versão (Perfil → Os meus dados).
 * Tem de ser importado antes de tudo o resto (main.tsx).
 */
export const SIM_KEY = 'nefesh-life-simulacao';
/** Chave do antigo modo de teste (não isolado): já não é usada. */
const OLD_TEST_KEY = 'nefesh-life-dias-teste';
const PREFIX = 'sim:';
/** A sessão da conta fica fora da caixa: sem conta, nada é sincronizado. */
const NOT_COPIED = ['nefesh-life-conta'];
export const SIM_OFFLINE_MSG = 'Modo simulação: sem ligação ao servidor (assistente, foto do prato, comunidade e conta ficam desligados).';

/** Cópia de teste da web (v2 ou computador). Na app do iPhone o endereço também é "localhost", por isso fica de fora. */
const nativeApp = () => typeof window !== 'undefined' && !!(window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.();
export const isTestCopy = () => typeof location !== 'undefined' && !nativeApp() && /nefesh-life-v2|localhost|127\.0\.0\.1/.test(location.hostname);

const hasStorage = typeof Storage !== 'undefined' && typeof localStorage !== 'undefined';

/** "Ver como" na cópia de teste da web: 'gratis' mostra os limites do plano grátis; 'premium' (por omissão) tudo aberto. */
export const VIEW_KEY = 'nefesh-life-ver-como';
export function viewAsFree(): boolean {
  if (!isTestCopy()) return false;
  try {
    const q = new URLSearchParams(location.search).get('ver');
    if (q === 'gratis' || q === 'premium') localStorage.setItem(VIEW_KEY, q);
    return localStorage.getItem(VIEW_KEY) === 'gratis';
  } catch { return false; }
}
export function setViewAs(v: 'gratis' | 'premium') {
  try { localStorage.setItem(VIEW_KEY, v); } catch { /* sem armazenamento */ }
  const u = new URL(location.href); u.searchParams.delete('ver'); location.replace(u.toString());
}
const SP = hasStorage ? Storage.prototype : (null as unknown as Storage);
const rawGet = hasStorage ? SP.getItem : null;
const rawSet = hasStorage ? SP.setItem : null;
const rawRemove = hasStorage ? SP.removeItem : null;
const rawKey = hasStorage ? SP.key : null;

const get = (k: string) => (rawGet ? rawGet.call(localStorage, k) : null);
const set = (k: string, v: string) => rawSet?.call(localStorage, k, v);
const remove = (k: string) => rawRemove?.call(localStorage, k);
function allKeys(): string[] {
  const out: string[] = [];
  if (!rawKey) return out;
  const n = localStorage.length;
  for (let i = 0; i < n; i++) {
    const k = rawKey.call(localStorage, i);
    if (k !== null) out.push(k);
  }
  return out;
}

interface SimState { days: number; since: string; /** último arranque em simulação */ last?: string }
/** uma simulação esquecida (12 h sem abrir a app) termina sozinha: a próxima pessoa nunca vê o perfil de teste */
const SIM_IDLE_MS = 12 * 3600e3;

function readSim(): SimState | null {
  try {
    const v = get(SIM_KEY);
    if (!v) return null;
    const s = JSON.parse(v) as SimState;
    return Number.isFinite(s.days) ? { days: Math.max(0, Math.min(3650, Math.round(s.days))), since: s.since } : null;
  } catch {
    return null;
  }
}

/** Copia os dados reais para a caixa de simulação (apaga o que lá estava). */
function snapshot() {
  const keys = allKeys();
  for (const k of keys) if (k.startsWith(PREFIX)) remove(k);
  for (const k of keys) {
    if (k.startsWith(PREFIX) || k === SIM_KEY || k === OLD_TEST_KEY || NOT_COPIED.includes(k)) continue;
    const v = get(k);
    if (v !== null) set(PREFIX + k, v);
  }
}

function clearBox() {
  for (const k of allKeys()) if (k.startsWith(PREFIX)) remove(k);
}

function reload(dropParam = false) {
  if (typeof location === 'undefined') return;
  if (dropParam) {
    const u = new URL(location.href);
    u.searchParams.delete('simularDias');
    location.replace(u.toString());
  } else location.reload();
}

/* ---------- ações (painel de teste) ---------- */

/** Entra no modo simulação com a data interna `days` dias à frente (copia os dados reais). */
export function simEnter(days = 0) {
  try {
    if (!readSim()) snapshot();
    set(SIM_KEY, JSON.stringify({ days: Math.max(0, Math.round(days)), since: new Date().toISOString() }));
  } catch {
    /* armazenamento indisponível */
  }
  reload(true);
}

/** Avança (ou recua) a data interna. */
export function simAdvance(n: number) {
  const s = readSim();
  if (!s) return simEnter(Math.max(0, n));
  set(SIM_KEY, JSON.stringify({ ...s, days: Math.max(0, s.days + n) }));
  reload();
}

/** Apaga os dados de simulação: recomeça a partir dos dados reais, no dia real. */
export function simReset() {
  snapshot();
  set(SIM_KEY, JSON.stringify({ days: 0, since: new Date().toISOString() }));
  reload();
}

/** Sai do modo simulação: apaga a caixa e volta aos dados reais, no dia real. */
export function simExit() {
  clearBox();
  remove(SIM_KEY);
  reload(true);
}

/* ---------- arranque ---------- */

let active: SimState | null = null;

function boot() {
  if (!hasStorage) return;
  try {
    // o antigo modo de teste mudava os dados reais: é desligado
    if (get(OLD_TEST_KEY) !== null) remove(OLD_TEST_KEY);
    const p = new URLSearchParams(location.search).get('simularDias');
    if (p !== null) {
      const n = Math.max(0, Math.min(3650, Math.round(Number(p) || 0)));
      if (!readSim()) snapshot();
      const cur = readSim();
      set(SIM_KEY, JSON.stringify({ days: n, since: cur?.since ?? new Date().toISOString() }));
      const u = new URL(location.href);
      u.searchParams.delete('simularDias');
      history.replaceState(history.state, '', u.toString());
    }
  } catch {
    /* sem armazenamento: sem simulação */
  }
  const cur = readSim();
  if (!cur) return;
  try {
    const last = Date.parse(cur.last ?? cur.since);
    if (Number.isFinite(last) && Date.now() - last > SIM_IDLE_MS) {
      clearBox();
      remove(SIM_KEY);
      return;
    }
    set(SIM_KEY, JSON.stringify({ ...cur, last: new Date().toISOString() }));
  } catch {
    /* sem armazenamento */
  }
  active = cur;

  // 1. data interna
  if (active.days) {
    const Real = Date;
    const shift = active.days * 86400000;
    class ShiftedDate extends Real {
      constructor(...a: unknown[]) {
        if (a.length === 0) super(Real.now() + shift);
        else super(...(a as [string]));
      }
      static now() {
        return Real.now() + shift;
      }
    }
    (globalThis as unknown as { Date: DateConstructor }).Date = ShiftedDate as unknown as DateConstructor;
  }

  // 2. armazenamento separado: tudo o que a app lê e escreve vai para a caixa `sim:`
  SP.getItem = function (this: Storage, k: string) {
    return this === localStorage && k !== SIM_KEY ? rawGet!.call(this, PREFIX + k) : rawGet!.call(this, k);
  };
  SP.setItem = function (this: Storage, k: string, v: string) {
    return this === localStorage && k !== SIM_KEY ? rawSet!.call(this, PREFIX + k, v) : rawSet!.call(this, k, v);
  };
  SP.removeItem = function (this: Storage, k: string) {
    return this === localStorage && k !== SIM_KEY ? rawRemove!.call(this, PREFIX + k) : rawRemove!.call(this, k);
  };

  // 3. nenhum pedido sai para outros servidores
  if (typeof fetch === 'function') {
    const realFetch = fetch.bind(globalThis);
    globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
      let url: URL | null = null;
      try {
        url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, location.href);
      } catch {
        /* endereço inválido: o pedido real falha sozinho */
      }
      if (url && url.origin !== location.origin) {
        return Promise.resolve(new Response(JSON.stringify({ error: SIM_OFFLINE_MSG }), { status: 503, headers: { 'Content-Type': 'application/json' } }));
      }
      return realFetch(input, init);
    }) as typeof fetch;
  }
  if (typeof navigator !== 'undefined' && 'sendBeacon' in navigator) {
    (navigator as Navigator & { sendBeacon: Navigator['sendBeacon'] }).sendBeacon = () => true;
  }
}

boot();

/** O modo simulação está ligado? */
export const isSim = () => active !== null;
/** Dias que a data interna está à frente do dia real (0 fora da simulação). */
export const simDays = () => active?.days ?? 0;
/** Compatibilidade: o mesmo que simDays(). */
export const testDays = simDays;

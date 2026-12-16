/**
 * NEFESH Premium no servidor: a app bloqueia as funções Premium, e o servidor confirma.
 *
 * Só atua com a variável PREMIUM_ENFORCED = "true" (a ligar no lançamento; até lá a versão da família
 * continua aberta). Conta como Premium:
 * - uma conta NEFESH com Premium (assinatura confirmada ou cortesia dada pela equipa), pelo token;
 * - sem conta, a transação assinada pela Apple que o iPhone envia (verificada e guardada 1 hora).
 *
 * Funções: foto do prato, voz e leitura do plano exigem Premium; o assistente por escrito tem
 * FREE_COACH_DAILY mensagens grátis por dia.
 */
import { AI_LIMITS } from '../../src/domain/aiLimits';
import { sessionUser } from './account';
import { BUNDLE_ID, PRODUCTS, isTrialTx, premiumOf, verifyTransaction } from './appstore';
import type { DB } from './social';

export const FREE_COACH_DAILY = AI_LIMITS.coach.free;
/** Fotos do prato por semana no plano grátis (amostra da função que mais encanta). */
export const FREE_PHOTO_WEEKLY = AI_LIMITS.foto.freeWeek;
/** Teto mensal de uso justo no Premium. */
export const PREMIUM_COACH_MONTH = AI_LIMITS.coach.premiumMonth;
export const PREMIUM_PHOTO_MONTH = AI_LIMITS.foto.premiumMonth;
export const FAIR_USE_MESSAGE = `Chegou ao uso justo do mês no Premium (${AI_LIMITS.coach.premiumMonth} mensagens e ${AI_LIMITS.foto.premiumMonth} fotos). Volta a abrir no dia 1. Pode continuar a registar pela lista, sem IA.`;

/**
 * Boas-vindas: nos primeiros dias desde o primeiro pedido à IA deste aparelho, o grátis tem os limites
 * dos 7 dias grátis. Guarda só a data do primeiro pedido (apaga-se ao fim de 30 dias).
 */
export async function inWelcome(kv: KV, device: string, now = Date.now()) {
  if (!device || device === 'sem-id') return false;
  const key = `ia1:${device}`;
  const first = Number(await kv.get(key)) || 0;
  if (!first) {
    await kv.put(key, String(now), { expirationTtl: 30 * 86400 });
    return true;
  }
  return now - first < AI_LIMITS.welcomeDays * 86400000;
}
/** Aparelhos diferentes por dia que podem usar o mesmo Premium (a pessoa, o telemóvel e o tablet, por exemplo). */
export const MAX_DEVICES = 3;
/** Durante os 7 dias grátis a IA tem limites mais baixos (custo controlado; quem paga tem os limites normais). */
export const TRIAL_COACH_DAILY = AI_LIMITS.coach.trial;
export const TRIAL_PHOTO_DAILY = AI_LIMITS.foto.trial;
export const PREMIUM_MESSAGE = 'Esta função faz parte do NEFESH Premium. Veja os planos no Perfil → NEFESH Premium.';

interface KV {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, opts?: { expirationTtl?: number }): Promise<void>;
}

export const enforced = (env: { PREMIUM_ENFORCED?: string }) => env.PREMIUM_ENFORCED?.trim() === 'true';

const sha = async (s: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');

/**
 * Contra a partilha: o mesmo Premium (conta ou assinatura) só funciona em até MAX_DEVICES aparelhos por dia.
 * Um aparelho novo além disso fica sem Premium nesse dia (os que já estavam continuam).
 */
async function deviceAllowed(kv: KV, who: string, device: string, now: number) {
  if (!device) return true;
  const key = `pdev:${who}:${new Date(now).toISOString().slice(0, 10)}`;
  const list = JSON.parse((await kv.get(key)) ?? '[]') as string[];
  if (list.includes(device)) return true;
  if (list.length >= MAX_DEVICES) return false;
  await kv.put(key, JSON.stringify([...list, device]), { expirationTtl: 2 * 86400 });
  return true;
}

/** A pessoa que faz o pedido tem Premium? (token da conta ou transação da Apple) */
export async function hasPremium(db: DB | undefined, kv: KV, body: { token?: unknown; premium?: unknown; device?: unknown }, now = Date.now(), rootSha256?: string): Promise<boolean> {
  const device = typeof body.device === 'string' ? body.device.slice(0, 64) : '';
  if (db && body.token) {
    const uid = await sessionUser(kv as never, body.token);
    if (uid && (await premiumOf(db, uid, now))) return deviceAllowed(kv, `u:${uid}`, device, now);
  }
  const jws = typeof body.premium === 'string' ? body.premium.slice(0, 20000) : '';
  if (!jws) return false;
  const key = `pj:${await sha(jws)}`;
  const cached = await kv.get(key);
  let until = 0;
  let otid = '';
  if (cached) [until, otid] = [Number(cached.split('|')[0]), cached.split('|')[1] ?? ''];
  else {
    const v = await verifyTransaction(jws, rootSha256);
    const ok = v.ok && v.tx.bundleId === BUNDLE_ID && v.tx.productId in PRODUCTS && !v.tx.revocationDate && (v.tx.expiresDate ?? 0) > now;
    until = ok && v.ok ? v.tx.expiresDate! : 0;
    otid = v.ok ? String(v.tx.originalTransactionId) : '';
    await kv.put(key, `${until}|${otid}`, { expirationTtl: 3600 });
    if (ok && v.ok && isTrialTx(v.tx)) await kv.put(`ptrial:${key}`, '1', { expirationTtl: 3600 });
  }
  return until > now && deviceAllowed(kv, `t:${otid}`, device, now);
}

/** Cortesia dada pela equipa (família, parceiros, revisão da Apple): Premium na conta até uma data. */
export async function grantCourtesy(db: DB, uid: string, until: string, now = new Date()) {
  await db
    .prepare("INSERT INTO premium (uid, product, otid, expires, env, updated) VALUES (?, 'cortesia', ?, ?, 'cortesia', ?) ON CONFLICT(uid) DO UPDATE SET product = 'cortesia', otid = excluded.otid, expires = excluded.expires, env = 'cortesia', updated = excluded.updated")
    .bind(uid, `cortesia-${uid}`, `${until}T23:59:59.000Z`, now.toISOString())
    .run();
}

/** O Premium de quem pede está no teste grátis? (conta: marca guardada ao sincronizar; sem conta: a transação enviada) */
export async function inTrial(kv: KV, body: { token?: unknown; premium?: unknown }): Promise<boolean> {
  if (body.token) {
    const uid = await sessionUser(kv as never, body.token);
    if (uid && (await kv.get(`ptrial:u:${uid}`)) === '1') return true;
  }
  const jws = typeof body.premium === 'string' ? body.premium.slice(0, 20000) : '';
  return !!jws && (await kv.get(`ptrial:pj:${await sha(jws)}`)) === '1';
}

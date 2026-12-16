/**
 * NEFESH Foto: estima os alimentos e as calorias de uma fotografia de refeição.
 *
 * A app envia { image (base64 JPEG), device, hint? }. O Worker guarda a chave da
 * Anthropic (nunca vai para a app) e aplica limites diários de fotos.
 *
 * Variáveis (wrangler.toml e segredos):
 *   ANTHROPIC_API_KEY  segredo - chave da Anthropic
 *   LIMITS             KV - contadores diários
 *   DAILY_LIMIT        fotos por telemóvel por dia (15)
 *   IP_LIMIT           fotos por rede por dia (45)
 *   GLOBAL_LIMIT       fotos no total por dia (200)
 *   ALLOWED_ORIGIN     opcional - origem da app (ex.: https://josehenriquemonteiro0-bot.github.io)
 *   MODEL              opcional - modelo (por omissão claude-opus-5-5; claude-haiku-5-5 é mais barato)
 *   STATS_KEY          segredo opcional - chave da página de estatísticas (/stats?key=...)
 */
import { coachModel, lastUserText, photoModel } from './modelRoute';
import { analyzeMealPhoto } from './meal';
import { AI_LIMITS } from '../../src/domain/aiLimits';
import Anthropic from '@anthropic-ai/sdk';
import { LIMIT_MESSAGES, check, cleanDeviceId, count, dayKey, type Limits } from './limits';
import { handlePlan, type PlanBody } from './plan';
import { handleTip } from './tips';
import { handleCoach } from './coach';
import { handleVoice, type AiBinding } from './voice';
import { handleReport } from './report';
import { handleDocRead } from './docread';
import * as prize from './prize';
import { savePing, statsPage, summarize } from './stats';
import * as social from './social';
import * as push from './push';
import * as verify from './verify';
import { checkSpirulinaPhoto } from './spirulinaPhoto';
import { acceptShot, readHealthShot } from './healthShot';
import * as admin from './admin';
import * as proAI from './proAI';
import * as exv from './exvideos';
import * as together from './together';
import * as photos from './photos';
import * as notify from './notify';
import * as pro from './pro';
import { isWellPro } from './proWell';
import { deleteAccount, getData, sessionUser, setConsents, userIdForEmail, healthKey, healthPull, healthPush, login, logout, recover, register, saveData, type Result } from './account';
import { originAllowed } from './origin';
import { accessOf, logAccess, purgeAccess, tokenOf } from './accesslog';
import * as appstore from './appstore';
import * as crashes from './crashes';
import { aiClient, purgeUsage, usageSummary } from './aiusage';
import { FAIR_USE_MESSAGE, FREE_PHOTO_WEEKLY, PREMIUM_COACH_MONTH, PREMIUM_MESSAGE, PREMIUM_PHOTO_MONTH, enforced, grantCourtesy, hasPremium, inTrial, inWelcome } from './premiumGate';
import { coachQuota, fotoQuota, tierOf } from './allowance';
export { originAllowed };

/** Tentativas falhadas de entrar e contas novas, por dia. */
const LOGIN_LIMITS = { device: 20, ip: 40, global: 5000 };
/** relatórios de falhas: por aparelho, por rede e no total, por dia */
const CRASH_LIMITS = { device: 30, ip: 100, global: 5000 };
const SIGNUP_LIMITS = { device: 5, ip: 10, global: 500 };

export interface Env {
  /** câmbio de referência para a página do custo da IA (opcional; 5,5 por omissão) */
  USD_BRL?: string;
  ANTHROPIC_API_KEY: string;
  LIMITS: KVNamespace;
  DAILY_LIMIT?: string;
  IP_LIMIT?: string;
  GLOBAL_LIMIT?: string;
  ALLOWED_ORIGIN?: string;
  MODEL?: string;
  /** modelo leve: registos simples e conversa do plano grátis (modelRoute.ts) */
  MODEL_LIGHT?: string;
  /** modelo das fotos do prato no Premium (grátis usa o leve) */
  MODEL_PHOTO?: string;
  /** modelo da conversa do assistente (Premium e assuntos sensíveis) */
  MODEL_CHAT?: string;
  /** "true" no lançamento: o servidor confirma o NEFESH Premium (premiumGate.ts) */
  PREMIUM_ENFORCED?: string;
  /** segredo opcional que protege a página /stats */
  STATS_KEY?: string;
  /** envio de e-mail da Cloudflare (Email Routing), para o resumo diário das falhas */
  MAILER?: { send(m: unknown): Promise<void> };
  /** remetente e destino do resumo das falhas (por omissão avisos@ e contato@nefeshglobal.com) */
  CRASH_FROM?: string;
  CRASH_TO?: string;
  /** "true" na fase de teste (tudo aberto); "false" no lançamento */
  TEST_MODE?: string;
  /** "true" só no servidor de teste: profissionais aprovados sem passar pela página da equipa */
  PRO_AUTO_APPROVE?: string;
  /** endereço da app (para os links das mensagens) */
  APP_URL?: string;
  /** base de dados da comunidade (D1); opcional até estar criada */
  DB?: social.DB;
  /** Workers AI (voz → texto) */
  AI?: AiBinding;
}

/**
 * Segunda-feira a partir das 9h (Lisboa): fecha o ranking da semana anterior, gera os cupões
 * NEFESH15 e avisa os vencedores (notificação). Corre no agendamento de 15 em 15 minutos.
 */
export async function closePrizeWeek(db: social.DB, store: KVNamespace, now = new Date()) {
  const today = social.lisbonDay(now);
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Lisbon', hour: '2-digit', hourCycle: 'h23' }).format(now));
  if (social.weekOf(today) !== today || hour < 9) return null;
  const prev = social.weekOf(new Date(Date.parse(`${today}T12:00:00Z`) - 7 * 86400000).toISOString().slice(0, 10));
  const winners = await prize.closeWeek(db, prev, now);
  for (const w of winners ?? []) {
    await push
      .notifyUser(db, store as never, w.uid, { title: `🏆 Ficou em ${w.rank}.º lugar no ranking da semana!`, body: 'Toque para ver o seu resultado. Parabéns pela consistência!', tag: 'nefesh-ranking', url: `?resultado=${prev}` }, fetch, now)
      .catch(() => 0);
  }
  return winners;
}

const num = (v: string | undefined, def: number) => (v !== undefined && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : def);
const limitsOf = (env: Env): Limits => ({
  device: num(env.DAILY_LIMIT, 15),
  ip: num(env.IP_LIMIT, 45),
  global: num(env.GLOBAL_LIMIT, 200),
});

/** Tamanho máximo da imagem em base64 (~1,5 MB): a app já envia fotos reduzidas a 1024 px. */
const MAX_IMAGE_CHARS = 2_000_000;



/** ALLOWED_ORIGIN aceita uma lista separada por vírgulas e * como curinga (ex.: https://*nefesh-life-v2*.pages.dev). */
function cors(env: Env, origin: string | null): Record<string, string> {
  const ok = originAllowed(env.ALLOWED_ORIGIN, origin);
  const first = (env.ALLOWED_ORIGIN ?? '').split(',')[0]?.trim();
  return {
    'Access-Control-Allow-Origin': ok ? origin ?? '*' : first || '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function json(body: unknown, status: number, headers: Record<string, string>) {
  return new Response(JSON.stringify(body), { status, headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8' } });
}

function apiError(err: unknown, h: Record<string, string>) {
  if (err instanceof Anthropic.AuthenticationError) return json({ error: 'chave da Anthropic inválida no servidor' }, 500, h);
  if (err instanceof Anthropic.RateLimitError) return json({ error: 'Muitos pedidos. Tente daqui a um minuto.' }, 429, h);
  // sem créditos na conta da IA: não é culpa da foto
  if (err instanceof Anthropic.APIError && /credit balance/i.test(String(err.message))) return json({ error: 'A análise por IA está em pausa por momentos. Tente mais tarde ou registe à mão.', detail: 'sem créditos na conta da Anthropic' }, 503, h);
  // o detalhe da API ajuda a perceber o problema (não tem dados da pessoa nem chaves)
  if (err instanceof Anthropic.BadRequestError) return json({ error: 'O ficheiro não pôde ser lido.', detail: String(err.message).slice(0, 300) }, 400, h);
  if (err instanceof Anthropic.APIError) return json({ error: `serviço indisponível (${err.status})` }, 502, h);
  if (err instanceof SyntaxError) return json({ error: 'resposta inválida' }, 502, h);
  return json({ error: 'erro inesperado' }, 500, h);
}

export default {
  /** a cada 15 minutos: lembretes da toma e aviso de fim da liga */
  async scheduled(_event: ScheduledEvent, env: Env, ctx: ExecutionContext) {
    if (!env.DB) return;
    ctx.waitUntil(push.runSchedule(env.DB, env.LIMITS));
    ctx.waitUntil(closePrizeWeek(env.DB, env.LIMITS));
    // Marco Civil: os registos de acesso guardam-se 6 meses e depois apagam-se
    ctx.waitUntil(purgeAccess(env.DB).catch(() => undefined));
    // falhas da app: limpeza aos 90 dias e resumo diário por e-mail (às 8h de Lisboa)
    ctx.waitUntil(crashes.purgeCrashes(env.DB).catch(() => undefined));
    // custo da IA: só números agregados, apagados ao fim de 400 dias
    ctx.waitUntil(purgeUsage(env.DB).catch(() => undefined));
    ctx.waitUntil(crashes.emailDigest(env.DB, env.MAILER, env.CRASH_FROM?.trim() || 'avisos@nefeshglobal.com', env.CRASH_TO?.trim() || 'contato@nefeshglobal.com', 'a página da equipa → Falhas da app').catch(() => undefined));
  },

  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const peek = req.method === 'POST' && env.DB ? req.clone() : null;
    const res = await handle(req, env, ctx);
    if (peek && env.DB) ctx.waitUntil(recordAccess(env, peek, res.clone()));
    return res;
  },
};

/** Registo de acesso (Marco Civil, art. 15) de quem tem sessão: IP e hora, nunca o conteúdo. */
async function recordAccess(env: Env, req: Request, res: Response) {
  try {
    const token = await tokenOf(req, res);
    const uid = token ? await sessionUser(env.LIMITS as never, token) : null;
    await logAccess(env.DB!, uid, req.headers.get('CF-Connecting-IP'));
  } catch {
    // o registo nunca pode fazer falhar o pedido
  }
}

async function handle(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  {
    const h = cors(env, req.headers.get('Origin'));
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
    const url = new URL(req.url);
    // página da equipa: códigos únicos de frasco (só com o segredo STATS_KEY configurado)
    if (url.pathname === '/admin/marketing' && req.method === 'POST') {
      const key = env.STATS_KEY?.trim();
      const f = await req.formData();
      const html = (body: string, status = 200) => new Response(body, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
      if (!key || String(f.get('key') ?? '').trim() !== key) return html(admin.adminLogin(true), 403);
      const rows: { email: string; at: string }[] = [];
      let cursor: string | undefined;
      for (let i = 0; i < 20; i++) {
        const r = await env.LIMITS.list({ prefix: 'cs:', cursor, limit: 1000 });
        for (const k of r.keys) {
          const c = JSON.parse((await env.LIMITS.get(k.name)) ?? 'null') as { email?: string; marketing?: { on: boolean; at: string } } | null;
          if (c?.marketing?.on && c.email) rows.push({ email: c.email, at: c.marketing.at });
        }
        if (r.list_complete) break;
        cursor = r.cursor;
      }
      return html(admin.marketingPage(key, rows.sort((a, b) => b.at.localeCompare(a.at))));
    }
    if (url.pathname === '/admin/falhas' && req.method === 'POST') {
      const key = env.STATS_KEY?.trim();
      const html = (body: string, status = 200) => new Response(body, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
      if (!key || !env.DB) return html(admin.adminLogin(true), 403);
      const f = await req.formData();
      if (String(f.get('key') ?? '').trim() !== key) return html(admin.adminLogin(true), 403);
      return html(admin.crashesPage(key, await crashes.listCrashes(env.DB), !!env.MAILER));
    }
    if (url.pathname === '/admin/ia' && req.method === 'POST') {
      const key = env.STATS_KEY?.trim();
      const html = (body: string, status = 200) => new Response(body, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
      if (!key || !env.DB) return html(admin.adminLogin(true), 403);
      const f = await req.formData();
      if (String(f.get('key') ?? '').trim() !== key) return html(admin.adminLogin(true), 403);
      const days = [7, 30, 90].includes(Number(f.get('dias'))) ? Number(f.get('dias')) : 30;
      const fx = Number(env.USD_BRL) > 0 ? Number(env.USD_BRL) : 5.5;
      return html(admin.aiCostPage(key, await usageSummary(env.DB, days), days, fx));
    }
    if (url.pathname === '/admin/cortesia' && req.method === 'POST') {
      const key = env.STATS_KEY?.trim();
      const html = (body: string, status = 200) => new Response(body, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
      if (!key || !env.DB) return html(admin.adminLogin(true), 403);
      const f = await req.formData();
      if (String(f.get('key') ?? '').trim() !== key) return html(admin.adminLogin(true), 403);
      const email = String(f.get('email') ?? '').trim();
      const until = String(f.get('until') ?? '');
      if (!email || !/^\d{4}-\d{2}-\d{2}$/.test(until)) return html(admin.courtesyPage(key));
      const uid = await userIdForEmail(env.LIMITS as never, email);
      if (!uid) return html(admin.courtesyPage(key, 'Não há conta com esse e-mail.'));
      await grantCourtesy(env.DB, uid, until);
      return html(admin.courtesyPage(key, `Feito: ${email} com Premium até ${until.split('-').reverse().join('/')}.`));
    }
    if (url.pathname === '/admin/acessos' && req.method === 'POST') {
      const key = env.STATS_KEY?.trim();
      const html = (body: string, status = 200) => new Response(body, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
      if (!key || !env.DB) return html(admin.adminLogin(true), 403);
      const f = await req.formData();
      if (String(f.get('key') ?? '').trim() !== key) return html(admin.adminLogin(true), 403);
      const email = String(f.get('email') ?? '').trim();
      const from = String(f.get('from') ?? '');
      const to = String(f.get('to') ?? '');
      if (!email || !/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) return html(admin.accessPage(key));
      const uid = await userIdForEmail(env.LIMITS as never, email);
      return html(admin.accessPage(key, { email, from, to, rows: uid ? await accessOf(env.DB, uid, `${from}T00`, `${to}T23`) : null }));
    }
    if ((url.pathname === '/admin/videos' || url.pathname === '/admin/video') && req.method === 'POST') {
      const key = env.STATS_KEY?.trim();
      const html = (body: string, status = 200) => new Response(body, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
      if (!key || !env.DB) return html(admin.adminLogin(true), 403);
      const f = await req.formData();
      if (String(f.get('key') ?? '').trim() !== key) return html(admin.adminLogin(true), 403);
      const saved = url.pathname === '/admin/video' ? await exv.saveVideos(env.DB, f) : undefined;
      return html(admin.videosPage(key, exv.allExercises(), await exv.videoMap(env.DB), exv.exKey, saved));
    }
    if ((url.pathname === '/admin/profissionais' || url.pathname === '/admin/profissional') && req.method === 'POST') {
      const key = env.STATS_KEY?.trim();
      const html = (body: string, status = 200) => new Response(body, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
      if (!key || !env.DB) return html('Página indisponível.', 403);
      const f = await req.formData();
      if (String(f.get('key') ?? '').trim() !== key) return html(admin.adminLogin(true), 403);
      if (url.pathname === '/admin/profissional') {
        if (f.get('area')) await pro.setAreaStatus(env.DB, String(f.get('uid') ?? ''), String(f.get('area')), String(f.get('status') ?? ''));
        else await pro.setProStatus(env.DB, String(f.get('uid') ?? ''), String(f.get('status') ?? ''));
      }
      return html(admin.prosPage(key, await pro.proList(env.DB), await pro.areaRequests(env.DB)));
    }
    if (prize.PRIZE.coupons && (url.pathname === '/admin/premios' || url.pathname === '/admin/premio') && req.method === 'POST') {
      const key = env.STATS_KEY?.trim();
      const html = (body: string, status = 200) => new Response(body, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
      if (!key || !env.DB) return html('Página indisponível.', 403);
      const f = await req.formData();
      if (String(f.get('key') ?? '').trim() !== key) return html(admin.adminLogin(true), 403);
      if (url.pathname === '/admin/premio') {
        const st = String(f.get('status') ?? '');
        if (st === 'enviado' || st === 'usado' || st === 'atribuido') await prize.setCouponStatus(env.DB, String(f.get('code') ?? ''), st);
      }
      return html(admin.prizesPage(key, await prize.couponList(env.DB), (r) => prize.prizeEmail(r.nick ?? '', r.rank, r.code, r.expires)));
    }
    if (url.pathname === '/admin' || url.pathname === '/admin/gerar') {
      const key = env.STATS_KEY?.trim();
      const html = (body: string, status = 200) => new Response(body, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
      if (!key || !env.DB) return html('Página indisponível: falta configurar o segredo STATS_KEY.', 403);
      const same = (v: unknown) => typeof v === 'string' && v.trim() === key;
      if (req.method === 'POST') {
        const f = await req.formData();
        if (!same(f.get('key'))) return html(admin.adminLogin(true), 403);
        // entrada com a palavra-passe: mostra o formulário
        if (url.pathname === '/admin') return html(admin.adminForm(key));
        const r = await admin.generateCodes(env.DB, String(f.get('produto') ?? 'caps'), Number(f.get('quantidade')) || 1);
        return html(admin.adminResult(key, r.product, r.codes, String(f.get('nome') ?? '').slice(0, 60), String(f.get('telefone') ?? ''), String(f.get('email') ?? '').slice(0, 120), env.APP_URL?.trim() || undefined));
      }
      if (!same(url.searchParams.get('key'))) return html(admin.adminLogin(url.searchParams.has('key')));
      return html(admin.adminForm(key));
    }
    if (url.pathname === '/stats' && (req.method === 'GET' || req.method === 'POST')) {
      const key = env.STATS_KEY?.trim();
      const given = req.method === 'POST' ? String((await req.formData()).get('key') ?? '') : url.searchParams.get('key') ?? '';
      if (key && given.trim() !== key) {
        return new Response(admin.adminLogin(!!given).replace('action="/admin"', 'action="/stats"').replace('Códigos de frasco para enviar aos clientes.', 'Estatísticas da NEFESH Life.'), {
          status: given ? 403 : 200,
          headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
        });
      }
      const community = env.DB ? await social.communityStats(env.DB).catch(() => null) : null;
      const html = statsPage(await summarize(env.LIMITS as never), community);
      return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
    }
    // fotos dos momentos (públicas para a comunidade durante 24 horas)
    if (req.method === 'GET' && url.pathname.startsWith('/foto/') && env.DB) {
      const bytes = await photos.photoBytes(env.DB, url.pathname.slice(6));
      if (!bytes) return new Response('Esta foto já não está disponível.', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
      return new Response(bytes, { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=3600', 'X-Robots-Tag': 'noindex' } });
    }

    if (req.method === 'GET') return json({ ok: true, service: 'nefesh-foto' }, 200, h);
    if (req.method !== 'POST') return json({ error: 'method' }, 405, h);

    // atalho do iPhone: envia passos, sono e minutos de exercício do app Saúde
    if (url.pathname === '/saude' && req.method === 'POST') {
      let b: Record<string, unknown>;
      try {
        b = await req.json();
      } catch {
        return json({ error: 'pedido inválido' }, 400, h);
      }
      const ipc = req.headers.get('CF-Connecting-IP') ?? 'sem-ip';
      const k = String(b.chave ?? '').slice(0, 24).replace(/[^0-9a-f]/gi, '') || 'sem-chave';
      const lim = { device: 48, ip: 200, global: 20000 };
      const ok = await check(env.LIMITS, lim, `hk-${k}`, ipc, new Date(), 'h');
      if (!ok.ok) return json({ error: 'Muitos envios hoje. Tente amanhã.' }, 429, h);
      const r = await healthPush(env.LIMITS as never, b, dayKey());
      if (r.status === 200) await count(env.LIMITS, lim, `hk-${k}`, ipc, new Date(), 'h');
      return json(r.body, r.status, h);
    }

    if (url.pathname.startsWith('/push/')) {
      if (!env.DB) return json({ error: 'indisponível' }, 503, h);
      let b: Record<string, unknown>;
      try {
        b = await req.json();
      } catch {
        return json({ error: 'pedido inválido' }, 400, h);
      }
      const action = url.pathname.slice('/push/'.length);
      let r: { status: number; body: Record<string, unknown> };
      if (action === 'chave') r = { status: 200, body: { key: (await push.vapid(env.LIMITS)).pub } };
      else if (action === 'inscrever') r = await push.subscribe(env.DB, b, b.token ? await sessionUser(env.LIMITS as never, b.token) : null);
      else if (action === 'feito') r = await push.markDone(env.DB, b);
      else if (action === 'sair') r = await push.unsubscribe(env.DB, b);
      else if (action === 'mensagem') r = await push.pendingMessage(env.DB, b);
      else if (action === 'reposicao') r = await push.setStockEnd(env.DB, b);
      else if (action === 'medicacao') r = await push.setMedTimes(env.DB, b);
      else if (action === 'lembretes') r = await push.setReminders(env.DB, b);
      else r = { status: 404, body: { error: 'rota desconhecida' } };
      return json(r.body, r.status, h);
    }

    // biblioteca de vídeos de demonstração (pública: só nomes de exercícios e links)
    if (url.pathname === '/videos') {
      if (!env.DB) return json({ videos: {} }, 200, h);
      return json({ videos: await exv.videoMap(env.DB) }, 200, h);
    }

    // NEFESH Life Pro: o profissional monta o treino; o aluno liga-se com um código
    if (url.pathname.startsWith('/pro/')) {
      if (!env.DB) return json({ error: 'Indisponível de momento. Tente mais tarde.' }, 503, h);
      let b: Record<string, unknown>;
      try {
        b = await req.json();
      } catch {
        return json({ error: 'pedido inválido' }, 400, h);
      }
      const db = env.DB;
      const action = url.pathname.slice('/pro/'.length);
      const uid = b.token ? await sessionUser(env.LIMITS as never, b.token) : null;
      // lado do aluno: com conta ou só com este telemóvel
      const student: Record<string, () => Promise<{ status: number; body: Record<string, unknown> }>> = {
        'aluno/ligar': () => pro.linkStudent(db, key!, b),
        'aluno/plano': () => pro.studentPlan(db, key!, b),
        'aluno/sair': () => pro.unlinkStudent(db, key!, b),
        'aluno/treino': () => pro.logWorkout(db, env.LIMITS as never, key!, b),
        'aluno/conversa': () => pro.studentMessages(db, key!, b),
        'aluno/escrever': () => pro.studentWrite(db, env.LIMITS as never, key!, b),
        'aluno/partilha': () => pro.studentShare(db, key!, b),
        'aluno/dia': () => pro.logNutriDay(db, key!, b),
        'aluno/habitos': () => pro.logWellnessDay(db, key!, b),
        'aluno/sintomas': () => pro.logSymptomCheck(db, key!, b),
        'aluno/pre-anamnese': () => pro.sendIntake(db, key!, b),
        'aluno/checkin': () => pro.studentCheckin(db, env.LIMITS as never, key!, b),
        'aluno/equipa': () => pro.studentTeam(db, key!, b),
      };
      const key = pro.studentKey(uid, b.device);
      // diretório público de profissionais verificados (sem conta)
      if (action === 'diretorio/lista') {
        const r = await pro.directory(db);
        return json(r.body, r.status, h);
      }
      // relatório de acompanhamento do próprio utilizador (Corpo): a IA lê as medidas; o documento não é guardado
      if (action === 'corpo/relatorio') {
        if (!key) return json({ error: 'pedido inválido' }, 400, h);
        try {
          const client = aiClient(() => new Anthropic({ apiKey: env.ANTHROPIC_API_KEY }), env.DB, 'corpo-relatorio', key, ctx);
          const model = env.MODEL?.trim() || 'claude-opus-5-5';
          const r = await proAI.readHealthReport(client, model, env.LIMITS, key, req.headers.get('CF-Connecting-IP') ?? 'sem-ip', b);
          return json(r.body, r.status, h);
        } catch (err) {
          return apiError(err, h);
        }
      }
      if (student[action]) {
        if (!key) return json({ error: 'pedido inválido' }, 400, h);
        const r = await student[action]();
        return json(r.body, r.status, h);
      }
      // lado do profissional: precisa de conta
      if (!uid) return json({ error: 'Entre na sua conta para usar o NEFESH Life Pro.' }, 401, h);
      // profissional já verificado pela equipa: entra aprovado
      if (action === 'estado' || action === 'registar') {
        const pre = await pro.preapproved(env.LIMITS as never, uid);
        if (pre) await pro.ensurePreapproved(db, uid, pre);
      }
      const routes: Record<string, () => Promise<{ status: number; body: Record<string, unknown> }>> = {
        registar: () => pro.registerPro(db, uid, b, new Date(), env.PRO_AUTO_APPROVE === 'true'),
        estado: () => pro.proState(db, uid, new Date(), env.PRO_AUTO_APPROVE === 'true'),
        'aluno/novo': () => pro.newStudent(db, uid, b),
        'aluno/guardar': () => pro.savePlan(db, uid, b),
        'aluno/registos': () => pro.studentLogs(db, uid, b),
        'aluno/apagar': () => pro.removeStudent(db, uid, b),
        'aluno/perfil': () => pro.saveProfile(db, uid, b),
        'aluno/rascunho': () => pro.saveDraft(db, uid, b),
        'aluno/avaliacoes': () => pro.listAssessments(db, uid, b),
        'aluno/avaliacao': () => pro.saveAssessment(db, uid, b),
        'aluno/avaliacao/apagar': () => pro.deleteAssessment(db, uid, b),
        'aluno/foto': () => pro.savePhoto(db, uid, b),
        'aluno/foto/ver': () => pro.getPhoto(db, uid, b),
        'aluno/foto/apagar': () => pro.deletePhoto(db, uid, b),
        'aluno/mensagens': () => pro.proMessages(db, uid, b),
        'aluno/mensagem': () => pro.proWrite(db, env.LIMITS as never, uid, b),
        'aluno/relatorio': () => pro.shareReport(db, uid, b),
        'aluno/checkins': () => pro.listCheckins(db, uid, b),
        'aluno/checkin/pedir': () => pro.requestCheckin(db, uid, b),
        'aluno/notas': () => pro.listNotes(db, uid, b),
        'aluno/nota': () => pro.addNote(db, uid, b),
        'aluno/nota/apagar': () => pro.deleteNote(db, uid, b),
        'aluno/pre-anamnese/ler': () => pro.readIntake(db, uid, b),
        'aluno/pre-anamnese/arquivar': () => pro.archiveIntake(db, uid, b),
        area: () => pro.switchArea(db, uid, b, env.PRO_AUTO_APPROVE === 'true'),
        'area/pedir': () => pro.requestArea(db, uid, b, env.PRO_AUTO_APPROVE === 'true'),
        diretorio: () => pro.myDirectory(db, uid),
        'diretorio/guardar': () => pro.saveDirectory(db, uid, b),
      };
      // IA no montador (ditado por voz e revisão técnica): só profissionais aprovados
      if (action === 'ia/nutri-ditado' || action === 'ia/nutri-rever') {
        const me = await pro.proOf(db, uid);
        if (me?.status !== 'aprovado' || !pro.isNutriPro(me.kind)) return json({ error: 'Só para nutricionistas e médicos aprovados.' }, 403, h);
        try {
          const client = aiClient(() => new Anthropic({ apiKey: env.ANTHROPIC_API_KEY }), env.DB, action === 'ia/nutri-ditado' ? 'pro-nutri-ditado' : 'pro-nutri-rever', uid, ctx);
          const model = env.MODEL?.trim() || 'claude-opus-5-5';
          const ipx = req.headers.get('CF-Connecting-IP') ?? 'sem-ip';
          const r = action === 'ia/nutri-ditado' ? await proAI.dictateNutri(client, model, env.LIMITS, uid, ipx, b) : await proAI.reviewNutri(client, model, env.LIMITS, uid, ipx, b);
          return json(r.body, r.status, h);
        } catch (err) {
          return apiError(err, h);
        }
      }
      if (action === 'ia/exames' || action === 'ia/integrativa') {
        const me = await pro.proOf(db, uid);
        const okKind = action === 'ia/exames' ? isWellPro(me?.kind) || pro.isNutriPro(me?.kind) : isWellPro(me?.kind);
        if (me?.status !== 'aprovado' || !okKind) return json({ error: action === 'ia/exames' ? 'Só para terapeutas integrativos, nutricionistas e médicos aprovados.' : 'Só para terapeutas integrativos aprovados.' }, 403, h);
        try {
          const client = aiClient(() => new Anthropic({ apiKey: env.ANTHROPIC_API_KEY }), env.DB, action === 'ia/exames' ? 'pro-exames' : 'pro-integ-anamnese', uid, ctx);
          const model = env.MODEL?.trim() || 'claude-opus-5-5';
          const ipx = req.headers.get('CF-Connecting-IP') ?? 'sem-ip';
          const r = action === 'ia/exames' ? await proAI.readExam(client, model, env.LIMITS, uid, ipx, b) : await proAI.organizeInteg(client, model, env.LIMITS, uid, ipx, b);
          return json(r.body, r.status, h);
        } catch (err) {
          return apiError(err, h);
        }
      }
      if (action === 'ia/ditado' || action === 'ia/rever' || action === 'ia/avaliacao') {
        if ((await pro.proOf(db, uid))?.status !== 'aprovado') return json({ error: 'Acesso de profissional ainda não aprovado.' }, 403, h);
        try {
          const client = aiClient(() => new Anthropic({ apiKey: env.ANTHROPIC_API_KEY }), env.DB, action === 'ia/ditado' ? 'pro-ditado' : action === 'ia/rever' ? 'pro-rever' : 'pro-avaliacao', uid, ctx);
          const model = env.MODEL?.trim() || 'claude-opus-5-5';
          const ipx = req.headers.get('CF-Connecting-IP') ?? 'sem-ip';
          const r = action === 'ia/ditado' ? await proAI.dictate(client, model, env.LIMITS, uid, ipx, b) : action === 'ia/rever' ? await proAI.review(client, model, env.LIMITS, uid, ipx, b) : await proAI.readAssessment(client, model, env.LIMITS, uid, ipx, b);
          return json(r.body, r.status, h);
        } catch (err) {
          return apiError(err, h);
        }
      }
      const fn = routes[action];
      if (!fn) return json({ error: 'pedido inválido' }, 404, h);
      const r = await fn();
      return json(r.body, r.status, h);
    }

    if (url.pathname.startsWith('/social/')) {
      if (!env.DB) return json({ error: 'A comunidade ainda está a ser preparada. Tente mais tarde.' }, 503, h);
      let b: Record<string, unknown>;
      try {
        b = await req.json();
      } catch {
        return json({ error: 'pedido inválido' }, 400, h);
      }
      const db = env.DB;
      const action = url.pathname.slice('/social/'.length);
      if (action === 'evolucao') {
        const r = await social.evolution(db);
        return json(r.body, r.status, h);
      }
      const uid = await sessionUser(env.LIMITS as never, b.token);
      if (!uid) return json({ error: 'A sessão terminou. Entre outra vez na sua conta.' }, 401, h);
      const routes: Record<string, () => Promise<{ status: number; body: Record<string, unknown> }>> = {
        estado: async () => {
          const r = await social.state(db, uid);
          if (r.status === 200) {
            const today = social.lisbonDay();
            Object.assign(r.body, await prize.prizeState(db, uid, social.weekOf(today), today).catch(() => ({})));
          }
          return r;
        },
        'cupao-visto': () => prize.couponSeen(db, uid),
        semana: async () => {
          // por omissão, a última semana fechada (a anterior à atual, no fuso de Lisboa)
          const cur = social.weekOf(social.lisbonDay());
          const prevWeek = new Date(Date.parse(`${cur}T12:00:00Z`) - 7 * 864e5).toISOString().slice(0, 10);
          const week = /^\d{4}-\d{2}-\d{2}$/.test(String(b.week ?? '')) && String(b.week) < cur ? social.weekOf(String(b.week)) : prevWeek;
          return { status: 200, body: await prize.weekResult(db, uid, week) };
        },
        historico: async () => ({ status: 200, body: await prize.weekHistory(db, uid, social.lisbonDay()) }),
        perfil: () => social.upsertProfile(db, uid, b),
        'perfil-foto': () => social.updateAvatar(db, uid, b.avatar),
        'notificacoes-comunidade': () => notify.setCommunityPush(db, uid, b.on),
        sincronizar: async () => {
          // dados do app Saúde recebidos pelo atalho contam como verificados
          const raw = await env.LIMITS.get(`hd:${uid}`);
          const notes: notify.Note[] = [];
          const r = await social.sync(db, uid, b as social.SyncBody, new Date(), raw ? JSON.parse(raw) : {}, notes);
          // e-mail da conta, para a equipa entregar o cupão (só se for mesmo desta conta)
          if (b.email && (await userIdForEmail(env.LIMITS as never, b.email)) === uid) await prize.saveContact(db, uid, String(b.email).trim().toLowerCase());
          if (notes.length) ctx.waitUntil(notify.sendNotes(db, env.LIMITS, notes));
          return r;
        },
        frasco: () => verify.registerBottle(db, uid, b.code, b.product),
        foto: async () => {
          const kind = String(b.kind);
          if (!(photos.PHOTO_KINDS as readonly string[]).includes(kind)) return { status: 400, body: { error: 'Momento desconhecido.' } };
          if (!photos.validImage(b.image)) return { status: 400, body: { error: 'Imagem inválida ou demasiado grande.' } };
          const lim = { device: 2, ip: 30, global: 2000 };
          const ipc = req.headers.get('CF-Connecting-IP') ?? 'sem-ip';
          if (!(await check(env.LIMITS, lim, uid, ipc, new Date(), 'f')).ok) return { status: 429, body: { error: 'Já partilhou 2 fotos hoje. Amanhã há mais!' } };
          if (!(await verify.newPhoto(db, uid, b.image))) return { status: 200, body: { ok: false, note: 'Esta foto já foi partilhada.' } };
          const client = aiClient(() => new Anthropic({ apiKey: env.ANTHROPIC_API_KEY }), env.DB, 'comunidade-foto', uid, ctx);
          const m = await photos.moderate(client, env.MODEL?.trim() || 'claude-opus-5-5', b.image, kind);
          if (!m.safe || !m.fits) return { status: 200, body: { ok: false, note: m.safe ? `Esta foto não parece ser de ${kind === 'spirulina' ? 'Spirulina' : kind === 'treino' ? 'um treino' : 'comida'}. ${m.note}` : 'Esta foto não pode ser partilhada na comunidade.' } };
          await count(env.LIMITS, lim, uid, ipc, new Date(), 'f');
          const id = await photos.savePhoto(db, uid, b.image, kind, Math.round(Number(b.value) || 0));
          // avisa amigos e equipa (uma vez por dia por pessoa)
          const me = await social.getProfile(db, uid);
          const day = social.lisbonDay();
          const circle = await notify.circleOf(db, uid);
          ctx.waitUntil(notify.sendNotes(db, env.LIMITS, circle.map((to) => ({ to, once: `foto:${uid}:${day}:${to}`, msg: { title: `${me?.nick ?? 'Um amigo'} partilhou um momento 📸`, body: 'Veja nos Momentos de hoje, na Comunidade.', tag: 'nefesh-momento' } }))));
          return { status: 200, body: { ok: true, id, note: m.other_people ? 'Publicada. Lembre-se de pedir autorização a quem aparece na foto.' : 'Publicada nos Momentos de hoje durante 24 horas.' } };
        },
        'denunciar-foto': () => photos.report(db, uid, b.id),
        'apagar-foto': () => photos.deletePhoto(db, uid, b.id),
        'equipa-criar': () => together.createTeam(db, uid, b.name, new Date(), b.kind),
        convite: () => social.acceptInvite(db, uid, b.code, b.cid),
        'equipa-entrar': () => together.joinTeam(db, uid, b.code),
        'equipa-sair': () => together.leaveTeam(db, uid),
        momento: () => together.moment(db, uid, b.kind, b.value),
        'parceiro-convidar': async () => {
          const r = await together.invitePartner(db, uid, b.id);
          if (r.status === 200) {
            const me = await social.getProfile(db, uid);
            ctx.waitUntil(push.notifyUser(db, env.LIMITS, String(b.id), { title: 'Convite para parceiro de ritual 🌿', body: `${me?.nick ?? 'Um amigo'} quer fazer o ritual da Spirulina consigo. Abra a Comunidade para aceitar.`, tag: 'nefesh-parceiro' }));
          }
          return r;
        },
        'parceiro-aceitar': () => together.acceptPartner(db, uid),
        'parceiro-terminar': () => together.endPartner(db, uid),
        reagir: async () => {
          const { r, owner } = await together.react(db, uid, b.id, b.kind);
          if (owner) {
            const me = await social.getProfile(db, uid);
            ctx.waitUntil(push.notifyUser(db, env.LIMITS, owner, { title: `${me?.nick ?? 'Um amigo'} reagiu ${String(b.kind)}`, body: 'à sua conquista na NEFESH Life.', tag: 'nefesh-reacao' }));
          }
          return r;
        },
        responder: async () => {
          const { r, owner } = await together.reply(db, uid, b.id, b.kind);
          if (owner) {
            const me = await social.getProfile(db, uid);
            ctx.waitUntil(push.notifyUser(db, env.LIMITS, owner, { title: `${me?.nick ?? 'Um amigo'} respondeu`, body: together.REPLIES[String(b.kind)] ?? '', tag: 'nefesh-reacao' }));
          }
          return r;
        },
        'prova-saude': async () => {
          const image = String(b.image ?? '');
          if (!image || image.length > MAX_IMAGE_CHARS || !/^[A-Za-z0-9+/=]+$/.test(image)) return { status: 400, body: { error: 'imagem inválida' } };
          const lim = { device: 6, ip: 60, global: 3000 };
          const ipc = req.headers.get('CF-Connecting-IP') ?? 'sem-ip';
          if (!(await check(env.LIMITS, lim, uid, ipc, new Date(), 'k')).ok) return { status: 429, body: { error: 'Já enviou capturas suficientes hoje.' } };
          await count(env.LIMITS, lim, uid, ipc, new Date(), 'k');
          if (!(await verify.newPhoto(db, uid, image))) return { status: 200, body: { ok: false, note: 'Esta captura já foi usada. Tire uma captura nova.' } };
          const today = social.lisbonDay();
          const client = aiClient(() => new Anthropic({ apiKey: env.ANTHROPIC_API_KEY }), env.DB, 'captura-saude', uid, ctx);
          const mt = b.media_type === 'image/png' ? 'image/png' : b.media_type === 'image/webp' ? 'image/webp' : 'image/jpeg';
          const shot = await readHealthShot(client, env.MODEL?.trim() || 'claude-opus-5-5', image, mt, today);
          const got = acceptShot(shot);
          if (!got) return { status: 200, body: { ok: false, note: shot.day === 'outro' ? 'Esta captura não é de hoje. Tire uma captura do dia de hoje.' : shot.looks_edited ? 'A captura parece editada, por isso não conta.' : shot.note } };
          // junta aos dados de saúde da conta (os mesmos do atalho do iPhone)
          const raw = await env.LIMITS.get(`hd:${uid}`);
          const all = (raw ? JSON.parse(raw) : {}) as Record<string, Record<string, unknown>>;
          all[today] = { ...all[today], ...got, at: new Date().toISOString(), src: 'captura' };
          const keep = Object.keys(all).sort().slice(-21);
          await env.LIMITS.put(`hd:${uid}`, JSON.stringify(Object.fromEntries(keep.map((k) => [k, all[k]]))));
          return { status: 200, body: { ok: true, date: today, ...got, note: shot.note } };
        },
        'prova-spirulina': async () => {
          const image = String(b.image ?? '');
          if (!image || image.length > MAX_IMAGE_CHARS || !/^[A-Za-z0-9+/=]+$/.test(image)) return { status: 400, body: { error: 'imagem inválida' } };
          const lim = { device: 4, ip: 40, global: 2000 };
          const ipc = req.headers.get('CF-Connecting-IP') ?? 'sem-ip';
          if (!(await check(env.LIMITS, lim, uid, ipc, new Date(), 'v')).ok) return { status: 429, body: { error: 'Já enviou fotos suficientes hoje.' } };
          await count(env.LIMITS, lim, uid, ipc, new Date(), 'v');
          if (!(await verify.newPhoto(db, uid, image))) return { status: 200, body: { ok: false, note: 'Esta foto já foi usada. Tire uma foto nova da sua Spirulina.' } };
          const client = aiClient(() => new Anthropic({ apiKey: env.ANTHROPIC_API_KEY }), env.DB, 'prova-spirulina', uid, ctx);
          const mt = b.media_type === 'image/png' ? 'image/png' : b.media_type === 'image/webp' ? 'image/webp' : 'image/jpeg';
          const r = await checkSpirulinaPhoto(client, env.MODEL?.trim() || 'claude-opus-5-5', image, mt);
          const accepted = r.shows_spirulina && !r.is_screen_photo;
          if (accepted) await verify.addProof(db, uid, social.lisbonDay(), 'spirulina');
          return { status: 200, body: { ok: accepted, note: r.is_screen_photo ? 'Parece uma foto de um ecrã ou de uma imagem. Fotografe a sua Spirulina ao vivo.' : r.note } };
        },
        amigo: () => social.addFriend(db, uid, b.code),
        'remover-amigo': () => social.removeFriend(db, uid, b.id),
        bloquear: () => social.block(db, uid, b.id),
        desbloquear: () => social.unblock(db, uid, b.id),
        mensagem: async () => {
          const r = await social.sendMessage(db, uid, b.to, b.kind);
          // avisa o amigo no telemóvel, mesmo com a app fechada
          if (r.status === 200) {
            const me = await social.getProfile(db, uid);
            ctx.waitUntil(push.notifyFriend(db, env.LIMITS, String(b.to), String(me?.nick ?? 'Um amigo'), String(b.kind)));
          }
          return r;
        },
        lidas: () => social.markSeen(db, uid),
        aplaudir: () => social.cheer(db, uid, b.id),
        'resultado-visto': () => social.clearResult(db, uid),
        desafio: () => social.createChallenge(db, uid, b.kind, b.friends),
        'sair-desafio': () => social.leaveChallenge(db, uid, b.id),
        sair: () => social.leave(db, uid),
      };
      const fn = routes[action];
      if (!fn) return json({ error: 'rota desconhecida' }, 404, h);
      const r = await fn();
      return json(r.body, r.status, h);
    }

    if (url.pathname.startsWith('/conta/')) {
      let b: Record<string, unknown>;
      try {
        b = await req.json();
      } catch {
        return json({ error: 'pedido inválido' }, 400, h);
      }
      const store = env.LIMITS as never;
      const dev = cleanDeviceId(b.device);
      const ipc = req.headers.get('CF-Connecting-IP') ?? 'sem-ip';
      const send = (r: Result) => json(r.body, r.status, h);
      const action = url.pathname.slice('/conta/'.length);
      if (action === 'registar') {
        const ok = await check(env.LIMITS, SIGNUP_LIMITS, dev, ipc, new Date(), 'r');
        if (!ok.ok) return json({ error: 'Foram criadas muitas contas a partir desta rede hoje. Tente amanhã.' }, 429, h);
        const r = await register(store, b.email, b.password);
        if (r.status === 200) await count(env.LIMITS, SIGNUP_LIMITS, dev, ipc, new Date(), 'r');
        return send(r);
      }
      if (action === 'entrar' || action === 'recuperar') {
        const ok = await check(env.LIMITS, LOGIN_LIMITS, dev, ipc, new Date(), 'l');
        if (!ok.ok) return json({ error: 'Demasiadas tentativas hoje. Tente amanhã.' }, 429, h);
        const r = action === 'entrar' ? await login(store, b.email, b.password) : await recover(store, b.email, b.code, b.password);
        if (r.status === 401) await count(env.LIMITS, LOGIN_LIMITS, dev, ipc, new Date(), 'l');
        return send(r);
      }
      if (action === 'sair') return send(await logout(store, b.token));
      if (action === 'dados') return send(await getData(store, b.token));
      if (action === 'guardar') return send(await saveData(store, b.token, b.data, b.updatedAt));
      if (action === 'saude-chave') return send(await healthKey(store, b.token, b.nova === true));
      if (action === 'saude-dados') return send(await healthPull(store, b.token));
      if (action === 'consentimentos') return send(await setConsents(store, b.token, b));
      // Premium: transações da App Store (compra ou restaurar) e estado da conta
      if (action === 'premium') {
        const uid = await sessionUser(store, b.token);
        if (!uid) return json({ error: 'Entre na sua conta para ativar o Premium.' }, 401, h);
        if (!env.DB) return json({ premium: null }, 200, h);
        return send(await appstore.savePremium(env.DB, uid, b.transactions, undefined, undefined, env.LIMITS as never));
      }
      if (action === 'apagar') {
        const uid = await sessionUser(store, b.token);
        const r = await deleteAccount(store, b.token, b.email, b.password);
        // apagar a conta também apaga a participação na comunidade
        if (r.status === 200 && uid && env.DB) {
          await social.leave(env.DB, uid);
          await env.DB.prepare('DELETE FROM premium WHERE uid = ?').bind(uid).run();
          await pro.forgetUser(env.DB, uid);
        }
        return send(r);
      }
      return json({ error: 'rota desconhecida' }, 404, h);
    }

    let body: { image?: string; media_type?: string; device?: string; hint?: string; notes?: string } & PlanBody;
    try {
      body = await req.json();
    } catch {
      return json({ error: 'pedido inválido' }, 400, h);
    }
    const device = cleanDeviceId(body.device);
    const ip = req.headers.get('CF-Connecting-IP') ?? 'sem-ip';

    const path = url.pathname;
    // NEFESH Premium confirmado no servidor (só com PREMIUM_ENFORCED = "true")
    // a foto do prato ('/') também abre no grátis, com 1 foto por dia
    const FREE_PATHS = new Set(['/falha', '/evento', '/rotulo', '/analises', '/receita', '/relatorio', '/dica', '/coach', '/', '/restam']);
    const gated = enforced(env);
    const premium = gated ? await hasPremium(env.DB, env.LIMITS as never, body as never) : true;
    if (gated && !premium && !FREE_PATHS.has(path)) return json({ error: PREMIUM_MESSAGE, premium: true }, 402, h);
    // 7 dias grátis: assistente e foto do prato com limites diários mais baixos
    const iaPath = path === '/coach' || path === '/' || path === '/restam';
    const trial = gated && premium && iaPath ? await inTrial(env.LIMITS as never, body as never) : false;
    // boas-vindas: nos primeiros dias, o grátis tem os limites dos 7 dias grátis
    const welcome = gated && !premium && iaPath ? await inWelcome(env.LIMITS as never, device) : false;
    // o plano desta pessoa decide os limites da IA (o mesmo cálculo para usar e para mostrar "restam X")
    const tier = tierOf({ gated, premium, trial, welcome });
    // quantas mensagens e fotos restam (não conta nada): a app mostra-o no Assistente e na foto do prato
    if (path === '/restam') {
      const cq = coachQuota(tier);
      const fq = fotoQuota(tier, limitsOf(env));
      const [c, f] = await Promise.all([check(env.LIMITS, cq.limits, device, ip, new Date(), cq.scope, cq.period), check(env.LIMITS, fq.limits, device, ip, new Date(), fq.scope, fq.period)]);
      return json({ tier, coach: { remaining: c.remaining, limit: cq.limits.device, per: 'hoje' }, foto: { remaining: f.remaining, limit: fq.limits.device, per: fq.period === 'semana' ? 'esta semana' : 'hoje' } }, 200, h);
    }
    // uso justo do Premium: teto mensal (conta cada pedido; os 7 dias grátis já têm limites próprios)
    if (gated && premium && !trial && (path === '/coach' || path === '/')) {
      const scope = path === '/coach' ? 'cm' : 'fm';
      const cap = path === '/coach' ? PREMIUM_COACH_MONTH : PREMIUM_PHOTO_MONTH;
      const fair = { device: cap, ip: cap * 4, global: 1e9 };
      if (!(await check(env.LIMITS, fair, device, ip, new Date(), scope, 'mes')).ok) return json({ error: FAIR_USE_MESSAGE, remaining: 0 }, 429, h);
      await count(env.LIMITS, fair, device, ip, new Date(), scope, 'mes');
    }
    // aviso automático de falha da app (anónimo)
    if (path === '/falha') {
      if (!env.DB) return new Response(null, { status: 204, headers: h });
      const ok = await check(env.LIMITS, CRASH_LIMITS, device, ip, new Date(), 'f');
      if (!ok.ok) return new Response(null, { status: 204, headers: h });
      await count(env.LIMITS, CRASH_LIMITS, device, ip, new Date(), 'f');
      const r = await crashes.saveCrash(env.DB, body as never);
      return json(r.body, r.status, h);
    }
    if (path === '/evento') {
      await savePing(env.LIMITS as never, device, body as Record<string, unknown>);
      return new Response(null, { status: 204, headers: h });
    }
    // voz → texto (Coach no iPhone)
    if (path === '/voz') {
      try {
        return await handleVoice(body as Record<string, unknown>, env.AI, env.LIMITS, device, ip, (b, st) => json(b, st, h));
      } catch {
        return json({ error: 'Não foi possível perceber a gravação. Tente outra vez ou escreva.' }, 502, h);
      }
    }
    // tabela nutricional (produto fora da Open Food Facts), boletins de análises e receitas
    if (path === '/rotulo' || path === '/analises' || path === '/receita') {
      try {
        const client = aiClient(() => new Anthropic({ apiKey: env.ANTHROPIC_API_KEY }), env.DB, path.slice(1), device, ctx);
        return await handleDocRead(path.slice(1) as 'rotulo' | 'analises' | 'receita', body as Record<string, unknown>, env.LIMITS, client, env.MODEL?.trim() || 'claude-opus-5-5', device, ip, (b, st) => json(b, st, h));
      } catch (err) {
        return apiError(err, h);
      }
    }
    // relatório semanal: o que a IA percebeu
    if (path === '/relatorio') {
      try {
        const client = aiClient(() => new Anthropic({ apiKey: env.ANTHROPIC_API_KEY }), env.DB, 'relatorio', device, ctx);
        return await handleReport(body as Record<string, unknown>, env.LIMITS, client, env.MODEL?.trim() || 'claude-opus-5-5', device, ip, (b, st) => json(b, st, h));
      } catch (err) {
        return apiError(err, h);
      }
    }
    // AI Coach por texto
    if (path === '/coach') {
      try {
        const client = aiClient(() => new Anthropic({ apiKey: env.ANTHROPIC_API_KEY }), env.DB, 'coach', device, ctx);
        return await handleCoach(body as Record<string, unknown>, env.LIMITS, coachQuota(tier).limits, client, coachModel(env, lastUserText((body as Record<string, unknown>).messages), premium), device, ip, (b, st) => json(b, st, h));
      } catch (err) {
        return apiError(err, h);
      }
    }
    // leitura do plano alimentar do nutricionista
    if (path === '/dica') {
      try {
        const client = aiClient(() => new Anthropic({ apiKey: env.ANTHROPIC_API_KEY }), env.DB, 'dica', device, ctx);
        return await handleTip(body as { name?: string; notes?: string }, env.LIMITS, client, env.MODEL?.trim() || 'claude-opus-5-5', device, ip, (b, st) => json(b, st, h));
      } catch (err) {
        return apiError(err, h);
      }
    }
    if (path === '/plano' || path === '/treino') {
      try {
        const client = aiClient(() => new Anthropic({ apiKey: env.ANTHROPIC_API_KEY }), env.DB, path.slice(1), device, ctx);
        return await handlePlan(body, env.LIMITS, client, env.MODEL?.trim() || 'claude-opus-5-5', device, ip, (b, st) => json(b, st, h), path === '/treino' ? 'treino' : 'nutri');
      } catch (err) {
        return apiError(err, h);
      }
    }

    // grátis: fotos por semana (nas boas-vindas, por dia como nos 7 dias grátis); Premium e 7 dias grátis: por dia
    const fq = fotoQuota(tier, limitsOf(env));
    const weekly = fq.period === 'semana';
    const limits = fq.limits;
    const pScope = fq.scope;
    const pPeriod = fq.period;
    const allowed = await check(env.LIMITS, limits, device, ip, new Date(), pScope, pPeriod);
    if (!allowed.ok) return json({ error: weekly && allowed.reason === 'device' ? `Já usou as ${FREE_PHOTO_WEEKLY} fotos grátis desta semana. Na segunda há mais; no Premium são ${AI_LIMITS.foto.premium} por dia. Entretanto, pode adicionar os alimentos pela lista.` : LIMIT_MESSAGES[allowed.reason!], remaining: 0, limit: limits.device }, 429, h);
    const image = String(body.image ?? '');
    if (!image || image.length > MAX_IMAGE_CHARS || !/^[A-Za-z0-9+/=]+$/.test(image)) {
      return json({ error: 'imagem inválida ou demasiado grande' }, 400, h);
    }
    const mediaType = body.media_type === 'image/png' ? 'image/png' : body.media_type === 'image/webp' ? 'image/webp' : 'image/jpeg';
    const hint = String(body.hint ?? '').slice(0, 300).trim();

    const client = aiClient(() => new Anthropic({ apiKey: env.ANTHROPIC_API_KEY }), env.DB, 'foto', device, ctx);
    try {
      const response = await analyzeMealPhoto(client, premium ? photoModel(env) : env.MODEL_LIGHT?.trim() || photoModel(env), image, mediaType, hint);

      if (response.stop_reason === 'refusal') return json({ error: 'Não foi possível analisar esta imagem.' }, 422, h);
      if (response.stop_reason === 'max_tokens') return json({ error: 'A resposta ficou incompleta. Tente outra vez.' }, 502, h);
      const text = response.content.find((b) => b.type === 'text');
      if (!text || text.type !== 'text') return json({ error: 'resposta vazia' }, 502, h);
      const result = JSON.parse(text.text);
      // só conta as fotos analisadas com sucesso
      const remaining = await count(env.LIMITS, limits, device, ip, new Date(), pScope, pPeriod);
      // prova para os pontos: foto real de comida, nunca usada antes, de alguém com conta
      let verified = false;
      if (env.DB && result.is_food && !result.is_screen_photo) {
        const uid = await sessionUser(env.LIMITS as never, (body as { token?: string }).token);
        if (uid && (await verify.newPhoto(env.DB, uid, image))) {
          await verify.addProof(env.DB, uid, social.lisbonDay(), 'refeicao');
          verified = true;
        }
      }
      result.verified = verified;
      return json({ ...result, remaining, limit: limits.device, model: response.model, usage: { input: response.usage.input_tokens, output: response.usage.output_tokens } }, 200, h);
    } catch (err) {
      return apiError(err, h);
    }
  }
}

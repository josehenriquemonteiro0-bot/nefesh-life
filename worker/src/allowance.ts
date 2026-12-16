/**
 * Limites da IA por plano, num só sítio: usados pelo assistente, pela foto do prato e pelo pedido
 * "quantas restam" (/restam), para a app mostrar sempre o mesmo número que o servidor aplica.
 * Os números vêm de src/domain/aiLimits.ts.
 */
import { AI_LIMITS } from '../../src/domain/aiLimits';
import type { Limits, Period } from './limits';

/** aberto: Premium ainda não ligado (fase de teste); boasvindas: primeiros dias do grátis; trial: 7 dias grátis. */
export type Tier = 'aberto' | 'premium' | 'trial' | 'boasvindas' | 'gratis';

export interface Quota {
  limits: Limits;
  scope: string;
  period: Period;
}

export function tierOf(f: { gated: boolean; premium: boolean; trial: boolean; welcome: boolean }): Tier {
  if (!f.gated) return 'aberto';
  if (f.premium) return f.trial ? 'trial' : 'premium';
  return f.welcome ? 'boasvindas' : 'gratis';
}

const per = (n: number, global: number): Limits => ({ device: n, ip: n * 4, global });

/** Assistente: mensagens por dia. */
export function coachQuota(tier: Tier): Quota {
  const c = AI_LIMITS.coach;
  const n = tier === 'gratis' ? c.free : tier === 'trial' || tier === 'boasvindas' ? c.trial : c.premium;
  return { limits: per(n, 3000), scope: 'c', period: 'dia' };
}

/** Foto do prato: o grátis conta por semana; os outros por dia. `base` são os limites gerais do servidor. */
export function fotoQuota(tier: Tier, base: Limits): Quota {
  const f = AI_LIMITS.foto;
  if (tier === 'gratis') return { limits: { device: f.freeWeek, ip: f.freeWeek * 4, global: base.global }, scope: 'fw', period: 'semana' };
  if (tier === 'aberto') return { limits: base, scope: '', period: 'dia' };
  const n = tier === 'premium' ? f.premium : f.trial;
  return { limits: { ...base, device: Math.min(base.device, n) }, scope: '', period: 'dia' };
}

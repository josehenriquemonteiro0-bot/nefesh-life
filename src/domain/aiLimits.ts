/**
 * Limites da IA: a única fonte dos números que o app mostra (topo, rodapé, botões, tela de assinatura)
 * e que o servidor aplica (worker/src/premiumGate.ts, worker/src/features.ts e worker/src/index.ts importam daqui).
 *
 * Avaliação financeira (dez/2026): sem limites, cada pessoa grátis ativa custava mais do que cada assinante paga.
 * - Grátis: uma amostra da IA (3 mensagens por dia e 3 fotos por semana); tudo o que não usa IA continua grátis.
 * - Boas-vindas: nos primeiros 3 dias, a IA tem os limites dos 7 dias grátis, para a pessoa ver do que o app é capaz.
 * - Premium: folgado para um dia intenso, mas não infinito, com um teto mensal de uso justo.
 */
export const AI_LIMITS = {
  /** Assistente de voz NEFESH: mensagens por dia (e teto mensal no Premium) */
  coach: { free: 3, trial: 10, premium: 20, premiumMonth: 300 },
  /** Foto do prato: o grátis conta por semana; os outros por dia (e teto mensal no Premium) */
  foto: { freeWeek: 3, trial: 3, premium: 5, premiumMonth: 90 },
  /** dias de boas-vindas com os limites dos 7 dias grátis */
  welcomeDays: 3,
} as const;

const n = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
export const coachText = (k: number) => n(k, 'mensagem', 'mensagens');
export const fotoText = (k: number) => n(k, 'foto', 'fotos');

/** Uma frase igual em todo o lado. */
export const LIMITS_LINE = {
  coach: `${coachText(AI_LIMITS.coach.free)} por dia no plano grátis; ${AI_LIMITS.coach.premium} por dia no Premium (${AI_LIMITS.coach.trial} por dia durante os 7 dias grátis)`,
  foto: `${fotoText(AI_LIMITS.foto.freeWeek)} por semana no plano grátis; ${AI_LIMITS.foto.premium} por dia no Premium (${AI_LIMITS.foto.trial} por dia durante os 7 dias grátis)`,
};
export const WELCOME_LINE = `Nos primeiros ${AI_LIMITS.welcomeDays} dias, a IA vem com mais folga: ${coachText(AI_LIMITS.coach.trial)} e ${fotoText(AI_LIMITS.foto.trial)} por dia, para conhecer tudo.`;
export const FAIR_USE_LINE = `Uso justo no Premium: até ${AI_LIMITS.coach.premiumMonth} mensagens e ${AI_LIMITS.foto.premiumMonth} fotos por mês.`;

/**
 * Limites diários da IA: a única fonte dos números que o app mostra (topo, rodapé, botões, tela de assinatura)
 * e que o servidor aplica (worker/src/premiumGate.ts e worker/src/features.ts importam daqui).
 */
export const AI_LIMITS = {
  /** Assistente de voz NEFESH: mensagens por dia */
  coach: { free: 5, trial: 15, premium: 40 },
  /** Foto do prato: fotos por dia (o grátis tem 1 por dia, como amostra) */
  foto: { free: 1, trial: 5, premium: 15 },
} as const;

const n = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
export const coachText = (k: number) => n(k, 'mensagem', 'mensagens');
export const fotoText = (k: number) => n(k, 'foto', 'fotos');

/** Uma frase igual em todo o lado: "5 mensagens por dia no grátis; 40 no Premium (15 durante os 7 dias grátis)". */
export const LIMITS_LINE = {
  coach: `${coachText(AI_LIMITS.coach.free)} por dia no plano grátis; ${AI_LIMITS.coach.premium} no Premium (${AI_LIMITS.coach.trial} por dia durante os 7 dias grátis)`,
  foto: `${fotoText(AI_LIMITS.foto.free)} por dia no plano grátis; ${AI_LIMITS.foto.premium} no Premium (${AI_LIMITS.foto.trial} por dia durante os 7 dias grátis)`,
};


/**
 * Que modelo responde a cada pedido (custo da IA, avaliação financeira de dez/2026).
 *
 * - Registos simples ("bebi 2 copos", "almocei arroz e feijão") → modelo leve (MODEL_LIGHT).
 * - Assuntos sensíveis (medicação, gravidez, ansiedade, dor, sintomas, perguntas de saúde) → sempre o modelo principal.
 * - Conversa e conselhos: Premium no modelo principal; grátis no leve.
 * - Foto do prato → MODEL_PHOTO.
 * Sem MODEL_LIGHT / MODEL_PHOTO definidos, tudo continua no modelo principal (como antes).
 */
export interface ModelEnv { MODEL?: string; MODEL_LIGHT?: string; MODEL_PHOTO?: string; MODEL_CHAT?: string }

export const mainModel = (env: ModelEnv) => env.MODEL?.trim() || 'claude-opus-5-5';

const SENSITIVE = /\b(rem[eé]dio|medica|medicamento|varfarina|anticoagul|imunossupress|gr[aá]vid|gesta|amament|lact|ansios|ansiedade|depress|p[aâ]nico|suic|me matar|triste|chor|dor\b|dores|sangr|desmai|tontur|febre|press[aã]o alta|diabet|ins[oô]nia|apneia|ronc|cura|tratar|doen[cç]a|sintoma|alerg|m[eé]dic|exame|anemia|transtorno|bul[ií]mi|anorex|vomit|compuls)/i;
const RECORD = /\b(comi|almocei|almo[cç]o|jantei|jantar|lanchei|lanche|pequeno[- ]almo[cç]o|caf[eé] da manh[aã]|bebi|tomei|dormi|acordei|caminhei|corri|treinei|nadei|pedalei|fiz|andei|pesei|peso|passos|copos?|[aá]gua|energia|disposi[cç][aã]o|humor|spirulina|c[aá]psulas?|jejum|medit|respir)/i;

/** Mensagem curta que só regista coisas do dia (sem perguntas nem temas de saúde). */
export function isSimpleLog(text: string): boolean {
  const t = text.trim();
  if (!t || t.length > 160 || /\?/.test(t) || SENSITIVE.test(t)) return false;
  if (/\b(posso|devo|deveria|como (fa[cç]o|posso)|o que (fa[cç]o|devo)|por ?que|ajud|conselho|recomend|sugere|sugest|ideia|receita|plano de|monta|faz-me|me faz|cria)/i.test(t)) return false;
  return RECORD.test(t);
}

export function coachModel(env: ModelEnv, lastUserText: string, premium: boolean): string {
  // conversa do assistente: MODEL_CHAT (avaliação: mesma qualidade, metade do custo); sem ele, o modelo principal
  const main = env.MODEL_CHAT?.trim() || mainModel(env);
  const light = env.MODEL_LIGHT?.trim();
  if (!light) return main;
  if (SENSITIVE.test(lastUserText)) return main;
  if (isSimpleLog(lastUserText)) return light;
  return premium ? main : light;
}

export const photoModel = (env: ModelEnv) => env.MODEL_PHOTO?.trim() || mainModel(env);

/** Texto da última mensagem do utilizador (para escolher o modelo). */
export function lastUserText(raw: unknown): string {
  if (!Array.isArray(raw)) return '';
  for (let i = raw.length - 1; i >= 0; i--) {
    const m = raw[i] as { role?: unknown; text?: unknown };
    if (m && m.role === 'user' && typeof m.text === 'string') return m.text.slice(0, 1200);
  }
  return '';
}

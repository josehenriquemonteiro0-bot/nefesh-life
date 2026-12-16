/**
 * Exercícios de atenção (Mente): quatro exercícios com fases, estrelas,
 * dificuldade que se ajusta à pessoa e um limite de tempo saudável.
 *
 * Sem promessas de saúde: treinam a atenção e a memória de curto prazo
 * no próprio exercício. O que mais conta para o cérebro é dormir, mexer-se,
 * comer bem e conviver; estes exercícios são um complemento.
 */
import type { AppState, DayLog } from './types';

export type GameId = 'sequencia' | 'pares' | 'foco' | 'palavras';

export const GAMES: { id: GameId; name: string; trains: string; how: string; icon: string }[] = [
  { id: 'sequencia', name: 'Sequência', trains: 'memória de curto prazo', how: 'Veja a ordem em que os quadrados acendem e repita-a.', icon: '🔷' },
  { id: 'pares', name: 'Pares', trains: 'memória visual', how: 'Vire duas cartas de cada vez e encontre os pares com o menor número de jogadas.', icon: '🃏' },
  { id: 'foco', name: 'Foco', trains: 'atenção e controlo dos impulsos', how: 'Toque só no alvo indicado e deixe passar todos os outros.', icon: '🎯' },
  { id: 'palavras', name: 'Caça-palavras', trains: 'procura visual e a memória', how: 'Encontre as palavras do tema na grelha: toque nas letras uma a uma, pela ordem, ou arraste o dedo por cima da palavra. No Médio e no Difícil, memorize a lista antes de ela ficar escondida.', icon: '🔤' },
];

export type Tier = 'iniciante' | 'medio' | 'dificil';
export const TIERS: { id: Tier; name: string }[] = [
  { id: 'iniciante', name: 'Iniciante' },
  { id: 'medio', name: 'Médio' },
  { id: 'dificil', name: 'Difícil' },
];
/** Cada exercício tem 30 fases por nível; a chave guarda o progresso de cada um (o Iniciante usa só o nome do exercício). */
export type Track = GameId | `${GameId}:${Exclude<Tier, 'iniciante'>}`;
export const trackOf = (g: GameId, t: Tier): Track => (t === 'iniciante' ? g : `${g}:${t}`);
export const tierOfTrack = (k: Track): Tier => (k.includes(':') ? (k.split(':')[1] as Tier) : 'iniciante');

export const LEVELS = 30;
/** fases grátis de cada exercício; as seguintes fazem parte do Premium */
export const FREE_LEVELS = 10;
/** pausa sugerida ao fim de 10 minutos seguidos */
export const PAUSE_MS = 10 * 60_000;
/** limite do dia: 20 minutos */
export const DAILY_MS = 20 * 60_000;
/** um intervalo maior do que este recomeça a contagem dos "minutos seguidos" */
export const BREAK_MS = 5 * 60_000;

export interface AttnState {
  /** estrelas por fase (índice 0 = fase 1); 0 = ainda não passou */
  stars: Partial<Record<Track, number[]>>;
  /** facilidade (0 a 2): sobe depois de falhar duas vezes seguidas, desce com 3 estrelas */
  ease?: Partial<Record<Track, number>>;
  /** falhas seguidas na fase atual */
  fails?: Partial<Record<Track, number>>;
  /** último nível escolhido em cada exercício */
  tier?: Partial<Record<GameId, Tier>>;
}

export const emptyAttn = (): AttnState => ({ stars: {} });
export const attnOf = (S: Pick<AppState, 'attn'>): AttnState => S.attn ?? emptyAttn();

export const starsOf = (a: AttnState, g: Track, level: number) => a.stars[g]?.[level - 1] ?? 0;
export const totalStars = (a: AttnState, g?: Track) =>
  (g ? [g] : (Object.keys(a.stars) as Track[])).reduce((s, id) => s + (a.stars[id] ?? []).reduce((x, y) => x + (y || 0), 0), 0);
/** fases passadas (com pelo menos uma estrela) */
export const passed = (a: AttnState, g: Track) => (a.stars[g] ?? []).filter((x) => x > 0).length;
/** a fase seguinte por jogar (a primeira sem estrelas), ou a última */
export const nextLevel = (a: AttnState, g: Track) => {
  for (let l = 1; l <= LEVELS; l++) if (!starsOf(a, g, l)) return l;
  return LEVELS;
};
/** uma fase abre quando a anterior tem pelo menos uma estrela */
export const unlocked = (a: AttnState, g: Track, level: number) => level === 1 || starsOf(a, g, level - 1) > 0;
/** grátis: as 10 primeiras fases do Iniciante; o resto (incluindo o Médio e o Difícil) faz parte do Premium */
export const needsPremium = (level: number, tier: Tier = 'iniciante') => tier !== 'iniciante' || level > FREE_LEVELS;

/** Dificuldade efetiva: a fase menos a facilidade (nunca abaixo de 1). */
export const difficulty = (a: AttnState, g: Track, level: number) => Math.max(1, level - (a.ease?.[g] ?? 0));

/** Regista o resultado de uma fase (estrelas 0 = não passou) e ajusta a dificuldade. */
export function recordResult(a: AttnState, g: Track, level: number, stars: number): AttnState {
  const next: AttnState = { ...a, stars: { ...a.stars }, ease: { ...(a.ease ?? {}) }, fails: { ...(a.fails ?? {}) } };
  const list = [...(next.stars[g] ?? [])];
  while (list.length < level) list.push(0);
  list[level - 1] = Math.max(list[level - 1] || 0, stars);
  next.stars[g] = list;
  const ease = next.ease![g] ?? 0;
  if (stars === 0) {
    const f = (next.fails![g] ?? 0) + 1;
    if (f >= 2) {
      next.ease![g] = Math.min(2, ease + 1);
      next.fails![g] = 0;
    } else next.fails![g] = f;
  } else {
    next.fails![g] = 0;
    if (stars === 3 && ease > 0) next.ease![g] = ease - 1;
  }
  return next;
}

// ---------- parâmetros de cada exercício por dificuldade ----------

/** interpolação de a (fase 1) a b (fase 30) */
const lerp = (a: number, b: number, d: number) => a + ((b - a) * (Math.min(LEVELS, Math.max(1, d)) - 1)) / (LEVELS - 1);

/** Sequência: quadrados que acendem por ordem. */
export function seqParams(d: number, t: Tier = 'iniciante') {
  if (t === 'medio') return { length: Math.round(lerp(5, 14, d)), size: 4, stepMs: Math.round(lerp(620, 400, d)) };
  if (t === 'dificil') return { length: Math.round(lerp(7, 16, d)), size: d <= 15 ? 4 : 5, stepMs: Math.round(lerp(500, 320, d)) };
  return {
    /** quantos passos tem a sequência (3 na fase 1, até 12) */
    length: Math.min(12, 3 + Math.floor(((d - 1) * 9) / 29)),
    /** grelha 3×3 até à fase 12, depois 4×4 */
    size: d <= 12 ? 3 : 4,
    /** tempo de cada quadrado aceso (ms) */
    stepMs: Math.max(380, 750 - d * 12),
  };
}

/** Pares: quantas cartas e quanto tempo se veem no início. */
export function paresParams(d: number, t: Tier = 'iniciante') {
  const pairs =
    t === 'medio' ? Math.round(lerp(6, 12, d))
      : t === 'dificil' ? Math.round(lerp(9, 15, d))
        : Math.min(12, 3 + Math.floor((d - 1) / 3));
  const previewMs =
    t === 'medio' ? Math.round(lerp(1800, 600, d))
      : t === 'dificil' ? Math.round(lerp(1100, 300, d))
        : Math.max(600, 2600 - d * 70);
  return { pairs, previewMs, cols: pairs <= 3 ? 3 : pairs <= 8 ? 4 : 6 };
}
/** estrelas nos Pares pelo número de jogadas (uma jogada = virar duas cartas) */
export function paresStars(pairs: number, moves: number) {
  if (moves <= Math.ceil(pairs * 1.5)) return 3;
  if (moves <= pairs * 2 + 1) return 2;
  return 1;
}

/** Foco: estímulos rápidos; tocar só no alvo. */
export function focoParams(d: number, t: Tier = 'iniciante') {
  if (t === 'medio')
    return { count: 22, showMs: Math.round(lerp(950, 600, d)), distractors: lerp(0.4, 0.55, d), sameColor: true, sameShape: d > 10 };
  if (t === 'dificil')
    return { count: 24, showMs: Math.round(lerp(720, 450, d)), distractors: lerp(0.5, 0.6, d), sameColor: true, sameShape: true };
  return {
    /** estímulos por fase */
    count: 20,
    /** tempo de cada estímulo no ecrã (ms) */
    showMs: Math.max(520, 1300 - d * 26),
    /** fração de estímulos que NÃO são o alvo */
    distractors: Math.min(0.55, 0.3 + d * 0.009),
    /** a partir da fase 11 há distrações da mesma cor; a partir da 21, também da mesma forma */
    sameColor: d > 10,
    sameShape: d > 20,
  };
}
/** estrelas no Foco pela precisão (acertos + deixar passar bem) */
export function focoStars(correct: number, total: number) {
  const p = total ? correct / total : 0;
  return p >= 0.9 ? 3 : p >= 0.8 ? 2 : p >= 0.65 ? 1 : 0;
}

export type Shape = 'circulo' | 'quadrado' | 'triangulo' | 'estrela';
export type Color = 'verde' | 'azul' | 'laranja' | 'rosa';
export interface Stim { shape: Shape; color: Color; target: boolean }
export const TARGET: { shape: Shape; color: Color } = { shape: 'circulo', color: 'verde' };

/** Sorteia os estímulos de uma fase do Foco (gerador aleatório injetável para os testes). */
export function focoStims(d: number, rnd: () => number = Math.random, t: Tier = 'iniciante'): Stim[] {
  const p = focoParams(d, t);
  const shapes: Shape[] = ['quadrado', 'triangulo', 'estrela'];
  const colors: Color[] = ['azul', 'laranja', 'rosa'];
  const pick = <T,>(xs: T[]) => xs[Math.floor(rnd() * xs.length) % xs.length];
  const nDis = Math.round(p.count * p.distractors);
  const out: Stim[] = [];
  for (let i = 0; i < p.count; i++) {
    if (i < nDis) {
      const kind = rnd();
      if (p.sameShape && kind < 0.35) out.push({ shape: TARGET.shape, color: pick(colors), target: false });
      else if (p.sameColor && kind < 0.7) out.push({ shape: pick(shapes), color: TARGET.color, target: false });
      else out.push({ shape: pick(shapes), color: pick(colors), target: false });
    } else out.push({ ...TARGET, target: true });
  }
  // baralhar (Fisher–Yates)
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Sorteia a sequência (sem repetir o mesmo quadrado duas vezes seguidas). */
export function seqSteps(d: number, rnd: () => number = Math.random, t: Tier = 'iniciante'): number[] {
  const { length, size } = seqParams(d, t);
  const cells = size * size;
  const out: number[] = [];
  while (out.length < length) {
    const c = Math.floor(rnd() * cells) % cells;
    if (c !== out[out.length - 1]) out.push(c);
  }
  return out;
}
/** estrelas na Sequência pelo número de tentativas (até 3) */
export const seqStars = (attempt: number) => (attempt <= 1 ? 3 : attempt === 2 ? 2 : attempt === 3 ? 1 : 0);

/** Baralha os pares (cada símbolo aparece duas vezes). */
export const PAIR_SYMBOLS = ['🍎', '🥑', '🥕', '🍋', '🫐', '🥦', '🍇', '🍊', '🌿', '🍓', '🥥', '🍐', '🍑', '🥝', '🌽'];
export function paresDeck(d: number, rnd: () => number = Math.random, t: Tier = 'iniciante'): string[] {
  const { pairs } = paresParams(d, t);
  const deck = PAIR_SYMBOLS.slice(0, pairs).flatMap((s) => [s, s]);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

// ---------- tempo de uso ----------

/** Tempo de exercícios hoje (ms). */
export const usedToday = (l: Pick<DayLog, 'attnMs'> | undefined) => l?.attnMs ?? 0;
export const limitReached = (l: Pick<DayLog, 'attnMs'> | undefined) => usedToday(l) >= DAILY_MS;
export const leftTodayMin = (l: Pick<DayLog, 'attnMs'> | undefined) => Math.max(0, Math.ceil((DAILY_MS - usedToday(l)) / 60_000));

/**
 * Minutos seguidos: soma o tempo da sessão, mas recomeça depois de um intervalo
 * de 5 minutos sem jogar.
 */
export function streakMs(prev: { ms: number; last: number }, now: number, add: number): { ms: number; last: number } {
  const ms = now - prev.last > BREAK_MS ? add : prev.ms + add;
  return { ms, last: now };
}

/** Nível escolhido (ou o mais alto com progresso). */
export function tierFor(a: AttnState, g: GameId): Tier {
  if (a.tier?.[g]) return a.tier[g]!;
  return [...TIERS].reverse().find((t) => passed(a, trackOf(g, t.id)) > 0)?.id ?? 'iniciante';
}

/** Resumo para o cartão da Mente. */
export function attnSummary(a: AttnState) {
  const games = GAMES.map((g) => {
    const tier = tierFor(a, g.id);
    const k = trackOf(g.id, tier);
    return { ...g, tier, tierName: TIERS.find((t) => t.id === tier)!.name, passed: passed(a, k), next: nextLevel(a, k) };
  });
  return { games, stars: totalStars(a) };
}

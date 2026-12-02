/**
 * Idade metabólica (idade de forma física), pelo método publicado do estudo HUNT (NTNU, Noruega):
 *
 * 1. Capacidade aeróbica estimada sem teste de esforço (Nes et al., Med Sci Sports Exerc 2011):
 *    homens:   VO2 = 100,27 − 0,296·idade − 0,369·cintura(cm) − 0,155·FC repouso + 0,226·índice de atividade
 *    mulheres: VO2 = 74,736 − 0,247·idade − 0,259·cintura(cm) − 0,114·FC repouso + 0,198·índice de atividade
 *    (equação dos homens confirmada na tabela de Peterman et al., J Am Heart Assoc 2020 — BALL ST Cohort;
 *    erro-padrão ≈ 5,7 e 5,1 mL·kg⁻¹·min⁻¹)
 * 2. Índice de atividade (questionário HUNT): frequência (0; 0; 1; 2,5; 5) × intensidade (1; 2; 3)
 *    × duração (0,10; 0,38; 0,75; 1,0) — de 0 a 15.
 * 3. Idade metabólica = a idade em que a média das pessoas saudáveis do mesmo sexo tem essa capacidade
 *    (médias medidas no HUNT 3 Fitness Study, Loe et al., PLoS ONE 2013, Tabela 2).
 *
 * É uma estimativa (não um diagnóstico) e é válida sobretudo entre os 20 e os 80 anos.
 * Medicamentos que baixam a frequência cardíaca (betabloqueadores) tornam o resultado menos fiável.
 * O cálculo é feito no telemóvel.
 */

export type Sex = 'f' | 'm';
export interface MetaInput {
  sex: Sex;
  age: number;
  /** perímetro da cintura (cm), à altura do umbigo */
  waist: number;
  /** frequência cardíaca em repouso (bpm) */
  rhr: number;
  /** quantas vezes por semana faz exercício: 0 nunca, 1 menos de 1×, 2 1×, 3 2–3×, 4 quase todos os dias */
  freq: 0 | 1 | 2 | 3 | 4;
  /** intensidade: 1 com calma, sem ficar ofegante; 2 até ficar ofegante e suado; 3 quase até à exaustão */
  intensity: 1 | 2 | 3;
  /** duração de cada vez: 0 < 15 min, 1 15–29 min, 2 30–60 min, 3 > 60 min */
  duration: 0 | 1 | 2 | 3;
  /** altura (cm), para a relação cintura/altura */
  height?: number | null;
}

const FREQ = [0, 0, 1, 2.5, 5];
const DUR = [0.1, 0.38, 0.75, 1.0];
export const activityIndex = (x: Pick<MetaInput, 'freq' | 'intensity' | 'duration'>) => FREQ[x.freq] * x.intensity * DUR[x.duration];

/** VO2 estimado (mL·kg⁻¹·min⁻¹). */
export function estimateVo2(x: MetaInput) {
  const pa = activityIndex(x);
  return x.sex === 'm'
    ? 100.27 - 0.296 * x.age - 0.369 * x.waist - 0.155 * x.rhr + 0.226 * pa
    : 74.736 - 0.247 * x.age - 0.259 * x.waist - 0.114 * x.rhr + 0.198 * pa;
}

/** Médias do HUNT 3 (mL·kg⁻¹·min⁻¹) por década, no meio de cada faixa (20–29 → 25 … 70+ → 75). */
export const REFERENCE: Record<Sex, [number, number, number][]> = {
  // [idade, média, desvio-padrão]
  m: [[25, 54.4, 8.4], [35, 49.1, 7.5], [45, 47.2, 7.7], [55, 42.6, 7.4], [65, 39.2, 6.7], [75, 35.3, 6.5]],
  f: [[25, 43.0, 7.7], [35, 40.0, 6.8], [45, 38.4, 6.9], [55, 34.4, 5.7], [65, 31.1, 5.1], [75, 28.3, 5.2]],
};

/** Média de referência para uma idade (interpolação linear; fora da tabela, prolonga a reta mais próxima). */
export function referenceAt(sex: Sex, age: number) {
  const t = REFERENCE[sex];
  let i = t.findIndex((r) => r[0] >= age);
  if (i === -1) i = t.length - 1; // depois da última faixa: prolonga a última reta
  else if (i === 0) i = 1; // antes da primeira: prolonga a primeira
  const [a0, v0, s0] = t[i - 1];
  const [a1, v1, s1] = t[i];
  const k = (age - a0) / (a1 - a0);
  return { mean: v0 + k * (v1 - v0), sd: s0 + k * (s1 - s0) };
}

/** A idade em que a média tem este VO2 (o inverso da tabela), entre 18 e 90 anos. */
export function ageForVo2(sex: Sex, vo2: number) {
  const t = REFERENCE[sex];
  // os valores descem com a idade: encontra o segmento (ou prolonga o primeiro/último)
  let i = t.findIndex((r) => r[1] <= vo2);
  if (i === -1) i = t.length - 1; // abaixo da média dos 70+: prolonga a última reta
  else if (i === 0) i = 1; // acima da média dos 20–29: prolonga a primeira
  const [a0, v0] = t[i - 1];
  const [a1, v1] = t[i];
  const age = a0 + ((vo2 - v0) * (a1 - a0)) / (v1 - v0);
  return Math.max(18, Math.min(90, age));
}

export interface MetaResult {
  vo2: number;
  metaAge: number;
  /** faixa de 5 anos à volta da estimativa (o modelo tem margem de erro) */
  range: [number, number];
  /** anos acima (+) ou abaixo (−) da idade real */
  diff: number;
  /** forma física comparada com a média saudável da mesma idade (pela diferença de anos) */
  level: 'muito abaixo' | 'abaixo' | 'na média' | 'acima' | 'muito acima';
  pa: number;
  /** cintura/altura (≥ 0,5 indica gordura abdominal a vigiar) */
  whtr: number | null;
  /** o que mais baixaria a idade metabólica, já calculado com o mesmo modelo */
  gains: { id: 'atividade' | 'cintura' | 'fc'; years: number; text: string }[];
}

const r1 = (n: number) => Math.round(n * 10) / 10;

export function metabolicAge(x: MetaInput): MetaResult {
  const vo2 = estimateVo2(x);
  const exact = ageForVo2(x.sex, vo2);
  const metaAge = Math.round(exact);

  const d = metaAge - x.age;
  const level: MetaResult['level'] = d <= -10 ? 'muito acima' : d <= -2 ? 'acima' : d < 2 ? 'na média' : d < 10 ? 'abaixo' : 'muito abaixo';
  const at = (y: MetaInput) => ageForVo2(y.sex, estimateVo2(y));
  const now = at(x);
  const gains: MetaResult['gains'] = [];
  // mais atividade: subir um degrau na frequência e chegar a "ofegante e suado" e a 30–60 min
  const more: MetaInput = { ...x, freq: Math.min(4, Math.max(3, x.freq + 1)) as MetaInput['freq'], intensity: Math.max(2, x.intensity) as MetaInput['intensity'], duration: Math.max(2, x.duration) as MetaInput['duration'] };
  if (activityIndex(more) > activityIndex(x)) gains.push({ id: 'atividade', years: r1(now - at(more)), text: x.freq < 3 ? 'Treinar 2 a 3 vezes por semana, 30 a 60 minutos, até ficar ofegante' : 'Treinar quase todos os dias, 30 a 60 minutos, até ficar ofegante' });
  // cintura: menos 5 cm (ou até metade da altura, se faltar menos)
  const target = x.height ? Math.max(x.height * 0.5, x.waist - 5) : x.waist - 5;
  if (x.waist - target >= 1) gains.push({ id: 'cintura', years: r1(now - at({ ...x, waist: target })), text: `Reduzir a cintura ${Math.round(x.waist - target)} cm` });
  // frequência cardíaca em repouso: menos 5 bpm (efeito típico do treino aeróbico regular)
  if (x.rhr > 55) gains.push({ id: 'fc', years: r1(now - at({ ...x, rhr: x.rhr - 5 })), text: 'Baixar 5 batimentos em repouso (treino aeróbico, sono e respiração)' });
  gains.sort((a, b) => b.years - a.years);
  return { vo2: r1(vo2), metaAge, range: rangeOf(metaAge), diff: metaAge - x.age, level, pa: r1(activityIndex(x)), whtr: x.height ? Math.round((x.waist / x.height) * 100) / 100 : null, gains: gains.filter((g) => g.years >= 0.5) };
}

/** Faixa de 5 anos à volta de uma idade metabólica guardada (para resultados antigos). */
export const rangeOf = (metaAge: number): [number, number] => { const low = Math.max(18, Math.min(85, metaAge - 2)); return [low, low + 5]; };

/** Limpa e valida as respostas (devolve uma mensagem se faltar algo). */
export function checkInput(x: Partial<MetaInput>): string | null {
  if (x.sex !== 'f' && x.sex !== 'm') return 'Indique o sexo (a fórmula é diferente para homens e mulheres).';
  if (!x.age || x.age < 18 || x.age > 90) return 'A idade tem de estar entre 18 e 90 anos.';
  if (!x.waist || x.waist < 50 || x.waist > 180) return 'Indique a cintura em centímetros (entre 50 e 180).';
  if (!x.rhr || x.rhr < 35 || x.rhr > 120) return 'Indique a frequência cardíaca em repouso (entre 35 e 120 batimentos por minuto).';
  if (x.freq === undefined || x.intensity === undefined || x.duration === undefined) return 'Responda às três perguntas sobre o exercício.';
  return null;
}

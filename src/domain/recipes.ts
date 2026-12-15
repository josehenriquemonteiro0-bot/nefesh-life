import type { Goal } from './types';
import type { Art } from '../components/RecipeArt';
import { currentLocale } from '../i18n/locale';
import BOOK from './recipeBook.json';

/** Secções do livro de receitas (as mesmas do e-book Nefesh na Cozinha). */
export type RecipeSection = 'bebidas' | 'manha' | 'snacks' | 'refeicoes' | 'doces';

export interface Recipe {
  id: string;
  title: string;
  kind: RecipeSection;
  form: 'pó' | 'Nibs' | 'pó + Nibs';
  /** gramas de Spirulina por porção */
  grams: number;
  serves: string;
  minutes: number;
  /** tempo de espera (frigorífico ou congelador), além da preparação */
  rest?: string;
  diet?: string[];
  ingredients: string[];
  steps: string[];
  tip?: string;
  goals: Goal[];
  /** duas cores para o fundo do cartão */
  hue: [string, string];
  /** ilustração (quando não há fotografia) */
  art: Art;
  /** fotografia em public/receitas/<id>.jpg */
  photo?: boolean;
  /** texto já no idioma da pessoa (vem do e-book nas duas edições): não passa pelo conversor */
  raw?: boolean;
}

type BookRecipe = { id: string; s: RecipeSection; t: string; g: number; serves: string; min: number; rest?: string; diet?: string[]; ing: string[]; steps: string[]; tip?: string; hue: string[]; art: Record<string, unknown> };

const BR = currentLocale() === 'pt-BR';
const book = (BR ? BOOK.br : BOOK.pt) as BookRecipe[];

/** Nomes das secções no idioma da pessoa. */
export const SECTIONS = (BR ? BOOK.sections.br : BOOK.sections.pt) as [RecipeSection, string][];

const GOALS: Record<string, Goal[]> = {
  'verde-tropical': ['energia', 'imunidade'], 'cacau-banana': ['desporto', 'energia'], 'manga-gengibre': ['imunidade', 'foco'],
  'limonada-hortela': ['energia', 'peso'], 'abacate-cacau': ['foco', 'nutricao'], 'agua-coco-limao': ['energia', 'imunidade', 'peso'],
  'frutos-vermelhos': ['imunidade', 'energia'], 'latte-verde': ['foco', 'energia'], 'ananas-pepino': ['imunidade', 'peso'],
  'pos-treino': ['desporto', 'energia'], 'smoothie-bowl': ['energia', 'nutricao'], 'papas-aveia': ['energia', 'nutricao', 'peso'],
  'tosta-abacate': ['foco', 'nutricao'], 'iogurte-granola': ['foco', 'peso'], 'chia-coco': ['imunidade', 'nutricao'],
  'queijo-fresco-ervas': ['nutricao', 'peso'], 'panquecas-cobertura': ['desporto', 'energia'], 'acai-verde': ['energia', 'desporto'],
  'bolinhas-tamara': ['desporto', 'energia', 'foco'], guacamole: ['nutricao', 'imunidade'], 'hummus-verde': ['nutricao', 'foco'],
  pipocas: ['peso', 'foco'], barrinhas: ['desporto', 'energia'], 'palitos-iogurte': ['peso', 'nutricao'], rolinhos: ['nutricao', 'energia'],
  pesto: ['nutricao', 'foco'], 'quinoa-abacate': ['nutricao', 'desporto', 'peso'], vinagrete: ['peso', 'nutricao'],
  gazpacho: ['peso', 'imunidade'], 'sopa-ervilha': ['nutricao', 'peso'], poke: ['desporto', 'nutricao'],
  'molho-iogurte-frango': ['desporto', 'peso'], 'arroz-verde': ['nutricao'], 'massa-fria': ['nutricao', 'energia'],
  'tzatziki-salmao': ['desporto', 'foco'], 'picole-manga': ['imunidade', 'energia'], 'mousse-chocolate': ['foco', 'energia'],
  'cheesecake-copo': ['foco'], 'gelado-banana': ['energia', 'desporto'], 'trufas-coco': ['foco', 'energia'],
};

const fromBook = (b: BookRecipe): Recipe => ({
  id: b.id,
  title: b.t,
  kind: b.s,
  form: 'pó',
  grams: b.g,
  serves: b.serves,
  minutes: b.min,
  rest: b.rest,
  diet: b.diet,
  ingredients: b.ing,
  steps: b.steps,
  tip: b.tip,
  goals: GOALS[b.id] ?? ['nutricao'],
  hue: [b.hue[0], b.hue[1]],
  art: (b.art.type === 'glass' || b.art.type === 'bowl' || b.art.type === 'jar' || b.art.type === 'plate' || b.art.type === 'toast' || b.art.type === 'balls' ? b.art : { ...b.art, type: 'bowl' }) as unknown as Art,
  photo: true,
  raw: true,
});

/** Receitas com Spirulina Nibs (não estão no e-book, que é só de Spirulina em pó). */
const NIBS: Recipe[] = [
  {
    id: 'bowl-nibs',
    title: 'Smoothie bowl de frutos vermelhos com Nibs',
    kind: 'manha',
    form: 'pó + Nibs',
    grams: 4,
    serves: '1 taça',
    minutes: 8,
    ingredients: ['2 g de Spirulina em pó, para a base', '2 g de Spirulina Nibs, por cima', '150 g de frutos vermelhos congelados', '1 banana congelada', '80 ml de bebida vegetal', 'Por cima: granola, sementes de abóbora, coco ralado'],
    steps: ['Triture a fruta, a bebida e o pó até ficar espesso, como um gelado.', 'Passe para uma taça e junte os toppings.', 'Espalhe os Nibs por cima no fim, para ficarem crocantes.'],
    goals: ['energia', 'nutricao', 'imunidade'],
    hue: ['#7a2047', '#0b5560'],
    art: { type: 'bowl', main: '#2f8f5a', accent: '#c0392b', toppings: ['#b0233a', '#3a2a7a', '#d9b26a', '#f4f1e6', '#b0233a', '#e07a2f'], nibs: true },
  },
  {
    id: 'overnight-nibs',
    title: 'Papas de aveia de véspera com Nibs',
    kind: 'manha',
    form: 'Nibs',
    grams: 3,
    serves: '1 frasco',
    minutes: 5,
    ingredients: ['40 g de flocos de aveia', '120 ml de bebida vegetal', '1 colher de sopa de sementes de chia', '½ maçã ralada ou fruta a gosto', 'Canela', '3 g de Spirulina Nibs, só de manhã'],
    steps: ['À noite, misture a aveia, a bebida, a chia, a fruta e a canela num frasco.', 'Deixe no frigorífico durante a noite.', 'De manhã, junte os Nibs por cima e coma.'],
    tip: 'Junte os Nibs na hora, para manterem a textura.',
    goals: ['energia', 'peso', 'nutricao'],
    hue: ['#8a7034', '#2fa36b'],
    art: { type: 'jar', main: '#e2cfa5', accent: '#c0453a' },
  },
  {
    id: 'salada-nibs',
    title: 'Salada de quinoa, abacate e Nibs',
    kind: 'refeicoes',
    form: 'Nibs',
    grams: 3,
    serves: '1 prato',
    minutes: 15,
    ingredients: ['120 g de quinoa cozida e fria', '½ abacate', '8 tomates-cereja', '½ pepino', 'Grão-de-bico cozido (opcional)', 'Sumo de limão, azeite e sal', '3 g de Spirulina Nibs'],
    steps: ['Corte os vegetais e junte à quinoa fria.', 'Tempere com limão, azeite e sal.', 'Espalhe os Nibs no fim.'],
    tip: 'Junte os Nibs só no fim, já com a quinoa fria, para ficarem crocantes.',
    goals: ['nutricao', 'peso', 'desporto'],
    hue: ['#4a6b2a', '#0b5560'],
    art: { type: 'plate', main: '#e8dcb5', accent: '#6aa84f', toppings: ['#e74c3c', '#7cb342', '#a5d66a', '#e74c3c', '#4f8a3a', '#d4b483'], nibs: true },
  },
  {
    id: 'tosta-nibs',
    title: 'Tosta de abacate com Nibs',
    kind: 'manha',
    form: 'Nibs',
    grams: 2,
    serves: '1 tosta',
    minutes: 5,
    ingredients: ['1 fatia de pão de fermentação lenta', '½ abacate', 'Sumo de limão, sal e pimenta', 'Sementes de sésamo', '2 g de Spirulina Nibs'],
    steps: ['Torre o pão e deixe arrefecer 1 minuto.', 'Esmague o abacate com limão, sal e pimenta e barre o pão.', 'Termine com sésamo e Nibs.'],
    goals: ['energia', 'foco', 'nutricao'],
    hue: ['#3d5a28', '#8a7034'],
    art: { type: 'toast', main: '#8cc152', accent: '#f4f1e6' },
  },
];

const byId = new Map<string, Recipe>([...book.map(fromBook), ...NIBS].map((r) => [r.id, r]));
// As 10 primeiras mantêm a posição das receitas antigas: o mural guarda a receita pelo número.
const FIRST = ['verde-tropical', 'cacau-banana', 'manga-gengibre', 'limonada-hortela', 'bowl-nibs', 'overnight-nibs', 'salada-nibs', 'guacamole', 'bolinhas-tamara', 'tosta-nibs'];

export const RECIPES: Recipe[] = [...FIRST.map((id) => byId.get(id)!), ...[...byId.values()].filter((r) => !FIRST.includes(r.id))];

const ORDER = new Map([...book.map((b) => b.id), 'bowl-nibs', 'overnight-nibs', 'tosta-nibs', 'salada-nibs'].map((id, i) => [id, i]));
/** As receitas pela ordem do livro (secção a secção). */
// no Brasil não há Spirulina em palhinha (Nibs): essas receitas ficam só na versão de Portugal
const forLocale = (r: Recipe) => !BR || !/Nibs/.test(r.form);
export const RECIPES_BOOK: Recipe[] = [...RECIPES].filter(forLocale).sort((a, b) => {
  const sa = SECTIONS.findIndex(([s]) => s === a.kind), sb = SECTIONS.findIndex(([s]) => s === b.kind);
  return sa - sb || (ORDER.get(a.id) ?? 99) - (ORDER.get(b.id) ?? 99);
});

export const GOLDEN_RULES = [
  { t: 'Nunca aquecer', d: 'Junte a Spirulina depois de cozinhar. Acima de cerca de 40 °C a ficocianina, o pigmento azul, degrada-se.' },
  { t: 'Começar com pouco', d: 'O sabor é intenso. Comece com 1 g e vá subindo até à sua dose.' },
  { t: 'Citrinos são aliados', d: 'Limão, lima e ananás disfarçam o sabor a mar da Spirulina.' },
  { t: 'Nibs no fim', d: 'Junte os Nibs no último momento, para ficarem crocantes.' },
  { t: 'Guardar bem', d: 'Embalagem fechada, ao abrigo da luz e do calor. O pó absorve humidade.' },
];

/** Receita do dia, rodando por todas, com preferência pelo objetivo da pessoa. */
export function recipeOfDay(goal: Goal | undefined, dayIndex: number) {
  const all = RECIPES.filter(forLocale);
  const pool = goal ? all.filter((r) => r.goals.includes(goal)) : all;
  const list = pool.length ? pool : all;
  return list[((dayIndex % list.length) + list.length) % list.length];
}

/**
 * Caça-palavras (Exercícios de atenção): temas, grelha e regras.
 *
 * Iniciante: a lista de palavras fica sempre à vista (treina a procura visual).
 * Médio e Difícil: a lista aparece só no início para memorizar; depois fica escondida
 * e pode voltar a vê-la, mas cada vez custa uma estrela (treina a memória).
 *
 * As palavras escrevem-se da mesma forma em Portugal e no Brasil, para o jogo ser
 * igual nos dois idiomas. Na grelha as letras vão sem acentos nem cedilha.
 */
import { LEVELS, type Tier } from './attention';

export interface Theme { id: string; name: string; icon: string; words: string[] }

export const THEMES: Theme[] = [
  { id: 'frutas', name: 'Frutas', icon: '🍎', words: ['MAÇÃ', 'BANANA', 'LARANJA', 'MANGA', 'UVA', 'PERA', 'LIMÃO', 'MELÃO', 'KIWI', 'MORANGO', 'AMEIXA', 'FIGO', 'CEREJA', 'PÊSSEGO', 'GOIABA', 'ABACATE'] },
  { id: 'legumes', name: 'Legumes e verduras', icon: '🥕', words: ['CENOURA', 'ALFACE', 'TOMATE', 'CEBOLA', 'ALHO', 'ABÓBORA', 'ESPINAFRE', 'PEPINO', 'COUVE', 'BETERRABA', 'NABO', 'ERVILHA', 'BATATA', 'RABANETE', 'AIPO'] },
  { id: 'saudavel', name: 'Alimentação saudável', icon: '🥗', words: ['AVEIA', 'FEIJÃO', 'LENTILHA', 'ARROZ', 'OVO', 'IOGURTE', 'AZEITE', 'NOZES', 'AMÊNDOA', 'SEMENTES', 'PEIXE', 'FRUTA', 'SPIRULINA', 'GRÃO', 'SOPA'] },
  { id: 'natureza', name: 'Natureza', icon: '🌳', words: ['RIO', 'MAR', 'MONTANHA', 'FLORESTA', 'ÁRVORE', 'FLOR', 'FOLHA', 'PEDRA', 'AREIA', 'NUVEM', 'CHUVA', 'SOL', 'LUA', 'ESTRELA', 'VENTO', 'LAGO'] },
  { id: 'animais', name: 'Animais', icon: '🦒', words: ['GATO', 'CAVALO', 'VACA', 'LEÃO', 'TIGRE', 'ZEBRA', 'GIRAFA', 'MACACO', 'COELHO', 'TARTARUGA', 'BALEIA', 'GOLFINHO', 'CORUJA', 'PATO', 'ABELHA', 'FORMIGA'] },
  { id: 'bemestar', name: 'Bem-estar', icon: '🌿', words: ['SONO', 'CALMA', 'RESPIRAR', 'ÁGUA', 'PASSEIO', 'SORRISO', 'ABRAÇO', 'MÚSICA', 'LEITURA', 'SILÊNCIO', 'GRATIDÃO', 'DESCANSO', 'ALEGRIA', 'AMIGOS', 'FAMÍLIA'] },
  { id: 'cozinha', name: 'Cozinha', icon: '🍳', words: ['PANELA', 'FACA', 'GARFO', 'COLHER', 'PRATO', 'COPO', 'FORNO', 'FOGÃO', 'TIGELA', 'CHALEIRA', 'TOALHA', 'MESA', 'AVENTAL', 'RALADOR', 'PENEIRA'] },
  { id: 'corpo', name: 'Corpo humano', icon: '🫀', words: ['CORAÇÃO', 'PULMÃO', 'CÉREBRO', 'OSSO', 'MÚSCULO', 'PELE', 'OLHO', 'NARIZ', 'BOCA', 'MÃO', 'JOELHO', 'OMBRO', 'COTOVELO', 'FÍGADO', 'SANGUE'] },
  { id: 'movimento', name: 'Movimento', icon: '🏃', words: ['CORRER', 'NADAR', 'DANÇAR', 'SUBIR', 'CAMINHAR', 'PEDALAR', 'ALONGAR', 'REMAR', 'ESCALAR', 'FUTEBOL', 'BOXE', 'PILATES', 'AGACHAR', 'MARCHA', 'TREINO'] },
  { id: 'cores', name: 'Cores', icon: '🎨', words: ['AZUL', 'VERDE', 'AMARELO', 'VERMELHO', 'BRANCO', 'PRETO', 'ROXO', 'ROSA', 'LARANJA', 'CINZA', 'DOURADO', 'PRATEADO', 'BEGE', 'LILÁS', 'VIOLETA'] },
  { id: 'casa', name: 'Casa', icon: '🏠', words: ['SALA', 'QUARTO', 'COZINHA', 'JANELA', 'PORTA', 'ESCADA', 'TELHADO', 'PAREDE', 'CHÃO', 'SOFÁ', 'CAMA', 'ESPELHO', 'CORTINA', 'VARANDA', 'JARDIM'] },
  { id: 'temperos', name: 'Temperos e ervas', icon: '🌱', words: ['CANELA', 'GENGIBRE', 'AÇAFRÃO', 'ORÉGANO', 'HORTELÃ', 'MANJERICÃO', 'SALSA', 'COENTRO', 'CRAVO', 'PIMENTA', 'LOURO', 'ALECRIM', 'TOMILHO', 'BAUNILHA', 'SAL'] },
  { id: 'oceano', name: 'Oceano', icon: '🌊', words: ['ONDA', 'PRAIA', 'CONCHA', 'CORAL', 'ALGA', 'PEIXE', 'POLVO', 'BALEIA', 'CARANGUEJO', 'MARÉ', 'AREIA', 'BARCO', 'FAROL', 'ILHA', 'GAIVOTA'] },
  { id: 'profissoes', name: 'Profissões', icon: '👩‍⚕️', words: ['MÉDICO', 'PROFESSOR', 'PADEIRO', 'PINTOR', 'CARTEIRO', 'BOMBEIRO', 'PILOTO', 'JUIZ', 'ATOR', 'CANTOR', 'DENTISTA', 'ADVOGADO', 'COZINHEIRO', 'AGRICULTOR', 'ENFERMEIRO'] },
  { id: 'musica', name: 'Instrumentos musicais', icon: '🎻', words: ['PIANO', 'VIOLINO', 'GUITARRA', 'FLAUTA', 'TAMBOR', 'HARPA', 'TROMPETE', 'BATERIA', 'SAXOFONE', 'ÓRGÃO', 'ACORDEÃO', 'VIOLONCELO', 'CLARINETE', 'TRIÂNGULO', 'PANDEIRO'] },
];

/** Na grelha: maiúsculas sem acentos nem cedilha (MAÇÃ → MACA). */
export const plain = (w: string) => w.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z]/g, '');

/** As 8 direções (linha, coluna). */
export const DIRS = {
  dir: [0, 1], baixo: [1, 0], diagBaixo: [1, 1], diagCima: [-1, 1],
  esq: [0, -1], cima: [-1, 0], diagBaixoEsq: [1, -1], diagCimaEsq: [-1, -1],
} as const;
type DirKey = keyof typeof DIRS;

const lerp = (a: number, b: number, d: number) => a + ((b - a) * (Math.min(LEVELS, Math.max(1, d)) - 1)) / (LEVELS - 1);

export function palavrasParams(d: number, t: Tier = 'iniciante') {
  if (t === 'medio')
    return {
      size: Math.round(lerp(9, 11, d)),
      words: Math.round(lerp(6, 9, d)),
      dirs: (d <= 15 ? ['dir', 'baixo', 'diagBaixo', 'diagCima'] : ['dir', 'baixo', 'diagBaixo', 'diagCima', 'esq', 'cima']) as DirKey[],
      /** a lista fica à vista durante este tempo; depois esconde-se */
      memorizeMs: Math.round(lerp(20_000, 12_000, d)),
      /** mostra o número de letras das palavras escondidas */
      showLengths: true,
    };
  if (t === 'dificil')
    return {
      size: Math.round(lerp(11, 12, d)),
      words: Math.round(lerp(8, 11, d)),
      dirs: Object.keys(DIRS) as DirKey[],
      memorizeMs: Math.round(lerp(16_000, 9_000, d)),
      showLengths: false,
    };
  return {
    size: Math.round(lerp(7, 10, d)),
    words: Math.round(lerp(4, 8, d)),
    dirs: (d <= 10 ? ['dir', 'baixo'] : d <= 20 ? ['dir', 'baixo', 'diagBaixo'] : ['dir', 'baixo', 'diagBaixo', 'diagCima']) as DirKey[],
    memorizeMs: 0,
    showLengths: true,
  };
}

/** Tema de cada fase: vai rodando, e cada nível começa num tema diferente. */
export function themeFor(level: number, t: Tier = 'iniciante'): Theme {
  const off = t === 'medio' ? 5 : t === 'dificil' ? 10 : 0;
  return THEMES[(level - 1 + off) % THEMES.length];
}

export interface Placed { word: string; text: string; cells: number[] }
export interface Puzzle { size: number; grid: string[]; placed: Placed[]; theme: Theme }

/** letras de enchimento, com pesos próximos dos do português */
const FILL = 'AAAAAEEEEOOOOIIISSSRRRNNDDMMUUTTCCLLPPVGHQBFZJX';

/** Monta a grelha de uma fase (gerador aleatório injetável para os testes). */
export function makePuzzle(level: number, d: number, rnd: () => number = Math.random, t: Tier = 'iniciante'): Puzzle {
  const p = palavrasParams(d, t);
  const theme = themeFor(level, t);
  const pool = theme.words.filter((w) => plain(w).length <= p.size);
  const want = Math.min(p.words, pool.length);
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rnd() * xs.length) % xs.length];

  for (let attempt = 0; attempt < 60; attempt++) {
    // baralhar e preferir palavras mais compridas primeiro (cabem melhor numa grelha vazia)
    const shuffled = [...pool];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const chosen = shuffled.slice(0, want).sort((a, b) => plain(b).length - plain(a).length);
    const grid: string[] = Array(p.size * p.size).fill('');
    const placed: Placed[] = [];
    let ok = true;
    for (const word of chosen) {
      const text = plain(word);
      let done = false;
      for (let tries = 0; tries < 300 && !done; tries++) {
        const [dr, dc] = DIRS[pick(p.dirs)];
        const r0 = Math.floor(rnd() * p.size);
        const c0 = Math.floor(rnd() * p.size);
        const rEnd = r0 + dr * (text.length - 1);
        const cEnd = c0 + dc * (text.length - 1);
        if (rEnd < 0 || rEnd >= p.size || cEnd < 0 || cEnd >= p.size) continue;
        const cells = Array.from({ length: text.length }, (_, i) => (r0 + dr * i) * p.size + (c0 + dc * i));
        if (!cells.every((c, i) => grid[c] === '' || grid[c] === text[i])) continue;
        // não tapar por completo outra palavra já posta
        if (placed.some((q) => q.cells.every((c) => cells.includes(c)))) continue;
        cells.forEach((c, i) => (grid[c] = text[i]));
        placed.push({ word, text, cells });
        done = true;
      }
      if (!done) { ok = false; break; }
    }
    if (!ok) continue;
    for (let i = 0; i < grid.length; i++) if (!grid[i]) grid[i] = pick(FILL.split(''));
    // evitar que uma palavra apareça duas vezes por acaso (confundiria a pessoa)
    if (placed.some((q) => countOccurrences(grid, p.size, q.text) > 1)) continue;
    return { size: p.size, grid, placed, theme };
  }
  // em último caso (muito raro): menos uma palavra
  return makePuzzleFallback(level, d, rnd, t, want - 1);
}

function makePuzzleFallback(level: number, d: number, rnd: () => number, t: Tier, n: number): Puzzle {
  const p = palavrasParams(d, t);
  const theme = themeFor(level, t);
  const text = (w: string) => plain(w);
  const words = theme.words.filter((w) => text(w).length <= p.size).slice(0, Math.max(1, n));
  const grid: string[] = Array(p.size * p.size).fill('');
  const placed: Placed[] = [];
  // uma palavra por linha, da esquerda para a direita
  words.slice(0, p.size).forEach((w, r) => {
    const s = text(w);
    const cells = Array.from({ length: s.length }, (_, i) => r * p.size + i);
    cells.forEach((c, i) => (grid[c] = s[i]));
    placed.push({ word: w, text: s, cells });
  });
  for (let i = 0; i < grid.length; i++) if (!grid[i]) grid[i] = FILL[Math.floor(rnd() * FILL.length) % FILL.length];
  return { size: p.size, grid, placed, theme };
}

/** Quantas vezes o texto aparece na grelha (em qualquer das 8 direções). */
export function countOccurrences(grid: string[], size: number, text: string): number {
  let n = 0;
  for (let r = 0; r < size; r++)
    for (let c = 0; c < size; c++)
      for (const [dr, dc] of Object.values(DIRS)) {
        let i = 0;
        while (i < text.length) {
          const rr = r + dr * i, cc = c + dc * i;
          if (rr < 0 || rr >= size || cc < 0 || cc >= size || grid[rr * size + cc] !== text[i]) break;
          i++;
        }
        if (i === text.length) n++;
      }
  // um palíndromo conta duas vezes no mesmo sítio; não acontece com as palavras dos temas
  return n;
}

/** Células em linha reta entre duas células (horizontal, vertical ou diagonal); null se não estiverem alinhadas. */
export function lineCells(size: number, a: number, b: number): number[] | null {
  const r1 = Math.floor(a / size), c1 = a % size, r2 = Math.floor(b / size), c2 = b % size;
  const dr = Math.sign(r2 - r1), dc = Math.sign(c2 - c1);
  const len = Math.max(Math.abs(r2 - r1), Math.abs(c2 - c1));
  if (!(r1 === r2 || c1 === c2 || Math.abs(r2 - r1) === Math.abs(c2 - c1))) return null;
  return Array.from({ length: len + 1 }, (_, i) => (r1 + dr * i) * size + (c1 + dc * i));
}

/** A seleção corresponde a uma palavra ainda por encontrar? (aceita nos dois sentidos) */
export function matchSelection(pz: Puzzle, cells: number[], found: Set<string>): Placed | null {
  const key = (xs: number[]) => xs.join(',');
  const sel = key(cells), rev = key([...cells].reverse());
  return pz.placed.find((q) => !found.has(q.word) && (key(q.cells) === sel || key(q.cells) === rev)) ?? null;
}

/**
 * Estrelas. Iniciante: pelo tempo (cerca de 15 s por palavra para as 3 estrelas).
 * Médio e Difícil: pelas vezes que voltou a ver a lista (nenhuma = 3).
 */
export function palavrasStars(t: Tier, words: number, ms: number, peeks: number) {
  if (t !== 'iniciante') return peeks === 0 ? 3 : peeks === 1 ? 2 : 1;
  const target = words * 15_000;
  return ms <= target ? 3 : ms <= target * 2 ? 2 : 1;
}

/**
 * Tocar letra a letra: junta a letra ao caminho se for vizinha da última e seguir
 * a mesma direção. Tocar outra vez na última letra apaga-a; uma letra fora do
 * caminho começa uma palavra nova.
 */
export function tapPath(size: number, path: number[], c: number): number[] {
  if (!path.length) return [c];
  const last = path[path.length - 1];
  if (c === last) return path.slice(0, -1);
  const dr = Math.floor(c / size) - Math.floor(last / size), dc = (c % size) - (last % size);
  const neighbour = Math.abs(dr) <= 1 && Math.abs(dc) <= 1;
  if (!neighbour || path.includes(c)) return [c];
  if (path.length === 1) return [...path, c];
  const step = last - path[path.length - 2];
  return c - last === step ? [...path, c] : [c];
}

/** O caminho tocado é uma palavra ainda por encontrar? (nos dois sentidos) */
export const matchPath = (pz: Puzzle, path: number[], found: Set<string>) => (path.length >= 2 ? matchSelection(pz, path, found) : null);

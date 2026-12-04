/**
 * Converte os textos do e-book para português do Brasil com o mesmo conversor da app
 * e depois aplica termos de cozinha próprios do Brasil.
 * Uso: npx tsx docs/ebook/convert.ts entrada.json saida.json
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { convertText } from '../../src/i18n/locale';

/** Termos de cozinha (Portugal → Brasil), aplicados depois do conversor da app. As expressões longas primeiro. */
const KITCHEN: [RegExp, string][] = [
  [/Papas de aveia de véspera/g, 'Aveia dormida (overnight oats)'],
  [/papas de aveia/gi, 'mingau de aveia'],
  [/bolacha tipo Maria/g, 'biscoito maisena'],
  [/manteiga de amendoim/g, 'pasta de amendoim'],
  [/manteiga de amêndoa/g, 'pasta de amêndoa'],
  [/xarope de ácer/g, 'xarope de bordo'],
  [/molho de soja/g, 'shoyu'],
  [/pão de fermentação lenta/g, 'pão de fermentação natural'],
  [/escalfados/g, 'pochê'],
  [/queijo creme/g, 'cream cheese'],
  [/frutos vermelhos/g, 'frutas vermelhas'],
  [/Frutos vermelhos/g, 'Frutas vermelhas'],
  [/cebolinho/g, 'cebolinha'],
  [/coentros/g, 'coentro'],
  [/Coentros/g, 'Coentro'],
  [/\baipo\b/g, 'salsão'],
  [/\bpimento verde\b/g, 'pimentão verde'],
  [/\bpimento\b/g, 'pimentão'],
  [/flocos de malagueta/g, 'pimenta calabresa'],
  [/Húmus/g, 'Homus'],
  [/postas de salmão/g, 'filés de salmão'],
  [/película/g, 'filme plástico'],
  [/formas? de gelado/g, 'forminhas de picolé'],
  [/Gelados de manga/g, 'Picolés de manga'],
  [/Gelado instantâneo/g, 'Sorvete instantâneo'],
  [/textura de gelado/g, 'textura de sorvete'],
  [/6 gelados/g, '6 picolés'],
  [/Batido de/g, 'Vitamina de'],
  [/Batido cremoso de/g, 'Vitamina cremosa de'],
  [/Batido pós-treino/g, 'Vitamina pós-treino'],
  [/\bliquidificadora\b/g, 'liquidificador'],
  [/\bna liquidificador\b/g, 'no liquidificador'],
  [/vara de arames/g, 'fouet'],
  [/\btosta(s)?\b/g, 'torrada$1'],
  [/\bTosta\b/g, 'Torrada'],
  [/\bmassa curta\b/g, 'macarrão curto'],
  [/Salada fria de massa/g, 'Salada fria de macarrão'],
  [/à massa já escorrida/g, 'ao macarrão já escorrido'],
  [/Envolva na massa já escorrida/g, 'Envolva no macarrão já escorrido'],
  [/Misture a massa fria/g, 'Misture o macarrão frio'],
  [/à massa no prato/g, 'ao macarrão no prato'],
  [/\bcoza\b/g, 'cozinhe'],
  [/\bCoza\b/g, 'Cozinhe'],
  [/\bCalque\b/g, 'Pressione'],
  [/\blume\b/g, 'fogo'],
  [/\btaça(s)?\b/g, 'tigela$1'],
  [/\bTaça(s)?\b/g, 'Tigela$1'],
  [/\buma tigela grande\b/g, 'uma tigela grande'],
  [/raspa de 1 limão/g, 'raspas de 1 limão'],
  [/\bfiambre\b/g, 'presunto'],
  [/\bmozarela\b/g, 'muçarela'],
  [/\bchocolate negro\b/g, 'chocolate amargo'],
  [/\bpepitas de chocolate\b/g, 'gotas de chocolate'],
  [/\bsementes de sésamo\b/g, 'gergelim'],
  [/\bsésamo\b/g, 'gergelim'],
  [/\bóleo de gergelim\b/g, 'óleo de gergelim'],
  [/\bpeito de peru\b/g, 'peito de peru'],
  [/\bfrigideira antiaderente\b/g, 'frigideira antiaderente'],
  [/Latte verde sorvete/g, 'Latte verde gelado'],
  [/frutas vermelhas congelados/g, 'frutas vermelhas congeladas'],
  [/\buma fouet\b/g, 'um fouet'],
  [/\bDeite\b/g, 'Despeje'],
  [/\bdeite\b/g, 'despeje'],
  [/Sorvetes de manga/g, 'Picolés de manga'],
  [/6 sorvetes/g, '6 picolés'],
  [/meia forma de sorvete/g, 'meia forminha de picolé'],
  [/formas de sorvete/g, 'forminhas de picolé'],
  // a app troca "guardar" por "salvar" (ficheiros); na cozinha, no Brasil, guarda-se
  [/\bsalvar\b/g, 'guardar'],
  [/\bsalve\b/g, 'guarde'],
  [/\bSalve\b/g, 'Guarde'],
  [/Como salvar/g, 'Como guardar'],
  [/a Spirulina guardar a cor/g, 'a Spirulina manter a cor'],
  [/O calor tira-lhe a cor viva/g, 'O calor tira a cor viva dela'],
  [/\bCitrinos\b/g, 'Frutas cítricas'],
  [/\bhomogéneo\b/g, 'homogêneo'],
  [/Flocos de malagueta/g, 'Pimenta calabresa'],
  [/\bhúmidas\b/g, 'úmidas'],
  [/deixe-as arrefecer/g, 'deixe esfriar'],
  [/deixe arrefecer/g, 'deixe esfriar'],
  [/Deixe arrefecer/g, 'Deixe esfriar'],
  [/\barrefecer\b/g, 'esfriar'],
  [/num tabuleiro forrado/g, 'numa assadeira forrada'],
  [/\btabuleiro\b/g, 'assadeira'],
  [/levar na mala/g, 'levar na bolsa'],
  [/Espremer o pepino/g, 'Espremer bem o pepino'],
  [/deixe-o descansar tapado/g, 'deixe descansar tampado'],
  [/100 g de biscoito tipo Maria triturada/g, '100 g de biscoito maisena triturado'],
  [/biscoito tipo Maria/g, 'biscoito maisena'],
  [/Misture a biscoito/g, 'Misture o biscoito'],
  [/manteiga derretida e fria/g, 'manteiga derretida e fria'],
  [/Tigelas, papas e torradas/g, 'Tigelas, mingaus e torradas'],
  [/Na liquidificador, ponha-a no fim/g, 'No liquidificador, coloque no fim'],
  [/\bNa liquidificador\b/g, 'No liquidificador'],
  [/a Spirulina dá-lhe um verde/g, 'a Spirulina dá um verde'],
  [/passe-as pelo/g, 'passe pelo'],
  [/passe-as por/g, 'passe no'],
  [/\bum assadeira\b/g, 'uma assadeira'],
  [/até às bordas/g, 'até as bordas'],
  [/envolva na massa já escorrida, no prato/g, 'misture ao macarrão já escorrido, no prato'],
  [/\bpauzinhos\b/g, 'palitos'],
  [/\bcongelador\b/g, 'freezer'],
  [/\bcom casca\b/g, 'com casca'],
  [/Leve as receitas consigo/g, 'Leve as receitas com você'],
];

/** \b do JavaScript só conhece letras sem acento: troca-o por uma fronteira de palavra com acentos. */
const B = '(?:(?<!\\p{L})(?=\\p{L})|(?<=\\p{L})(?!\\p{L}))';
const uni = (re: RegExp) => new RegExp(re.source.replaceAll('\\b', B), `${re.flags}u`);
const rep = (s: string, re: RegExp, to: string) => s.replace(uni(re), to);

const apply = (s: string) => {
  let out = convertText(s, 'pt-BR');
  for (const [re, to] of KITCHEN) out = rep(out, re, to);
  // "limão" depois de converter "lima": artigos e concordâncias simples
  // lima (Portugal) = limão (taiti, no Brasil), com o artigo no masculino
  for (const [re, to] of [[/\bA lima\b/g, 'O limão'], [/\ba lima\b/g, 'o limão'], [/\bda lima\b/g, 'do limão'], [/\bna lima\b/g, 'no limão'], [/\blimas\b/g, 'limões'], [/\blima\b/g, 'limão'], [/\bLima\b/g, 'Limão']] as [RegExp, string][]) out = rep(out, re, to);
  return out;
};

const walk = (v: unknown): unknown => (typeof v === 'string' ? apply(v) : Array.isArray(v) ? v.map(walk) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'art' || k === 'hue' || k === 'id' || k === 's' ? x : walk(x)])) : v);

const [, , inp, out] = process.argv;
writeFileSync(out, JSON.stringify(walk(JSON.parse(readFileSync(inp, 'utf8'))), null, 1));

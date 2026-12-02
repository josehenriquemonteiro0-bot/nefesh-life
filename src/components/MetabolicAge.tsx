import { useState } from 'react';
import type { Nav } from '../App';
import { shortDate, todayKey } from '../domain/dates';
import { checkInput, metabolicAge, rangeOf, type MetaInput, type MetaResult } from '../domain/metabolicAge';
import { useStore } from '../state/store';

/** Pedido de outro ecrã (atalho no Início, Descobrir): abre o teste assim que o Corpo abrir. */
let wantTest = false;
export const requestMetaTest = () => { wantTest = true; };

const LEVEL_TEXT: Record<MetaResult['level'], string> = {
  'muito acima': 'A sua forma física está muito acima da média saudável da sua idade.',
  acima: 'A sua forma física está acima da média saudável da sua idade.',
  'na média': 'A sua forma física está na média saudável da sua idade.',
  abaixo: 'A sua forma física está abaixo da média saudável da sua idade. A boa notícia: é dos números que mais depressa melhoram.',
  'muito abaixo': 'A sua forma física está bem abaixo da média saudável da sua idade. A boa notícia: é dos números que mais depressa melhoram, e cada passo conta.',
};

/** Cartão no Corpo: convite ao teste ou o último resultado e a evolução. */
export function MetabolicAgeCard({ go }: { go?: Nav }) {
  const { S } = useStore();
  const [open, setOpen] = useState(() => { const w = wantTest; wantTest = false; return w; });
  const hist = S.metaAge ?? [];
  const last = hist[hist.length - 1];
  const first = hist[0];
  const days = last ? Math.floor((Date.now() - new Date(`${last.date}T12:00:00`).getTime()) / 864e5) : 0;
  return (
    <section className="card meta-card">
      {open && <MetabolicAgeSheet go={go} onClose={() => setOpen(false)} />}
      {last ? (
        <>
          <p className="small gold" style={{ margin: 0, fontWeight: 700 }}>🧬 Idade metabólica</p>
          <div className="row" style={{ alignItems: 'baseline', justifyContent: 'flex-start', gap: 10 }}>
            <b className="meta-num">{rangeOf(last.metaAge)[0]}–{rangeOf(last.metaAge)[1]}</b>
            <span className="small">anos · tem {last.age}</span>
          </div>
          <p className="small mute" style={{ margin: 0 }}>
            Teste de {shortDate(last.date)}
            {hist.length > 1 && first ? ` · ${last.metaAge - first.metaAge <= 0 ? '' : '+'}${last.metaAge - first.metaAge} ${Math.abs(last.metaAge - first.metaAge) === 1 ? 'ano' : 'anos'} desde ${shortDate(first.date)}` : ''}
          </p>
          <button className="btn sm" style={{ marginTop: 8 }} onClick={() => setOpen(true)}>{days >= 28 ? 'Refazer o teste (já passou um mês)' : 'Refazer o teste'}</button>
        </>
      ) : (
        <>
          <h2 style={{ margin: 0 }}>🧬 Calcule a sua idade metabólica</h2>
          <p className="small mute" style={{ margin: '4px 0 8px' }}>2 minutos: cintura, batimentos em repouso e exercício. Descubra a idade do seu corpo e o que mais a faria baixar.</p>
          <button className="btn sm" onClick={() => setOpen(true)}>Fazer o teste</button>
        </>
      )}
    </section>
  );
}

function Chips<T extends number | string>({ value, options, onPick }: { value: T | undefined; options: [T, string][]; onPick: (v: T) => void }) {
  return <div className="chips">{options.map(([v, l]) => <button key={String(v)} className={`chip sm ${value === v ? 'on' : ''}`} aria-pressed={value === v} onClick={() => onPick(v)}>{l}</button>)}</div>;
}

/** O teste: medidas (já preenchidas com o que a app tem), três perguntas sobre exercício e o resultado. */
export function MetabolicAgeSheet({ onClose, go }: { onClose: () => void; go?: Nav }) {
  const { S, update, toast } = useStore();
  const body = [...(S.bodyLog ?? [])].sort((a, b) => a.date.localeCompare(b.date));
  const lastWaist = [...body].reverse().find((e) => e.cintura)?.cintura;
  const lastFc = [...body].reverse().find((e) => e.fc)?.fc;
  const prev = S.metaAge?.[S.metaAge.length - 1]?.inputs;
  const [x, setX] = useState<Partial<MetaInput>>(() => ({
    sex: (S.ans?.sexo === 'f' || S.ans?.sexo === 'm' ? S.ans.sexo : prev?.sex) as MetaInput['sex'] | undefined,
    age: (Number(S.ans?.idade) || undefined) ?? prev?.age,
    height: S.ans?.altura ?? prev?.height ?? null,
    waist: lastWaist ?? prev?.waist,
    rhr: lastFc ?? prev?.rhr,
    freq: prev?.freq, intensity: prev?.intensity, duration: prev?.duration,
  }));
  const [beta, setBeta] = useState(false);
  const [err, setErr] = useState('');
  const [res, setRes] = useState<MetaResult | null>(null);
  const set = (p: Partial<MetaInput>) => setX((c) => ({ ...c, ...p }));
  const num = (v: string) => { const n = Number(v.replace(',', '.')); return v.trim() && Number.isFinite(n) ? n : undefined; };
  const calc = () => {
    const e = checkInput(x);
    if (e) { setErr(e); return; }
    setErr('');
    const r = metabolicAge(x as MetaInput);
    setRes(r);
    const day = todayKey();
    update((d) => {
      const list = (d.metaAge ?? []).filter((h) => h.date !== day);
      d.metaAge = [...list, { date: day, age: x.age!, metaAge: r.metaAge, vo2: r.vo2, inputs: x as MetaInput }].slice(-24);
      // a cintura medida no teste também fica no registo do corpo
      if (x.waist && x.waist !== lastWaist) {
        const log = d.bodyLog ?? [];
        const same = log.find((b) => b.date === day);
        if (same) same.cintura = x.waist;
        else d.bodyLog = [...log, { date: day, cintura: x.waist }];
      }
    });
  };
  const prevRes = (S.metaAge ?? []).filter((h) => h.date !== todayKey()).slice(-1)[0];
  return (
    <div className="breath-overlay month meta-sheet" role="dialog" aria-label="Idade metabólica">
      <button className="link small inline meta-close" onClick={onClose} aria-label="Fechar">✕ Fechar</button>
      {!res ? (
        <>
          <h1 style={{ margin: 0 }}>🧬 Idade metabólica</h1>
          <p className="small" style={{ margin: 0, opacity: 0.85 }}>Pelo método do estudo HUNT (Universidade Norueguesa de Ciência e Tecnologia), que estima a sua capacidade aeróbica sem teste de esforço e a compara com a de pessoas saudáveis de cada idade.</p>
          <div className="meta-form">
            <p className="small lbl">Sexo</p>
            <Chips value={x.sex} options={[['f', 'Mulher'], ['m', 'Homem']]} onPick={(v) => set({ sex: v as MetaInput['sex'] })} />
            <div className="meta-grid">
              <label className="small">Idade<input className="field sm" inputMode="numeric" value={x.age ?? ''} onChange={(e) => set({ age: num(e.target.value) })} placeholder="anos" /></label>
              <label className="small">Altura<input className="field sm" inputMode="numeric" value={x.height ?? ''} onChange={(e) => set({ height: num(e.target.value) ?? null })} placeholder="cm" /></label>
              <label className="small">Cintura<input className="field sm" inputMode="decimal" value={x.waist ?? ''} onChange={(e) => set({ waist: num(e.target.value) })} placeholder="cm" /></label>
            </div>
            <p className="small mute" style={{ margin: '4px 0 0' }}>📏 Cintura: fita à altura do umbigo, sem apertar, no fim de uma expiração normal.</p>
            <label className="small" style={{ display: 'block', marginTop: 10 }}>Batimentos por minuto em repouso
              <input className="field sm" inputMode="numeric" value={x.rhr ?? ''} onChange={(e) => set({ rhr: num(e.target.value) })} placeholder="ex.: 68" style={{ maxWidth: 140, marginLeft: 8 }} />
            </label>
            <p className="small mute" style={{ margin: '4px 0 0' }}>❤️ Sentado há 5 minutos, conte as pulsações no pulso durante 30 segundos e multiplique por 2. Ou use o valor do seu relógio (frequência cardíaca em repouso).</p>
            <label className="check" style={{ marginTop: 8 }}><input type="checkbox" checked={beta} onChange={(e) => setBeta(e.target.checked)} /><span className="small">Tomo medicação que baixa os batimentos (por exemplo, betabloqueadores)</span></label>
            <p className="small lbl" style={{ marginTop: 14 }}>Quantas vezes por semana faz exercício?</p>
            <Chips value={x.freq} options={[[0, 'Nunca'], [1, 'Menos de 1×'], [2, '1×'], [3, '2–3×'], [4, 'Quase todos os dias']]} onPick={(v) => set({ freq: v as MetaInput['freq'] })} />
            <p className="small lbl" style={{ marginTop: 12 }}>Com que intensidade?</p>
            <Chips value={x.intensity} options={[[1, 'Com calma, sem ficar ofegante'], [2, 'Até ficar ofegante e suado'], [3, 'Quase até à exaustão']]} onPick={(v) => set({ intensity: v as MetaInput['intensity'] })} />
            <p className="small lbl" style={{ marginTop: 12 }}>Quanto tempo de cada vez?</p>
            <Chips value={x.duration} options={[[0, 'Menos de 15 min'], [1, '15 a 29 min'], [2, '30 a 60 min'], [3, 'Mais de 1 hora']]} onPick={(v) => set({ duration: v as MetaInput['duration'] })} />
          </div>
          {err && <p className="small warn-t" style={{ margin: 0 }}>{err}</p>}
          <button className="btn" onClick={calc}>Calcular</button>
          <p className="small" style={{ margin: 0, opacity: 0.7 }}>É uma estimativa, não um diagnóstico. O cálculo é feito neste telemóvel.</p>
        </>
      ) : (
        <>
          <p className="small gold" style={{ margin: 0, fontWeight: 700 }}>A sua idade metabólica estimada</p>
          <div className="meta-big">{res.range[0]}<small> a </small>{res.range[1]}<small> anos</small></div>
          <p style={{ margin: 0 }}>Tem <b>{x.age}</b> anos · {res.diff === 0 ? 'igual à sua idade' : res.diff < 0 ? <b className="neon">cerca de {-res.diff} {res.diff === -1 ? 'ano' : 'anos'} mais novo(a)</b> : <b>cerca de {res.diff} {res.diff === 1 ? 'ano' : 'anos'} acima</b>}</p>
          {prevRes && <p className="small" style={{ margin: 0 }}>No teste de {shortDate(prevRes.date)}: {rangeOf(prevRes.metaAge)[0]} a {rangeOf(prevRes.metaAge)[1]} anos ({res.metaAge - prevRes.metaAge <= 0 ? `${res.metaAge - prevRes.metaAge}` : `+${res.metaAge - prevRes.metaAge}`})</p>}
          <p className="small" style={{ margin: 0, opacity: 0.9 }}>{LEVEL_TEXT[res.level]}</p>
          <div className="month-grid">
            <div><b>{String(res.vo2).replace('.', ',')}</b><span>capacidade aeróbica estimada (mL/kg/min)</span></div>
            <div><b>{res.whtr !== null ? String(res.whtr).replace('.', ',') : '—'}</b><span>cintura ÷ altura {res.whtr !== null ? (res.whtr >= 0.5 ? '(acima de 0,5: a vigiar)' : '(abaixo de 0,5: bom)') : ''}</span></div>
          </div>
          {res.gains.length > 0 && (
            <div className="meta-gains">
              <p className="small" style={{ margin: '0 0 6px', fontWeight: 700 }}>O que mais baixaria o seu número</p>
              {res.gains.map((g) => (
                <button key={g.id} className="meta-gain" onClick={() => { onClose(); go?.(g.id === 'atividade' ? 'treino' : g.id === 'cintura' ? 'nutri' : 'mente'); }}>
                  <span className="small">{g.text}</span>
                  <b className="neon">−{String(g.years).replace('.', ',')} {g.years === 1 ? 'ano' : 'anos'}</b>
                </button>
              ))}
            </div>
          )}
          {beta && <p className="small warn-t" style={{ margin: 0 }}>Como toma medicação que baixa os batimentos, este resultado é menos fiável: fale com o seu médico antes de mudar o exercício.</p>}
          <p className="small" style={{ margin: 0, opacity: 0.75 }}>Uma estimativa, não um diagnóstico: por isso mostramos uma faixa de 5 anos. O mais útil é comparar com o seu próprio resultado: refaça o teste daqui a um mês.</p>
          <details className="small meta-study">
            <summary>Em que estudo se baseia</summary>
            <p>Método do <b>estudo HUNT</b> (Universidade Norueguesa de Ciência e Tecnologia, NTNU), um dos maiores estudos de saúde da população do mundo.</p>
            <p>1. A capacidade aeróbica é estimada sem teste de esforço, a partir da idade, do sexo, da cintura, dos batimentos em repouso e da atividade física. A equação foi criada e validada com medições diretas em cerca de 4.600 adultos: Nes BM et al., <i>Medicine &amp; Science in Sports &amp; Exercise</i>, 2011.</p>
            <p>2. A idade metabólica é a idade em que a média das pessoas saudáveis do mesmo sexo tem essa capacidade, segundo as medições do HUNT 3 em 3.816 adultos dos 20 aos 90 anos: Loe H et al., <i>PLoS ONE</i>, 2013.</p>
            <p>A capacidade aeróbica é um dos indicadores mais fortes de saúde do coração e de longevidade. A referência são pessoas saudáveis da Noruega; o resultado é menos fiável abaixo dos 20 e acima dos 80 anos, em atletas de alto rendimento e em quem toma medicação que baixa os batimentos.</p>
          </details>
          <div className="row" style={{ gap: 8, justifyContent: 'center' }}>
            <button className="btn" onClick={() => { toast('Resultado guardado no Corpo. Refaça daqui a um mês. 🧬'); onClose(); }}>Guardar</button>
            <button className="btn ghost" onClick={() => setRes(null)}>Mudar respostas</button>
          </div>
        </>
      )}
    </div>
  );
}

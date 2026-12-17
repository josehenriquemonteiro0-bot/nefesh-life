import { useEffect, useRef, useState } from 'react';
import {
  DAILY_MS, FREE_LEVELS, GAMES, LEVELS, PAUSE_MS, TARGET,
  attnOf, attnSummary, difficulty, focoParams, focoStars, focoStims, leftTodayMin, limitReached, needsPremium,
  nextLevel, paresDeck, paresParams, paresStars, recordResult, seqParams, seqStars, seqSteps, starsOf, streakMs, unlocked,
  TIERS, tierFor, trackOf, type GameId, type Shape, type Stim, type Tier,
} from '../domain/attention';
import { canAccess } from '../domain/features';
import { notePremiumUse } from '../domain/analytics';
import { techniqueOf } from '../domain/mind';
import { useStore } from '../state/store';
import { openPaywall } from './Paywall';
import { BreathSession } from './BreathSession';
import { WordSearchGame } from './WordSearch';

/** minutos seguidos nesta sessão (em memória: recomeça ao fim de 5 min sem jogar) */
let streak = { ms: 0, last: 0 };
let pauseShown = false;

const passed30 = (a: ReturnType<typeof attnOf>, k: ReturnType<typeof trackOf>) => starsOf(a, k, LEVELS) > 0;

const Stars = ({ n }: { n: number }) => (
  <span className="attn-stars" aria-label={`${n} de 3 estrelas`}>{[1, 2, 3].map((i) => <span key={i} className={i <= n ? 'on' : ''}>★</span>)}</span>
);

/** Cartão da Mente: progresso dos exercícios e o botão para treinar. */
export function AttentionCard() {
  const { S, todayLog } = useStore();
  const [open, setOpen] = useState(false);
  const sum = attnSummary(attnOf(S));
  const left = leftTodayMin(todayLog);
  return (
    <section className="card">
      {open && <AttentionHub onClose={() => setOpen(false)} />}
      <div className="row">
        <h2 style={{ margin: 0 }}>Exercícios de atenção</h2>
        {sum.stars > 0 && <span className="small neon">{sum.stars} ★</span>}
      </div>
      <p className="small mute" style={{ margin: '4px 0 10px' }}>Treine a atenção e a memória em fases curtas, que ficam mais difíceis à medida que evolui.</p>
      <div className="attn-list">
        {sum.games.map((g) => (
          <div key={g.id} className="attn-row">
            <span className="attn-ic" aria-hidden>{g.icon}</span>
            <div style={{ flex: 1 }}>
              <b>{g.name}</b>
              <div className="small mute">{g.passed ? `${g.tierName} · fase ${Math.min(LEVELS, g.passed + 1)} de ${LEVELS}` : g.trains}</div>
            </div>
          </div>
        ))}
      </div>
      <div className="row" style={{ marginTop: 10 }}>
        <span className="small mute">{left > 0 ? `Hoje: ${left} min disponíveis` : 'Por hoje chega: volte amanhã'}</span>
        <button className="btn sm" onClick={() => setOpen(true)}>{sum.stars ? 'Continuar' : 'Começar'}</button>
      </div>
    </section>
  );
}

type View = { k: 'mapa' } | { k: 'jogo'; level: number; key: number } | { k: 'fim'; level: number; stars: number } | { k: 'pausa' } | { k: 'limite' } | { k: 'respirar' };

/** Ecrã inteiro: escolher o exercício, o mapa das fases, jogar e o resultado. */
export function AttentionHub({ onClose }: { onClose: () => void }) {
  const { S, update, updateToday, todayLog, toast } = useStore();
  const a = attnOf(S);
  const [game, setGame] = useState<GameId>(() => GAMES.find((g) => nextLevel(a, trackOf(g.id, tierFor(a, g.id))) > 1)?.id ?? 'sequencia');
  const tier = tierFor(a, game);
  const k = trackOf(game, tier);
  const setTier = (t: Tier) => update((d) => { const x = attnOf(d); d.attn = { ...x, tier: { ...(x.tier ?? {}), [game]: t } }; });
  const [view, setView] = useState<View>(() => (limitReached(todayLog) ? { k: 'limite' } : { k: 'mapa' }));
  const started = useRef<number | null>(null);
  const full = canAccess(S, 'atencao');
  const info = GAMES.find((g) => g.id === game)!;

  /** soma o tempo jogado (no máximo 4 min por fase, 8 no Caça-palavras, para não contar o telemóvel pousado) */
  const addTime = () => {
    if (started.current === null) return 0;
    const ms = Math.min((game === 'palavras' ? 8 : 4) * 60_000, Date.now() - started.current);
    started.current = null;
    const prevStreak = streak.ms;
    streak = streakMs(streak, Date.now(), ms);
    if (streak.ms < prevStreak) pauseShown = false;
    updateToday((d) => { d.attnMs = (d.attnMs ?? 0) + ms; d.attnN = (d.attnN ?? 0) + 1; });
    return ms;
  };
  // ao fechar a meio de uma fase, o tempo também conta
  useEffect(() => () => { addTime(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const play = (level: number) => {
    if (limitReached(todayLog)) return setView({ k: 'limite' });
    if (!unlocked(a, k, level)) return toast(`Passe a fase ${level - 1} para abrir esta.`);
    if (needsPremium(level, tier) && !full) return openPaywall();
    if (needsPremium(level, tier)) notePremiumUse('atencao');
    started.current = Date.now();
    setView({ k: 'jogo', level, key: Date.now() });
  };

  const end = (level: number, stars: number) => {
    const ms = addTime();
    update((d) => { d.attn = recordResult(attnOf(d), k, level, stars); });
    const used = (todayLog.attnMs ?? 0) + ms;
    if (used >= DAILY_MS) return setView({ k: 'limite' });
    if (streak.ms >= PAUSE_MS && !pauseShown) {
      pauseShown = true;
      return setView({ k: 'pausa' });
    }
    setView({ k: 'fim', level, stars });
  };

  return (
    <div className="attn-overlay" role="dialog" aria-label="Exercícios de atenção">
      <div className="attn-top">
        <button className="btn ghost sm" onClick={() => (view.k === 'jogo' || view.k === 'fim' ? (addTime(), setView({ k: 'mapa' })) : onClose())}>
          {view.k === 'jogo' || view.k === 'fim' ? '← Fases' : 'Fechar'}
        </button>
        {view.k !== 'limite' && <span className="small mute">Restam {leftTodayMin(todayLog)} min hoje</span>}
      </div>

      {view.k === 'respirar' && <BreathSession tech={techniqueOf('coerencia')} minutes={1} onEnd={() => setView({ k: 'mapa' })} />}

      {view.k === 'mapa' && (
        <>
          <h1 style={{ margin: '6px 0 4px' }}>Exercícios de atenção</h1>
          <div className="chips" role="tablist" aria-label="Exercício">
            {GAMES.map((g) => (
              <button key={g.id} role="tab" aria-selected={game === g.id} className={`chip ${game === g.id ? 'on' : ''}`} onClick={() => setGame(g.id)}>{g.icon} {g.name}</button>
            ))}
          </div>
          <div className="attn-tiers" role="group" aria-label="Nível">
            {TIERS.map((t) => (
              <button key={t.id} className={`chip sm ${tier === t.id ? 'on' : ''}`} aria-pressed={tier === t.id} onClick={() => setTier(t.id)}>
                {t.name}{!full && t.id !== 'iniciante' ? ' · Premium' : ''}
              </button>
            ))}
          </div>
          <p className="small" style={{ margin: '10px 0 2px' }}>{info.how}</p>
          <p className="small mute" style={{ margin: '0 0 12px' }}>Treina a {info.trains}. Cada fase leva {game === 'palavras' ? '2 a 4' : '1 a 2'} minutos.</p>
          <div className="attn-map">
            {Array.from({ length: LEVELS }, (_, i) => i + 1).map((l) => {
              const st = starsOf(a, k, l);
              const open = unlocked(a, k, l);
              const prem = needsPremium(l, tier) && !full;
              return (
                <button key={l} className={`attn-lv ${st ? 'done' : ''} ${open ? '' : 'locked'} ${l === nextLevel(a, k) && open ? 'next' : ''}`} onClick={() => play(l)} aria-label={`Fase ${l}${st ? `, ${st} estrelas` : open ? '' : ', fechada'}${prem ? ', Premium' : ''}`}>
                  <b>{open ? l : '🔒'}</b>
                  {st > 0 ? <Stars n={st} /> : prem && open ? <span className="attn-prem">Premium</span> : null}
                </button>
              );
            })}
          </div>
          {passed30(a, k) && tier !== 'dificil' && <p className="small" style={{ marginTop: 10 }}>Concluiu as {LEVELS} fases do nível {TIERS.find((t) => t.id === tier)!.name}. <button className="link small inline" onClick={() => setTier(tier === 'iniciante' ? 'medio' : 'dificil')}>Passar ao {tier === 'iniciante' ? 'Médio' : 'Difícil'}</button></p>}
          {!full && <p className="small mute" style={{ marginTop: 10 }}>As primeiras {FREE_LEVELS} fases do nível Iniciante são grátis; as seguintes e os níveis Médio e Difícil fazem parte do Premium.</p>}
          <p className="small mute" style={{ marginTop: 10 }}>Para o cérebro, o que mais conta é dormir bem, mexer-se, comer bem e conviver: estes exercícios são um complemento.</p>
        </>
      )}

      {view.k === 'jogo' && (
        <>
          <p className="small mute" style={{ margin: '4px 0 0' }}>{info.icon} {info.name} · {TIERS.find((t) => t.id === tier)!.name} · fase {view.level}</p>
          {game === 'sequencia' && <SeqGame key={view.key} t={tier} d={difficulty(a, k, view.level)} onEnd={(s) => end(view.level, s)} />}
          {game === 'pares' && <ParesGame key={view.key} t={tier} d={difficulty(a, k, view.level)} onEnd={(s) => end(view.level, s)} />}
          {game === 'foco' && <FocoGame key={view.key} t={tier} d={difficulty(a, k, view.level)} onEnd={(s) => end(view.level, s)} />}
          {game === 'palavras' && <WordSearchGame key={view.key} t={tier} level={view.level} d={difficulty(a, k, view.level)} onEnd={(s) => end(view.level, s)} />}
        </>
      )}

      {view.k === 'fim' && (
        <div className="attn-center">
          {view.stars > 0 ? (
            <>
              <h2 style={{ margin: 0 }}>Fase {view.level} concluída</h2>
              <div className="attn-big"><Stars n={view.stars} /></div>
              <p className="small mute">{view.stars === 3 ? 'Perfeito.' : 'Pode repetir para ganhar mais estrelas.'}</p>
            </>
          ) : (
            <>
              <h2 style={{ margin: 0 }}>Quase</h2>
              <p className="small mute">Errar faz parte do treino. Se falhar outra vez, a próxima tentativa fica um pouco mais fácil.</p>
            </>
          )}
          <div className="row" style={{ justifyContent: 'center', gap: 8 }}>
            <button className={`btn ${view.stars ? 'ghost' : ''}`} onClick={() => play(view.level)}>{view.stars ? 'Repetir' : 'Tentar de novo'}</button>
            {view.stars > 0 && view.level < LEVELS && <button className="btn" onClick={() => play(view.level + 1)}>{needsPremium(view.level + 1, tier) && !full ? 'Próxima fase · Premium' : 'Próxima fase'}</button>}
          </div>
          {view.stars > 0 && view.level === FREE_LEVELS && tier === 'iniciante' && !full && (
            <p className="small mute" style={{ maxWidth: 320 }}>Concluiu as {FREE_LEVELS} fases grátis deste exercício. As fases seguintes e os níveis Médio e Difícil fazem parte do Premium; pode continuar a repetir as fases grátis ou experimentar os outros exercícios.</p>
          )}
        </div>
      )}

      {view.k === 'pausa' && (
        <div className="attn-center">
          <h2 style={{ margin: 0 }}>Hora de uma pausa</h2>
          <p>Já treinou a atenção {Math.round(PAUSE_MS / 60_000)} minutos seguidos. Uma pausa ajuda a fixar o que treinou.</p>
          <div className="row" style={{ justifyContent: 'center', gap: 8 }}>
            <button className="btn" onClick={() => setView({ k: 'respirar' })}>Respirar 1 minuto</button>
            <button className="btn ghost" onClick={() => setView({ k: 'mapa' })}>Continuar</button>
          </div>
        </div>
      )}

      {view.k === 'limite' && (
        <div className="attn-center">
          <h2 style={{ margin: 0 }}>Por hoje chega</h2>
          <p>Fez os {Math.round(DAILY_MS / 60_000)} minutos de exercícios de hoje. O cérebro fixa o que treinou enquanto descansa e dorme: volte amanhã. As suas fases ficam guardadas.</p>
          <button className="btn" onClick={onClose}>Fechar</button>
        </div>
      )}
    </div>
  );
}

// ---------- Sequência ----------

function SeqGame({ d, t, onEnd }: { d: number; t: Tier; onEnd: (stars: number) => void }) {
  const p = seqParams(d, t);
  const [steps] = useState(() => seqSteps(d, Math.random, t));
  const [attempt, setAttempt] = useState(1);
  const [phase, setPhase] = useState<'ver' | 'repetir' | 'fim'>('ver');
  const [lit, setLit] = useState<number | null>(null);
  const [pos, setPos] = useState(0);
  const [bad, setBad] = useState<number | null>(null);

  useEffect(() => {
    if (phase !== 'ver') return;
    let i = 0;
    const timers: number[] = [];
    const next = () => {
      if (i >= steps.length) { setLit(null); setPhase('repetir'); setPos(0); return; }
      setLit(steps[i]);
      timers.push(window.setTimeout(() => { setLit(null); i++; timers.push(window.setTimeout(next, 180)); }, p.stepMs));
    };
    timers.push(window.setTimeout(next, 700));
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [phase, attempt, steps, p.stepMs]);

  const tap = (c: number) => {
    if (phase !== 'repetir') return;
    if (c === steps[pos]) {
      setLit(c);
      window.setTimeout(() => setLit(null), 150);
      if (pos + 1 === steps.length) { setPhase('fim'); window.setTimeout(() => onEnd(seqStars(attempt)), 300); }
      else setPos(pos + 1);
    } else {
      setBad(c);
      window.setTimeout(() => setBad(null), 400);
      if (attempt >= 3) { setPhase('fim'); window.setTimeout(() => onEnd(0), 450); }
      else { setAttempt(attempt + 1); setPhase('ver'); }
    }
  };

  return (
    <div className="attn-center">
      <p className="small" style={{ margin: 0 }}>{phase === 'ver' ? 'Observe a sequência…' : `Repita: ${pos} de ${steps.length}`}</p>
      <p className="small mute" style={{ margin: 0 }}>Tentativa {attempt} de 3</p>
      <div className="attn-grid" style={{ gridTemplateColumns: `repeat(${p.size}, 1fr)` }}>
        {Array.from({ length: p.size * p.size }, (_, c) => (
          <button key={c} className={`attn-cell ${lit === c ? 'lit' : ''} ${bad === c ? 'bad' : ''}`} onClick={() => tap(c)} disabled={phase !== 'repetir'} aria-label={`Quadrado ${c + 1}`} />
        ))}
      </div>
    </div>
  );
}

// ---------- Pares ----------

function ParesGame({ d, t, onEnd }: { d: number; t: Tier; onEnd: (stars: number) => void }) {
  const p = paresParams(d, t);
  const [deck] = useState(() => paresDeck(d, Math.random, t));
  const [preview, setPreview] = useState(true);
  const [up, setUp] = useState<number[]>([]);
  const [found, setFound] = useState<Set<number>>(new Set());
  const [moves, setMoves] = useState(0);

  useEffect(() => {
    const t = window.setTimeout(() => setPreview(false), p.previewMs);
    return () => window.clearTimeout(t);
  }, [p.previewMs]);

  const flip = (i: number) => {
    if (preview || up.length === 2 || up.includes(i) || found.has(i)) return;
    const now = [...up, i];
    setUp(now);
    if (now.length < 2) return;
    const m = moves + 1;
    setMoves(m);
    if (deck[now[0]] === deck[now[1]]) {
      const f = new Set(found); now.forEach((x) => f.add(x));
      window.setTimeout(() => { setFound(f); setUp([]); if (f.size === deck.length) window.setTimeout(() => onEnd(paresStars(p.pairs, m)), 300); }, 250);
    } else window.setTimeout(() => setUp([]), 750);
  };

  return (
    <div className="attn-center">
      <p className="small" style={{ margin: 0 }}>{preview ? 'Memorize as cartas…' : `Pares: ${found.size / 2} de ${p.pairs} · jogadas: ${moves}`}</p>
      <div className="attn-grid cards" style={{ gridTemplateColumns: `repeat(${p.cols}, 1fr)` }}>
        {deck.map((s, i) => {
          const show = preview || up.includes(i) || found.has(i);
          return (
            <button key={i} className={`attn-card ${show ? 'up' : ''} ${found.has(i) ? 'found' : ''}`} onClick={() => flip(i)} aria-label={show ? s : `Carta ${i + 1}`}>
              {show ? s : ''}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ---------- Foco ----------

const COLORS: Record<string, string> = { verde: '#00FE8A', azul: '#5ec8f2', laranja: '#ffb36b', rosa: '#ff7eb6' };
function ShapeSvg({ shape, color, size = 120 }: { shape: Shape; color: string; size?: number }) {
  const c = COLORS[color] ?? color;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden>
      {shape === 'circulo' && <circle cx="50" cy="50" r="40" fill={c} />}
      {shape === 'quadrado' && <rect x="12" y="12" width="76" height="76" rx="8" fill={c} />}
      {shape === 'triangulo' && <polygon points="50,8 92,88 8,88" fill={c} />}
      {shape === 'estrela' && <polygon points="50,6 62,38 96,38 68,58 78,92 50,72 22,92 32,58 4,38 38,38" fill={c} />}
    </svg>
  );
}

function FocoGame({ d, t, onEnd }: { d: number; t: Tier; onEnd: (stars: number) => void }) {
  const p = focoParams(d, t);
  const [stims] = useState<Stim[]>(() => focoStims(d, Math.random, t));
  const [started, setStarted] = useState(false);
  const [i, setI] = useState(-1);
  const [visible, setVisible] = useState(false);
  const [flash, setFlash] = useState<'ok' | 'bad' | null>(null);
  const tapped = useRef(false);
  const correct = useRef(0);

  useEffect(() => {
    if (!started) return;
    let k = 0;
    const timers: number[] = [];
    const show = () => {
      if (k >= stims.length) { onEnd(focoStars(correct.current, stims.length)); return; }
      tapped.current = false;
      setI(k); setVisible(true);
      timers.push(window.setTimeout(() => {
        // sem toque: certo se não era o alvo
        if (!tapped.current && !stims[k].target) correct.current++;
        setVisible(false); setFlash(null);
        k++;
        timers.push(window.setTimeout(show, 260));
      }, p.showMs));
    };
    timers.push(window.setTimeout(show, 600));
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [started]); // eslint-disable-line react-hooks/exhaustive-deps

  const tap = () => {
    if (!visible || tapped.current || i < 0) return;
    tapped.current = true;
    if (stims[i].target) { correct.current++; setFlash('ok'); } else setFlash('bad');
  };

  if (!started)
    return (
      <div className="attn-center">
        <p style={{ margin: 0 }}>Toque só no <b>círculo verde</b>.</p>
        <ShapeSvg shape={TARGET.shape} color={TARGET.color} size={90} />
        <p className="small mute" style={{ margin: 0 }}>{p.sameColor ? 'Atenção: há outras formas verdes' : 'Deixe passar todas as outras formas'}{p.sameShape ? ' e círculos de outras cores' : ''}.</p>
        <button className="btn" onClick={() => setStarted(true)}>Começar</button>
      </div>
    );

  const s = i >= 0 ? stims[i] : null;
  return (
    <div className="attn-center">
      <p className="small mute" style={{ margin: 0 }}>{Math.max(0, i + 1)} de {stims.length}</p>
      <button className={`attn-stage ${flash ?? ''}`} onPointerDown={tap} aria-label="Tocar">
        {visible && s && <ShapeSvg shape={s.shape} color={s.color} />}
      </button>
    </div>
  );
}

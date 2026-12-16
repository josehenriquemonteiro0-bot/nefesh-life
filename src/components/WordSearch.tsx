import { useEffect, useMemo, useRef, useState } from 'react';
import type { Tier } from '../domain/attention';
import { lineCells, makePuzzle, matchPath, matchSelection, palavrasParams, palavrasStars, tapPath, type Placed } from '../domain/wordsearch';

/** cores das palavras encontradas (com transparência sobre a grelha) */
const FOUND = ['#00fe8a55', '#5ec8f255', '#ffb36b55', '#ff7eb655', '#c9a6ff55', '#ffe06655'];
const PEEK_MS = 3000;

const mmss = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Caça-palavras: tocar nas letras uma a uma, pela ordem, ou arrastar o dedo. */
export function WordSearchGame({ level, d, t, onEnd }: { level: number; d: number; t: Tier; onEnd: (stars: number) => void }) {
  const p = palavrasParams(d, t);
  const pz = useMemo(() => makePuzzle(level, d, Math.random, t), [level, d, t]);
  const memory = p.memorizeMs > 0;
  const [phase, setPhase] = useState<'memorizar' | 'jogo' | 'fim'>(memory ? 'memorizar' : 'jogo');
  const [memLeft, setMemLeft] = useState(p.memorizeMs);
  const [found, setFound] = useState<Placed[]>([]);
  /** letras tocadas uma a uma */
  const [path, setPath] = useState<number[]>([]);
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);
  const [bad, setBad] = useState<number[]>([]);
  const [peeks, setPeeks] = useState(0);
  const [peeking, setPeeking] = useState(false);
  const [now, setNow] = useState(Date.now());
  const startedAt = useRef<number | null>(memory ? null : Date.now());
  const dragging = useRef(false);
  const foundSet = useMemo(() => new Set(found.map((f) => f.word)), [found]);

  // contagem para memorizar a lista
  useEffect(() => {
    if (phase !== 'memorizar') return;
    const end = Date.now() + p.memorizeMs;
    const id = window.setInterval(() => {
      const left = end - Date.now();
      setMemLeft(left);
      if (left <= 0) begin();
    }, 250);
    return () => window.clearInterval(id);
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // relógio do Iniciante
  useEffect(() => {
    if (phase !== 'jogo' || memory) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [phase, memory]);

  const begin = () => {
    startedAt.current = Date.now();
    setPhase('jogo');
  };

  const win = (hit: Placed) => {
    const next = [...found, hit];
    setFound(next);
    if (next.length === pz.placed.length) {
      setPhase('fim');
      const ms = Date.now() - (startedAt.current ?? Date.now());
      window.setTimeout(() => onEnd(palavrasStars(t, pz.placed.length, ms, peeks)), 700);
    }
  };
  /** arrastar: verifica a linha entre a primeira e a última letra */
  const check = (a: number, b: number) => {
    const cells = lineCells(pz.size, a, b);
    if (!cells || cells.length < 2) return;
    const hit = matchSelection(pz, cells, foundSet);
    if (hit) return win(hit);
    setBad(cells);
    window.setTimeout(() => setBad([]), 450);
  };
  /** tocar: junta a letra e verifica se já forma uma palavra */
  const tap = (c: number) => {
    const next = tapPath(pz.size, path, c);
    const hit = matchPath(pz, next, foundSet);
    if (hit) { setPath([]); win(hit); } else setPath(next);
  };

  const cellAt = (x: number, y: number) => {
    const el = document.elementFromPoint(x, y) as HTMLElement | null;
    const i = el?.dataset?.i;
    return i === undefined ? null : Number(i);
  };
  const down = (e: React.PointerEvent, i: number) => {
    if (phase !== 'jogo') return;
    e.preventDefault();
    // no toque, o navegador prende o dedo à primeira letra; soltar para seguir o dedo pelas outras
    (e.target as Element).releasePointerCapture?.(e.pointerId);
    dragging.current = true;
    setDrag({ from: i, to: i });
  };
  const move = (e: React.PointerEvent) => {
    if (!dragging.current || !drag) return;
    const i = cellAt(e.clientX, e.clientY);
    if (i !== null && i !== drag.to && lineCells(pz.size, drag.from, i)) setDrag({ ...drag, to: i });
  };
  const up = () => {
    if (!dragging.current || !drag) return;
    dragging.current = false;
    const { from, to } = drag;
    setDrag(null);
    if (from !== to) { setPath([]); check(from, to); return; }
    tap(from);
  };

  const peek = () => {
    if (peeking) return;
    setPeeks(peeks + 1);
    setPeeking(true);
    window.setTimeout(() => setPeeking(false), PEEK_MS);
  };

  const selCells = new Set(drag && drag.from !== drag.to ? lineCells(pz.size, drag.from, drag.to) ?? [] : path);
  const badCells = new Set(bad);
  const cellColor = new Map<number, string>();
  found.forEach((f, n) => f.cells.forEach((c) => cellColor.set(c, FOUND[n % FOUND.length])));

  const showList = !memory || phase === 'memorizar' || peeking || phase === 'fim';
  const elapsed = startedAt.current ? now - startedAt.current : 0;

  return (
    <div className="attn-center ws">
      <p style={{ margin: 0 }}><span aria-hidden>{pz.theme.icon}</span> Tema: <b>{pz.theme.name}</b></p>

      {phase === 'memorizar' ? (
        <>
          <p className="small" style={{ margin: 0 }}>Memorize as {pz.placed.length} palavras. Depois, a lista fica escondida.</p>
          <WordList pz={pz} found={foundSet} visible big />
          <p className="small mute" style={{ margin: 0 }}>A lista fica escondida em {Math.max(0, Math.ceil(memLeft / 1000))} s</p>
          <button className="btn" onClick={begin}>Já memorizei</button>
        </>
      ) : (
        <>
          <p className="small mute" style={{ margin: 0 }}>
            Encontradas: {found.length} de {pz.placed.length}
            {!memory && phase === 'jogo' && <> · {mmss(elapsed)}</>}
            {memory && peeks > 0 && <> · viu a lista {peeks}×</>}
          </p>
          <div className="ws-typed" aria-live="polite">
            {phase === 'jogo' && path.length > 0 ? (
              <>
                <b data-raw>{path.map((c) => pz.grid[c]).join(' ')}</b>
                <button className="link small inline" onClick={() => setPath([])}>Limpar</button>
              </>
            ) : phase === 'jogo' && found.length === 0 ? <span className="small mute">Toque nas letras uma a uma, pela ordem</span> : null}
          </div>
          <div
            className="ws-grid"
            data-raw
            style={{ gridTemplateColumns: `repeat(${pz.size}, 1fr)` }}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={() => { dragging.current = false; setDrag(null); }}
            onPointerLeave={up}
          >
            {pz.grid.map((ch, i) => (
              <span
                key={i}
                data-i={i}
                className={`ws-cell ${selCells.has(i) ? 'sel' : ''} ${badCells.has(i) ? 'bad' : ''}`}
                style={cellColor.has(i) ? { background: cellColor.get(i) } : undefined}
                onPointerDown={(e) => down(e, i)}
              >
                {ch}
              </span>
            ))}
          </div>
          <WordList pz={pz} found={foundSet} visible={showList} lengths={p.showLengths} />
          {phase === 'jogo' && (
            <div className="row" style={{ justifyContent: 'center', gap: 8, flexWrap: 'wrap' }}>
              {memory && <button className="btn ghost sm" onClick={peek} disabled={peeking}>{peeking ? 'Lista visível…' : 'Ver a lista (−1 ★)'}</button>}
              <button className="btn ghost sm" onClick={() => { setPhase('fim'); onEnd(0); }}>Desistir</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function WordList({ pz, found, visible, lengths = true, big }: { pz: ReturnType<typeof makePuzzle>; found: Set<string>; visible: boolean; lengths?: boolean; big?: boolean }) {
  const words = [...pz.placed].sort((a, b) => a.word.localeCompare(b.word, 'pt'));
  return (
    <ul className={`ws-list ${big ? 'big' : ''}`} data-raw aria-label="Palavras">
      {words.map((w) => {
        const isFound = found.has(w.word);
        const label = visible || isFound ? w.word : lengths ? `${w.text.length} letras` : '?';
        return <li key={w.word} className={`${isFound ? 'found' : ''} ${visible || isFound ? '' : 'hidden'}`}>{label}</li>;
      })}
    </ul>
  );
}

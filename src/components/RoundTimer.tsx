import { useEffect, useState } from 'react';

/** mm:ss (ou h:mm:ss) a partir de milissegundos. */
export function fmtClock(ms: number): string {
  const t = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = String(t % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

/**
 * Cronómetro por volta do circuito: mostra em que volta está, o tempo da volta
 * e o total. Conta pelo relógio (não por intervalos), por isso continua certo
 * se o telemóvel bloquear a meio.
 */
export function RoundTimer({ rounds, allDone, onNextRound, onFinish }: {
  rounds: number;
  /** todos os exercícios da volta atual marcados */
  allDone: boolean;
  /** começa a volta seguinte (limpa as marcas) */
  onNextRound: () => void;
  /** circuito terminado: total em minutos */
  onFinish: (minutes: number) => void;
}) {
  const [laps, setLaps] = useState<number[]>([]);
  const [acc, setAcc] = useState(0);
  const [since, setSince] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const running = since !== null;
  const finished = laps.length >= rounds;
  const round = Math.min(laps.length + 1, rounds);
  const current = acc + (running ? now - since : 0);
  const total = laps.reduce((a, b) => a + b, 0) + (finished ? 0 : current);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [running]);

  const start = () => { const t = Date.now(); setNow(t); setSince(t); };
  const pause = () => { setAcc(current); setSince(null); };
  const lap = () => {
    const t = Date.now();
    const time = acc + (since !== null ? t - since : 0);
    const next = [...laps, time];
    setLaps(next);
    setAcc(0);
    setNow(t);
    if (next.length >= rounds) {
      setSince(null);
      onFinish(Math.max(1, Math.round(next.reduce((a, b) => a + b, 0) / 60000)));
    } else {
      // o cronómetro continua: o descanso entre voltas conta para o tempo do treino
      setSince(running ? t : null);
      onNextRound();
    }
  };
  const restart = () => { setLaps([]); setAcc(0); setSince(null); onNextRound(); };
  const started = running || current > 0 || laps.length > 0;
  const last = round === rounds;

  return (
    <div className="rtimer" role="group" aria-label="Cronómetro das voltas">
      <div className="row" style={{ flexWrap: 'nowrap' }}>
        <b className="rtimer-round">{finished ? 'Circuito completo' : `Volta ${round} de ${rounds}`}</b>
        <span className="rtimer-dots" aria-hidden="true">
          {Array.from({ length: rounds }, (_, i) => <i key={i} className={i < laps.length ? 'done' : i === laps.length && !finished ? 'on' : ''} />)}
        </span>
      </div>
      {!finished && (
        <div className="rtimer-clock" aria-live="off">
          <span data-raw>{fmtClock(current)}</span>
          <small className="mute">Total {fmtClock(total)}</small>
        </div>
      )}
      {laps.length > 0 && (
        <p className="small mute" style={{ margin: '0 0 8px' }} data-raw>
          {laps.map((t, i) => `Volta ${i + 1}: ${fmtClock(t)}`).join(' · ')}
          {finished && ` · Total ${fmtClock(total)}`}
        </p>
      )}
      {finished ? (
        <>
          <p className="small neon" style={{ margin: '0 0 8px' }}>Fez as {rounds} voltas! O tempo já está no registo, aqui em baixo.</p>
          <button className="link small inline" onClick={restart}>Recomeçar o cronómetro</button>
        </>
      ) : (
        <>
          {allDone && <p className="small neon" style={{ margin: '0 0 8px' }}>Fez todos os exercícios desta volta. Toque em «{last ? 'Terminar circuito' : 'Volta concluída'}».</p>}
          <div className="rtimer-btns">
            {running
              ? <button className="btn ghost sm" onClick={pause}>Pausar</button>
              : <button className="btn ghost sm" onClick={start}>{started ? 'Continuar' : `▶ Começar volta ${round}`}</button>}
            <button className={`btn sm ${allDone ? '' : 'ghost'}`} onClick={lap} disabled={!started}>
              {last ? 'Terminar circuito ✓' : `Volta ${round} concluída ✓`}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

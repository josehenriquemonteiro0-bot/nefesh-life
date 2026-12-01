import { useEffect, useState } from 'react';
import { drawResultCard, shareImage } from '../domain/shareCard';
import { LEAGUES, medalOf, weekHistory, weekResult, type WeekHistory, type WeekResult } from '../domain/social';
import { useStore } from '../state/store';

/** Pedido de outro ecrã para abrir a Comunidade no histórico das semanas. */
let wantHistory = false;
export const requestHistory = () => { wantHistory = true; };
export const takeHistoryRequest = () => { const w = wantHistory; wantHistory = false; return w; };

const dm = (d: string) => d.split('-').reverse().slice(0, 2).join('/');
const plus6 = (w: string) => { const d = new Date(`${w}T12:00:00`); d.setDate(d.getDate() + 6); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`; };
export const weekLabel = (w: string) => `Semana de ${dm(w)} a ${plus6(w)}`;

const HABIT_LABEL: [keyof NonNullable<WeekResult['me']>['habits'], string, string][] = [
  ['checkin', '✅', 'check-ins'], ['agua', '💧', 'dias com a água'], ['refeicoes', '🍽️', 'dias com refeições'], ['treino', '🏋️', 'treinos'], ['passos', '👟', 'dias com passos'],
];

/** Ecrã do resultado de uma semana do ranking (aberto pela notificação, pela celebração ou pelo histórico). */
export function WeekResultSheet({ week, onClose, onHistory }: { week?: string; onClose: () => void; onHistory?: () => void }) {
  const { S } = useStore();
  const [r, setR] = useState<WeekResult | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { weekResult(week).then(setR).catch((e) => setErr((e as Error).message)); }, [week]);
  const me = r?.me;
  const top = !!me && me.rank <= 3;
  const share = async () => {
    if (!r || !me) return;
    setBusy(true);
    try {
      const blob = await drawResultCard({ rank: me.rank, points: me.points, n: r.n, week: weekLabel(r.week), nick: S.community?.nick ?? '', medal: medalOf(me.rank) });
      await shareImage(blob, `${medalOf(me.rank)} Fiquei em ${me.rank}.º lugar no ranking da semana da NEFESH Life, com ${me.points} pontos. 🌿`, 'nefesh-ranking.png');
    } finally { setBusy(false); }
  };
  return (
    <div className={`breath-overlay month week-result ${top ? 'top' : ''}`} role="dialog" aria-label="Resultado da semana">
      {top && <div className="confetti" aria-hidden>{Array.from({ length: 24 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 8) * 0.18}s` }} />)}</div>}
      {!r && !err && <p className="small">A carregar o resultado…</p>}
      {err && <><p className="small warn-t">{err}</p><button className="btn sm" onClick={onClose}>Fechar</button></>}
      {r && (
        <>
          <p className="small gold" style={{ margin: 0, fontWeight: 700 }}>{weekLabel(r.week)}</p>
          {me ? (
            <>
              <div className="wr-medal" aria-hidden>{medalOf(me.rank)}</div>
              <h1 style={{ margin: 0 }}>{me.rank === 1 ? 'Campeã(o) da semana!' : top ? `${me.rank}.º lugar!` : `${me.rank}.º lugar`}</h1>
              <p style={{ margin: 0 }}><b>{me.points} pontos</b> · entre {r.n} {r.n === 1 ? 'pessoa' : 'pessoas'}</p>
              {me.prev && <p className="small" style={{ margin: 0 }}>{me.prev.rank > me.rank ? `⬆️ Subiu ${me.prev.rank - me.rank} ${me.prev.rank - me.rank === 1 ? 'lugar' : 'lugares'}` : me.prev.rank < me.rank ? `Na semana anterior ficou em ${me.prev.rank}.º` : 'O mesmo lugar da semana anterior'} · {me.points - me.prev.points >= 0 ? '+' : ''}{me.points - me.prev.points} pontos</p>}
              {me.rank > 1 && me.gap > 0 && <p className="small" style={{ margin: 0, opacity: 0.85 }}>Faltaram {me.gap} pontos para o {me.rank - 1}.º lugar.</p>}
            </>
          ) : (
            <h2 style={{ margin: 0 }}>Não participou no ranking desta semana</h2>
          )}
          {r.podium.length > 0 && (
            <div className="wr-podium">
              {[1, 0, 2].map((i) => r.podium[i] && (
                <div key={i} className={`wr-p p${r.podium[i].rank} ${r.podium[i].me ? 'me' : ''}`}>
                  <span className="wr-av">{r.podium[i].avatar ? <img src={r.podium[i].avatar!} alt="" /> : r.podium[i].nick.slice(0, 1)}</span>
                  <span className="small" data-raw>{r.podium[i].nick}</span>
                  <span className="wr-step">{medalOf(r.podium[i].rank)}<small>{r.podium[i].points}</small></span>
                </div>
              ))}
            </div>
          )}
          {me && (
            <div className="chips" style={{ justifyContent: 'center' }}>
              {HABIT_LABEL.filter(([k]) => me.habits[k] > 0).map(([k, ic, l]) => <span key={k} className="chip sm">{ic} {me.habits[k]} {l}</span>)}
            </div>
          )}
          <div className="row" style={{ gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
            {me && <button className="btn" disabled={busy} onClick={share}>{busy ? 'A preparar…' : 'Partilhar'}</button>}
            {onHistory && <button className="btn ghost" onClick={onHistory}>As minhas semanas</button>}
          </div>
          <button className="link small inline" onClick={onClose}>Continuar</button>
          <p className="small" style={{ margin: 0, opacity: 0.7 }}>O ranking é só reconhecimento: não há prémios. A imagem não leva dados de saúde.</p>
        </>
      )}
    </div>
  );
}

/** Histórico das semanas no ranking, com recordes e medalhas (na Comunidade). */
export function WeekHistoryCard() {
  const { update } = useStore();
  const [h, setH] = useState<WeekHistory | null>(null);
  const [err, setErr] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    weekHistory().then((x) => {
      setH(x);
      // as medalhas ficam também nas Conquistas (Evolução)
      update((d) => { d.rankMedals = { ...x.medals, best: x.best?.rank ?? null, at: new Date().toISOString().slice(0, 10) }; });
    }).catch((e) => setErr((e as Error).message));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (err) return null;
  if (!h) return <section className="card"><h2 style={{ marginTop: 0 }}>As minhas semanas</h2><p className="small mute">A carregar…</p></section>;
  const max = Math.max(1, ...h.weeks.map((x) => x.points));
  return (
    <section className="card" id="as-minhas-semanas">
      {open && <WeekResultSheet week={open} onClose={() => setOpen(null)} />}
      <h2 style={{ marginTop: 0 }}>As minhas semanas</h2>
      {!h.weeks.length ? <p className="small mute">Quando a primeira semana fechar (domingo à noite), o seu resultado fica guardado aqui.</p> : (
        <>
          <div className="chips" style={{ marginBottom: 8 }}>
            {h.medals.ouro > 0 && <span className="chip sm">🥇 ×{h.medals.ouro}</span>}
            {h.medals.prata > 0 && <span className="chip sm">🥈 ×{h.medals.prata}</span>}
            {h.medals.bronze > 0 && <span className="chip sm">🥉 ×{h.medals.bronze}</span>}
            {h.medals.top10 > 0 && <span className="chip sm">🏅 Top 10 ×{h.medals.top10}</span>}
            {h.leagueUps > 0 && <span className="chip sm">⬆️ Subiu de liga ×{h.leagueUps}</span>}
          </div>
          {h.best && <p className="small" style={{ margin: '0 0 8px' }}>Melhor lugar: <b>{h.best.rank}.º</b> · melhor semana: <b>{h.best.points} pontos</b>{h.top10Streak > 1 ? ` · ${h.top10Streak} semanas seguidas no top 10` : ''}</p>}
          <div className="wh-list">
            {h.weeks.map((x) => (
              <button key={x.week} className="wh-row" onClick={() => setOpen(x.week)}>
                <span className="small">{dm(x.week)}</span>
                <span className="wh-bar"><i style={{ width: `${Math.round((x.points / max) * 100)}%` }} /></span>
                <span className="small"><b>{medalOf(x.rank)} {x.rank}.º</b> · {x.points} pts</span>
                <span className="small mute">{LEAGUES[x.league] ?? ''}</span>
              </button>
            ))}
          </div>
          <p className="small mute" style={{ margin: '8px 0 0' }}>Toque numa semana para ver o pódio e o seu resultado.</p>
        </>
      )}
    </section>
  );
}

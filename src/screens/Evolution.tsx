import { FastingEvolution } from '../components/Fasting';
import { BodyEvolution } from '../components/BodyEvolution';
import { liveIndex } from '../domain/liveIndex';
import { useEffect, useState } from 'react';
import { MICRO, insightProgress } from '../domain/firstWeek';
import { Bar, Columns, LineChart } from '../components/Charts';
import { Icon } from '../components/Icon';
import { STEP_GOAL } from '../domain/content';
import { daysSince, fmtNum, keyDaysAgo, shortDate, todayKey } from '../domain/dates';
import { indexOf, planFor } from '../domain/plan';
import { adherence, badges, bestStreak, changeSinceStart, streak } from '../domain/stats';
import { useStore } from '../state/store';
import { weekAdherence, weekChanges } from '../domain/planAdherence';
import { compareEvals, nextReassessment, spirulinaInsight } from '../domain/progress';
import { WeeklyReport } from '../components/WeeklyReport';
import { Timeline } from '../components/Timeline';

/** Marcos da primeira semana (antes do resumo dos 10 check-ins). */
function FirstMilestones({ go }: { go?: (t: 'check') => void }) {
  const { S, update } = useStore();
  const ip = insightProgress(S);
  const ev = S.evals[0];
  // o insight novo passa a visto ao abrir a Evolução
  useEffect(() => {
    if (ip.level > (S.insightSeen ?? 0)) update((d) => { d.insightSeen = ip.level; });
  }, [ip.level]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      {ip.n === 0 && ev ? (
        <>
          <h2 style={{ margin: '6px 0 4px', fontSize: 22 }}>O seu ponto de partida</h2>
          <p className="small" style={{ margin: 0, opacity: 0.9 }}>
            Índice NEFESH <b className="neon">{indexOf(ev.sc)}</b>
            {S.challenge ? <> · desafio da semana: <b>{MICRO[S.challenge.area].title.toLowerCase()}</b></> : null}. Faça o check-in hoje: é a partir daqui que medimos a sua evolução.
          </p>
        </>
      ) : ip.insight ? (
        <>
          <h2 style={{ margin: '6px 0 4px', fontSize: 22 }}>💡 O seu primeiro insight</h2>
          <p style={{ margin: 0 }}>{ip.insight.text}</p>
        </>
      ) : ip.n >= 2 ? (
        <>
          <h2 style={{ margin: '6px 0 4px', fontSize: 22 }}>{ip.n} check-ins feitos</h2>
          <p className="small" style={{ margin: 0, opacity: 0.9 }}>Mais 2 check-ins e mostramos o que mais mexe com a sua energia.</p>
        </>
      ) : (
        <>
          <h2 style={{ margin: '6px 0 4px', fontSize: 22 }}>O seu ponto de partida{ev ? `: Índice ${indexOf(ev.sc)}` : ''}</h2>
          <p className="small" style={{ margin: 0, opacity: 0.9 }}>Primeiro check-in feito. Amanhã comparamos a sua energia com a de hoje.</p>
        </>
      )}
      {ip.yt && <p className="small" style={{ margin: '8px 0 0' }}>⚡ Energia: ontem <b>{ip.yt.y}</b>, hoje <b>{ip.yt.t}</b> {ip.yt.t > ip.yt.y ? '↑' : ip.yt.t < ip.yt.y ? '↓' : '='}</p>}
      {ip.next && (
        <div style={{ marginTop: 10 }}>
          <p className="small" style={{ margin: '0 0 4px', opacity: 0.85 }}>{ip.left === 1 ? 'Falta 1 check-in' : `Faltam ${ip.left} check-ins`} para o próximo insight</p>
          <Bar pct={(ip.n / ip.next) * 100} />
        </div>
      )}
      {go && !S.logs[todayKey()]?.e && <button className="btn sm" style={{ marginTop: 10 }} onClick={() => go('check')}>Check-in de hoje</button>}
      <p className="small mute" style={{ margin: '8px 0 0' }}>É uma observação sobre si, não uma prova.</p>
    </>
  );
}

/** A Spirulina e você: como se sentiu nos dias com e sem o ritual. */
export function SpirulinaInsight() {
  const { S } = useStore();
  const r = spirulinaInsight(S);
  const row = (t: string, a: number | null, b: number | null) => (
    <tr key={t}><td>{t}</td><td><b>{a === null ? '—' : fmtNum(a)}</b></td><td>{b === null ? '—' : fmtNum(b)}</td></tr>
  );
  return (
    <section className="card insight" data-tour="spirulina-voce">
      <h2 style={{ marginTop: 0 }}>🌿 A Spirulina e você</h2>
      {r.comparable ? (
        <>
          <p style={{ margin: '0 0 8px' }}>
            {r.energyDiff! > 0
              ? <>Nos dias em que fez o ritual, a sua energia foi <b className="neon">{fmtNum(r.energyDiff!)} pontos mais alta</b>.</>
              : r.energyDiff! < 0
                ? <>Por agora, a energia não foi mais alta nos dias com ritual. Dê tempo: os estudos medem efeitos ao fim de 4 a 12 semanas de uso diário.</>
                : <>Por agora, a energia é parecida nos dias com e sem ritual. A regularidade é o que faz a diferença.</>}
          </p>
          <table className="cmp">
            <thead><tr><th>últimos 30 dias (1 a 5)</th><th>com ritual ({r.with.n})</th><th>sem ritual ({r.without.n})</th></tr></thead>
            <tbody>{[row('Energia', r.with.e, r.without.e), row('Sono', r.with.s, r.without.s), row('Disposição', r.with.d, r.without.d)]}</tbody>
          </table>
        </>
      ) : r.allIn ? (
        <p style={{ margin: 0 }}>Fez o ritual em todos os dias com check-in: <b className="neon">energia média de {fmtNum(r.with.e!)}</b> em 5. Continue assim!</p>
      ) : (
        <p className="small mute" style={{ margin: 0 }}>
          Faça o check-in todos os dias. Com alguns dias com e sem ritual, mostramos aqui como se sente quando toma a Spirulina. ({r.checkins} {r.checkins === 1 ? 'check-in' : 'check-ins'} nos últimos 30 dias)
        </p>
      )}
      {r.index && (
        <p className="small" style={{ margin: '10px 0 0' }}>Índice NEFESH: {r.index.from} na primeira avaliação → {r.index.to} na última reavaliação ({shortDate(S.evals[S.evals.length - 1].date)}) · hoje <b>{liveIndex(S)}</b>.</p>
      )}
      <p className="small mute" style={{ margin: '8px 0 0' }}>É uma observação sobre si, não uma prova científica: o sono, o stress e a alimentação também contam.</p>
    </section>
  );
}

/** Antes e depois: primeira avaliação contra a mais recente. */
export function Comparison() {
  const { S } = useStore();
  const c = compareEvals(S);
  if (!c) return null;
  const sign = (v: number) => `${v > 0 ? '+' : ''}${fmtNum(v)}`;
  const rows: [string, string, string, number | null][] = [
    ['Índice NEFESH', String(indexOf(c.first.sc)), String(indexOf(c.last.sc)), c.index],
  ];
  if (c.first.body && c.last.body) {
    rows.push(['Peso', `${fmtNum(c.first.body.peso)} kg`, `${fmtNum(c.last.body.peso)} kg`, c.peso]);
    if (c.bmi !== null) rows.push(['IMC', fmtNum(c.first.body.bmi!), fmtNum(c.last.body.bmi!), c.bmi]);
    if (c.fat !== null) rows.push(['Gordura corporal', `${fmtNum(c.first.body.fat!)}%`, `${fmtNum(c.last.body.fat!)}%`, c.fat]);
    if (c.cintura !== null) rows.push(['Cintura', `${fmtNum(c.first.body.cintura!)} cm`, `${fmtNum(c.last.body.cintura!)} cm`, c.cintura]);
  }
  return (
    <section className="card">
      <div className="row"><h2 style={{ margin: 0 }}>Antes e depois</h2><span className="small mute">{c.days} dias</span></div>
      <table className="cmp">
        <thead><tr><th /><th>1.ª avaliação<br />{shortDate(c.first.date)}</th><th>última reavaliação<br />{shortDate(c.last.date)}</th><th>diferença</th></tr></thead>
        <tbody>
          {rows.map(([k, a, b, d]) => (
            <tr key={k}><td>{k}</td><td>{a}</td><td><b>{b}</b></td><td className={d ? (d > 0 ? 'up' : 'down') : ''}>{d === null ? '—' : d === 0 ? '=' : sign(d)}</td></tr>
          ))}
        </tbody>
      </table>
      {!c.first.body && <p className="small mute" style={{ margin: '8px 0 0' }}>O peso e as medidas passam a ser comparados a partir desta avaliação.</p>}
    </section>
  );
}

export function Evolution({ openReport, go }: { openReport: () => void; go?: (t: 'check') => void }) {
  const { S } = useStore();
  const [days, setDays] = useState<14 | 30>(14);
  if (!S.ans) return null;
  const de = changeSinceStart(S, 'e');
  const dd = changeSinceStart(S, 'd');
  const gw = planFor(S).water;
  const bs = badges(S);
  const got = bs.filter((b) => b[2]).length;
  const range = (n: number) => Array.from({ length: n }, (_, i) => S.logs[keyDaysAgo(n - 1 - i)]);
  const re = nextReassessment(S);

  return (
    <>
      <div className="row">
        <h1>A sua evolução</h1>
        {go && <button className="btn sm" onClick={() => go('check')}>Check-in de hoje</button>}
      </div>
      <WeeklyReport />
      <Timeline />
      <section className="card hero">
        <p className="small" style={{ margin: 0, opacity: 0.8 }}>Resumo{S.planStart ? ` desde ${shortDate(S.planStart)}` : ''}</p>
        {de !== null ? (
          <>
            <h2 style={{ margin: '6px 0 4px', fontSize: 22 }}>
              A sua energia {de >= 0 ? 'subiu' : 'desceu'} <span className="neon">{Math.abs(de)}%</span> desde que começou
            </h2>
            <p className="small" style={{ margin: 0, opacity: 0.85 }}>
              Disposição: {dd! >= 0 ? '+' : ''}{dd}% · melhor sequência: {bestStreak(S)} dias
            </p>
          </>
        ) : (
          <FirstMilestones go={go} />
        )}
      </section>

      <SpirulinaInsight />

      <div className="stats">
        <div className="stat"><b>{streak(S)}</b><span>{streak(S) === 1 ? 'dia seguido' : 'dias seguidos'} (sequência atual)</span></div>
        <div className="stat">{S.planStart && daysSince(S.planStart) < 2 ? <><b>—</b><span>adesão: ponto de partida</span></> : <><b>{adherence(S, 30)}%</b><span>adesão {Math.min(30, (S.planStart ? daysSince(S.planStart) : 29) + 1)} dias</span></>}</div>
        <div className="stat"><b>{got}/{bs.length}</b><span>conquistas</span></div>
      </div>

      <section className="card">
        <div className="row">
          <h2 style={{ margin: 0 }}>Como se tem sentido</h2>
          <div className="seg" role="group" aria-label="Período">
            <button className={days === 14 ? 'on' : ''} aria-pressed={days === 14} onClick={() => setDays(14)}>14 dias</button>
            <button className={days === 30 ? 'on' : ''} aria-pressed={days === 30} onClick={() => setDays(30)}>30 dias</button>
          </div>
        </div>
        <div className="legend" style={{ marginTop: 10 }}>
          <span><i style={{ background: '#00FE8A' }} />Energia</span>
          <span><i style={{ background: '#C9A85C' }} />Sono</span>
          <span><i style={{ background: '#e8ede9' }} />Disposição</span>
        </div>
        <LineChart
          days={days}
          series={[
            { color: '#00FE8A', values: range(days).map((l) => l?.e) },
            { color: '#C9A85C', values: range(days).map((l) => l?.s) },
            { color: '#e8ede9', values: range(days).map((l) => l?.d) },
          ]}
        />
      </section>

      {S.nutriPlan && (() => {
        const w = weekAdherence(S);
        const changes = weekChanges(S);
        return (
          <section className="card">
            <div className="row"><h2 style={{ margin: 0 }}>Plano alimentar</h2><span className="small mute">{w.pct === null ? 'sem registos' : `adesão ${w.pct}%`}</span></div>
            <div className="cols" style={{ gridTemplateColumns: 'repeat(7,minmax(0,1fr))' }}>
              {w.days.map((d) => <i key={d.key} className={d.pct >= 75 ? 'full' : ''} style={{ height: `${Math.max(d.done ? 4 : 0, d.pct)}%` }} title={`${d.pct}%`} />)}
            </div>
            <div className="cols-l"><span>há 7 dias</span><span>hoje</span></div>
            {changes.length > 0 && (
              <>
                <h3 style={{ marginTop: 12 }}>Alterações desta semana</h3>
                <ul className="small plan-list">{changes.slice(-6).map((c) => <li key={c}>{c}</li>)}</ul>
              </>
            )}
            <p className="small mute" style={{ margin: '8px 0 0' }}>Refeição seguida conta inteira; com alterações conta metade. Estes dados vão no relatório para o nutricionista.</p>
          </section>
        );
      })()}

      <section className="card">
        <div className="row"><h2 style={{ margin: 0 }}>Água</h2><span className="small mute">{`meta ${gw} copos`}</span></div>
        <Columns values={range(14).map((l) => l?.water || 0)} goal={gw} label={(v) => `${v} ${v === 1 ? 'copo' : 'copos'}`} />
      </section>

      {range(14).some((l) => l?.steps !== undefined) && (
        <section className="card">
          <div className="row"><h2 style={{ margin: 0 }}>Passos</h2><span className="small mute">{`meta ${STEP_GOAL.toLocaleString('pt-PT')}`}</span></div>
          <Columns values={range(14).map((l) => l?.steps || 0)} goal={STEP_GOAL} variant="steps" label={(v) => `${v} passos`} />
        </section>
      )}
      {range(14).some((l) => l?.sleepH !== undefined) && (
        <section className="card">
          <div className="row"><h2 style={{ margin: 0 }}>Sono</h2><span className="small mute">meta 7 h</span></div>
          <Columns values={range(14).map((l) => l?.sleepH || 0)} goal={7} label={(v) => `${v} h`} />
        </section>
      )}

      <Comparison />
      <BodyEvolution S={S} />
      <FastingEvolution />

      <section className="card">
        <div className="row"><h2 style={{ margin: 0 }}>Índice NEFESH</h2><span className="small mute">hoje: <b className="ink">{liveIndex(S)}</b></span></div>
        <p className="small mute" style={{ margin: '4px 0 8px' }}>Cada avaliação e reavaliação. O Índice de hoje junta a última avaliação aos seus hábitos dos últimos 14 dias.</p>
        <div className="evals">
          {S.evals.length ? (
            S.evals.map((e) => (
              <div className="ev" key={e.date}><span className="mute">{shortDate(e.date)}</span><Bar pct={indexOf(e.sc)} /><b>{indexOf(e.sc)}</b></div>
            ))
          ) : (
            <p className="small mute">Sem avaliações.</p>
          )}
        </div>
        <p className="small mute" style={{ margin: '10px 0 0' }}>
          {re?.due ? `Já pode fazer a reavaliação dos ${re.target} dias.` : re ? `Próxima reavaliação aos ${re.target} dias (daqui a ${re.inDays} ${re.inDays === 1 ? 'dia' : 'dias'}).` : 'Reavaliações aos 7, 15 e 30 dias.'}
        </p>
      </section>

      <section className="card">
        <h2>Conquistas</h2>
        <div className="ach-grid">
          {bs.map(([icon, t, on]) => (
            <div className={`ach ${on ? 'on' : ''}`} key={t}>
              <div className="b"><Icon name={icon} color={on ? '#1a1406' : 'currentColor'} width={2} /></div>
              {t}
            </div>
          ))}
          {/* medalhas do ranking da semana (vêm do histórico na Comunidade) */}
          {([['🥇', 'Ouro', S.rankMedals?.ouro], ['🥈', 'Prata', S.rankMedals?.prata], ['🥉', 'Bronze', S.rankMedals?.bronze], ['🏅', 'Top 10', S.rankMedals?.top10]] as const).filter(([, , n]) => (n ?? 0) > 0).map(([e, t, n]) => (
            <div className="ach on medal" key={t}>
              <div className="b"><span aria-hidden>{e}</span></div>
              {t} ×{n}
            </div>
          ))}
        </div>
      </section>

      <button className="btn ghost full" onClick={openReport}>Relatório para um profissional</button>
    </>
  );
}

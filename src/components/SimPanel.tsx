import { daysSince } from '../domain/dates';
import { useStore } from '../state/store';
import { isSim, isTestCopy, setViewAs, simAdvance, simDays, simEnter, simExit, simReset, viewAsFree } from '../testDate';

const ddmm = () => new Date().toLocaleDateString('pt-PT', { weekday: 'short', day: '2-digit', month: '2-digit' });

/** Faixa fixa no topo enquanto o modo simulação está ligado. */
export function SimBanner() {
  const { S } = useStore();
  if (!isSim()) return null;
  const day = S.planStart ? daysSince(S.planStart) + 1 : null;
  return (
    <div className="sim-banner" role="status">
      MODO SIMULAÇÃO — {day ? `dia ${day} do ritual` : 'sem plano'} · {ddmm()}
      {simDays() ? ` (+${simDays()} ${simDays() === 1 ? 'dia' : 'dias'})` : ' (dia real)'}
    </div>
  );
}

/** Cópia de teste da web: ver a app como no plano grátis ou com o Premium. */
function ViewAs() {
  if (!isTestCopy()) return null;
  const free = viewAsFree();
  return (
    <section className="card">
      <h2 style={{ marginTop: 0 }}>👀 Ver como: {free ? 'plano grátis' : 'Premium'}</h2>
      <p className="small mute" style={{ marginTop: 0 }}>Só na cópia de teste. No plano grátis aparecem os limites e o ecrã de assinatura como no lançamento; com o Premium fica tudo aberto. Na web não há compras.</p>
      <div className="row" style={{ gap: 8, justifyContent: 'flex-start', flexWrap: 'wrap' }}>
        <button className={`btn sm${free ? '' : ' ghost'}`} disabled={free} onClick={() => setViewAs('gratis')}>Plano grátis</button>
        <button className={`btn sm${free ? ' ghost' : ''}`} disabled={!free} onClick={() => setViewAs('premium')}>Premium</button>
      </div>
    </section>
  );
}

/** Painel de teste no Perfil (só com o modo simulação ligado, ou na cópia de teste). */
export function SimPanel() {
  return <><ViewAs /><SimCard /></>;
}

function SimCard() {
  if (!isSim() && !isTestCopy()) return null;
  if (!isSim()) {
    return (
      <section className="card">
        <h2 style={{ marginTop: 0 }}>🧪 Modo simulação</h2>
        <p className="small mute" style={{ marginTop: 0 }}>Teste os próximos dias numa cópia separada: os dados reais, a conta e a comunidade não mudam.</p>
        <button className="btn ghost sm" onClick={() => simEnter(0)}>Entrar no modo simulação</button>
      </section>
    );
  }
  return (
    <section className="card sim-panel">
      <h2 style={{ marginTop: 0 }}>🧪 Modo simulação — {simDays() ? `+${simDays()} ${simDays() === 1 ? 'dia' : 'dias'}` : 'dia real'}</h2>
      <p className="small mute" style={{ marginTop: 0 }}>
        Está a usar uma cópia dos seus dados. Nada do que fizer aqui vai para a conta, comunidade, liga, estatísticas ou IA (o assistente e a foto do prato ficam desligados). Ao sair, a app volta exatamente como estava.
      </p>
      <div className="row" style={{ gap: 8, justifyContent: 'flex-start', flexWrap: 'wrap' }}>
        <button className="btn sm" onClick={() => simAdvance(1)}>Avançar 1 dia</button>
        <button className="btn sm" onClick={() => simAdvance(7)}>Avançar 7 dias</button>
        <button className="btn ghost sm" onClick={() => { if (confirm('Apagar o que fez na simulação e recomeçar a partir dos dados reais, no dia real?')) simReset(); }}>Apagar dados de simulação</button>
        <button className="btn ghost sm" onClick={simExit}>Voltar ao dia real (sair)</button>
      </div>
    </section>
  );
}

let taps = 0;
let tapTimer = 0;
/** 7 toques seguidos na versão abrem o modo simulação (no iPhone não há endereço para ?simularDias). */
export function versionTap() {
  if (isSim()) return;
  taps++;
  window.clearTimeout(tapTimer);
  tapTimer = window.setTimeout(() => { taps = 0; }, 2500);
  if (taps >= 7) {
    taps = 0;
    if (confirm('Entrar no modo simulação? É só para testes: usa uma cópia dos seus dados e não mexe na conta.')) simEnter(0);
  }
}

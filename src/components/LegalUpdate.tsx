import { useState } from 'react';
import { legalUrl } from '../domain/platform';

/** Versão dos Termos e da Política em vigor (muda quando há uma alteração importante, cláusula 12 dos Termos). */
export const LEGAL_VERSION = '2026-12-16';
const KEY = 'nefesh-legal-visto';

function seen(): boolean {
  try {
    return localStorage.getItem(KEY) === LEGAL_VERSION;
  } catch {
    return true;
  }
}

/** Aviso único no Início para quem já usava a app quando os Termos ou a Política mudaram. */
export function LegalUpdate() {
  const [hidden, setHidden] = useState(seen);
  if (hidden) return null;
  const ok = () => {
    try {
      localStorage.setItem(KEY, LEGAL_VERSION);
    } catch {
      /* sem armazenamento: o aviso volta a aparecer, sem problema */
    }
    setHidden(true);
  };
  return (
    <div className="card legal-update" role="status">
      <p className="small" style={{ margin: 0 }}>
        📄 <b>Atualizámos os Termos e a Política de Privacidade</b> (16 de dezembro de 2026): 7 dias grátis também no plano mensal, limites de uso da IA no plano grátis e no Premium, o que o assistente regista por si e a dose padrão do rótulo.{' '}
        <a href={legalUrl('termos')} target="_blank" rel="noreferrer">Termos</a> ·{' '}
        <a href={legalUrl('privacidade')} target="_blank" rel="noreferrer">Privacidade</a>
      </p>
      <button className="link small" onClick={ok}>Entendi</button>
    </div>
  );
}

/** Quem aceita agora já vê a versão em vigor: não precisa do aviso. */
export function markLegalSeen() {
  try {
    localStorage.setItem(KEY, LEGAL_VERSION);
  } catch {
    /* ignorar */
  }
}

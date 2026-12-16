import { SHOP_URL } from '../domain/content';
import { useStore } from '../state/store';
import { Icon } from './Icon';

/** Sem frasco registado ainda: não há stock inventado. */
export const noBottleYet = (S: { stockCaps: number; bottles?: unknown[] }) => S.stockCaps <= 0 && !(S.bottles?.length);

const FORMATS: [string, string][] = [
  ['Cápsulas', 'práticas: tomam-se com água, em qualquer lugar.'],
  ['Pó', 'para misturar em sumos, batidos, iogurte e receitas.'],
  ['Nibs', 'crocantes, por cima de fruta, iogurte ou saladas.'],
];

/** Início: quem quer começar vê os formatos e o primeiro passo; quem já toma regista o frasco. */
export function SpirulinaStartCard({ openBottle }: { openBottle: () => void }) {
  const { S } = useStore();
  if (!S.ans || S.sample || !noBottleYet(S)) return null;
  if (S.ans.inicio === 'comecar')
    return (
      <section className="card">
        <h2 style={{ marginTop: 0 }}>Para começar com a Spirulina</h2>
        <p className="small mute" style={{ marginTop: 0 }}>Sem pressa: enquanto isso, a água, o sono, o treino e a mente já funcionam na app.</p>
        {FORMATS.map(([n, t]) => (
          <p key={n} className="small" style={{ margin: '0 0 6px' }}><b>{n}:</b> {t}</p>
        ))}
        <p className="small" style={{ margin: '10px 0 8px' }}><b>Primeiro passo:</b> escolha o formato de que gosta mais. Quando tiver o frasco, registe-o aqui: a app começa com uma dose menor nos primeiros dias e avisa antes de acabar.</p>
        <div className="row" style={{ justifyContent: 'flex-start', gap: 8 }}>
          <button className="btn sm" onClick={openBottle}><Icon name="qr" /> Já tenho o frasco</button>
          <a className="btn ghost sm" href={SHOP_URL} target="_blank" rel="noopener">Ver os formatos na loja</a>
        </div>
      </section>
    );
  return (
    <section className="card">
      <div className="row">
        <div style={{ flex: '1 1 200px' }}>
          <h2 style={{ margin: 0 }}>Registe o seu frasco</h2>
          <p className="small mute" style={{ margin: '4px 0 0' }}>Assim a app sabe quanto tem e avisa 7 dias antes de acabar.</p>
        </div>
        <button className="btn sm" onClick={openBottle}><Icon name="qr" /> Registar</button>
      </div>
    </section>
  );
}

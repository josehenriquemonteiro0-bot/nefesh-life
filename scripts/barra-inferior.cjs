// Verifica que a barra inferior (e o botão do Assistente, que sobe acima dela) não tapa nenhum botão no fim das telas.
// Uso: npx vite build && npx vite preview --port 4173  e, noutro terminal, npm run check:barra
// SAFE=34 (por omissão) simula a faixa do iPhone; SAFE=0 um ecrã sem faixa; SHOTS=1 guarda capturas.
const { chromium, devices } = require('playwright');
const SAFE = Number(process.env.SAFE ?? 34);
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1, locale: 'pt-BR' });
  await ctx.route(/workers\.dev\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  const p = await ctx.newPage(); p.setDefaultTimeout(5000);
  const shot = async (f) => { if (process.env.SHOTS) await p.screenshot({ path: f }); };
  // simula a faixa do iPhone: o env(safe-area-inset-bottom) vale 0 no Chromium
  const sim = async () => p.addStyleTag({ content: `:root{--safe-b:${SAFE}px !important}` }).catch(() => {});
  const clear = async () => { for (let i = 0; i < 4; i++) { const o = p.locator('.week-result button, .meta-sheet button, .modal[style*=flex] .close, .tour button').filter({ hasText: /Continuar|Fechar|Agora não|Saltar|Pular/ }).first(); if (!(await o.count())) break; await o.click({ force: true }).catch(() => {}); await p.waitForTimeout(400); } };
  const check = async (where) => { await clear();
    await p.evaluate(async () => { window.scrollTo(0, 1e6); document.querySelectorAll('*').forEach((e) => { if (e.scrollHeight > e.clientHeight + 4 && /(auto|scroll)/.test(getComputedStyle(e).overflowY)) e.scrollTop = 1e6; }); });
    await p.waitForTimeout(300);
    const r = await p.evaluate(() => {
      const nav = document.querySelector('nav'); if (!nav || getComputedStyle(nav).display === 'none') return { nav: false, bad: [] };
      const cb = nav.querySelector('.coach-btn'); const top = Math.min(nav.getBoundingClientRect().top, cb ? cb.getBoundingClientRect().top - 4 : 1e9);
      const bad = [];
      for (const e of document.querySelectorAll('button,a,input,textarea,select,[role=button]')) {
        if (nav.contains(e)) continue;
        const z = e.closest('.modal,.intro,.tour,.week-result,.meta-sheet,.breath-overlay,.locale-pick'); if (z && getComputedStyle(z).display !== 'none') continue;
        const q = e.getBoundingClientRect(); if (!q.width || !q.height) continue;
        if (q.bottom > top - 16 && q.top < window.innerHeight) bad.push(`${(e.innerText || e.getAttribute('aria-label') || e.tagName).trim().slice(0, 40)} (${Math.round(q.bottom - top)}px por baixo)`);
      }
      return { nav: true, navTop: Math.round(top), bad };
    });
    console.log(`${where}: barra ${r.nav ? 'visível' : 'escondida'}${r.bad.length ? ' — TAPADOS: ' + r.bad.join('; ') : ' — ok'}`);
    return r.bad.length;
  };
  let fails = 0;
  await p.goto('http://localhost:4173/'); await p.waitForTimeout(800);
  await p.getByRole('button', { name: /Português \(Brasil\)/ }).click(); await p.waitForLoadState('load'); await p.waitForTimeout(1200);
  await sim();
  await p.waitForTimeout(2500);
  for (let i = 0; i < 6 && (await p.locator('.intro').count()); i++) { const bt = p.locator('.intro .btn').first(); if (!(await bt.count())) break; await bt.click({ force: true }).catch(() => {}); await p.waitForTimeout(900); }
  await p.waitForTimeout(800);
  console.log('h1:', await p.locator('h1').first().textContent().catch(() => '?'));
  fails += await check('Abertura/consentimento');
  await p.getByRole('button', { name: 'Continuar' }).click({ force: true }).catch(() => {}); await p.waitForTimeout(400);
  await p.getByPlaceholder(/primeiro nome/).fill('Ana').catch(() => {}); fails += await check('Abertura/nome');
  await p.getByRole('button', { name: 'Continuar' }).click({ force: true }).catch(() => {}); await p.waitForTimeout(400);
  for (let i = 0; i < 25; i++) {
    const h = (await p.locator('h1').first().textContent({ timeout: 1500 }).catch(() => '')) || '';
    if (await p.getByRole('button', { name: 'Começar o meu ritual' }).count()) { fails += await check('Abertura/resultado'); break; }
    fails += await check('Abertura/' + h.trim().slice(0, 40));
    const opt = p.locator('.opts .opt, .scale .opt').first(); if (await opt.count()) { await opt.click({ force: true }).catch(() => {}); await p.waitForTimeout(150); }
    const c = p.getByRole('button', { name: /^Continuar$|Ver o meu resultado/ });
    if (await c.count() && await c.isEnabled()) { await c.click({ force: true }).catch(() => {}); await p.waitForTimeout(250); } else break;
  }
  await shot('ov-objetivos.png');
  fails += await check('Abertura/objetivos');
  await p.evaluate(() => { localStorage.setItem('nefesh-life-v2', JSON.stringify({ sample: false, intro: true, tourDone: true, consent: '2026-11-01', tipsSeen: { nutri: true, check: true, treino: true, home: true }, logs: {}, evals: [], ans: { name: 'Ana', sexo: 'f', idade: 35, altura: 165, peso: 64, objetivo: 'energia' }, planStart: new Date(Date.now() - 2 * 864e5).toLocaleDateString('en-CA') })); });
  await p.reload(); await p.waitForTimeout(1000); await sim();
  const c = p.getByRole('button', { name: /Continuar com (os )?meus dados/ }); if (await c.count()) { await c.click({ force: true }); await p.waitForTimeout(1200); }
  await shot('ov-inicio.png'); fails += await check('Início');
  const ci = p.getByRole('button', { name: /check-in/i }).first(); if (await ci.count()) { await ci.click({ force: true }).catch(() => {}); await p.waitForTimeout(600);
    const g = await p.evaluate(() => { const s = document.querySelector('.sticky-save'); const cb = document.querySelector('nav .coach-btn'); if (!s || !cb) return null; const b = [...s.querySelectorAll('button')].map((x) => x.getBoundingClientRect().bottom); return Math.round(cb.getBoundingClientRect().top - Math.max(...b)); });
    console.log('Check-in: botão Guardar fica', g, 'px acima do botão do Assistente'); if (g !== null && g < 8) fails++; await shot('ov-check.png'); }
  await p.locator('nav').getByRole('button', { name: 'Saúde', exact: true }).click({ force: true }); await p.waitForTimeout(500);
  for (const tab of ['Nutrição', 'Treino', 'Sono', 'Mente', 'Corpo', 'Cuidados']) {
    const t = p.getByRole('tab', { name: new RegExp(tab) }); if (!(await t.count())) continue;
    await t.first().click({ force: true }); await p.waitForTimeout(500); fails += await check('Saúde › ' + tab);
    if (tab === 'Mente') await shot('ov-mente.png');
  }
  await p.locator('nav .nav-coach').click({ force: true }); await p.waitForTimeout(800); fails += await check('Assistente');
  await shot('ov-assistente.png');
  for (const n of [/Evolução/, /Comunidade/]) { await p.locator('nav').getByRole('button', { name: n }).click({ force: true }); await p.waitForTimeout(500); fails += await check(String(n)); }
  await p.locator('.avatar').click({ force: true }); await p.waitForTimeout(500); fails += await check('Perfil');
  console.log('TOTAL tapados:', fails);
  await b.close(); process.exit(fails ? 1 : 0);
})();

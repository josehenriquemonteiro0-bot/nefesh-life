// Uso: node docs/ebook/pdf.cjs <pasta com os HTML gerados por build.py>
const { chromium } = require('playwright');
const dir = require('path').resolve(process.argv[2] || __dirname);
(async () => {
  const b = await chromium.launch();
  for (const ed of ['br', 'pt']) {
    const p = await b.newPage();
    await p.goto('file://' + dir + `/spirulina-na-cozinha-${ed}.html`, { waitUntil: 'load' });
    await p.evaluate(() => document.fonts.ready);
    await p.pdf({ path: dir + `/spirulina-na-cozinha-${ed}.pdf`, width: '210mm', height: '297mm', printBackground: true, preferCSSPageSize: true });
    await p.close();
  }
  await b.close();
})();

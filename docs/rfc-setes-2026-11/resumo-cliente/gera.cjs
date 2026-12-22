// Uso: python3 gera.py && node gera.cjs
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.goto('file://' + __dirname + '/resumo-entregas.html');
  await p.pdf({ path: __dirname + '/resumo-entregas-solutos.pdf', preferCSSPageSize: true, printBackground: true, displayHeaderFooter: true, headerTemplate: '<span></span>',
    footerTemplate: '<div style="font:8px Arial;color:#526373;width:100%;padding:0 15mm;display:flex;justify-content:space-between"><span>SOLUTOS — ISETES · Resumo das entregas</span><span>Página <span class="pageNumber"></span> de <span class="totalPages"></span></span></div>' });
  await b.close();
})();

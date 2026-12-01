// Mede a concordância da classificação NCM → redução de IBS/CBS com classificações de referência.
// Uso: node tests/validate_cclass.js            (usa tests/cclass_privado.json, fora do git)
//      node tests/validate_cclass.js --detalhe  (lista as maiores divergências)
// Formato: { casos: [{ nome, segmento, atividades?, peso: 'itens'|'receita', itens: [{ d, n, red, p }] }] }
const fs = require('fs'), path = require('path');
globalThis.localStorage = { getItem() { return null; }, setItem() {} };
for (const f of ['params', 'cclass_base', 'anvisa_base', 'cclass', 'ncm']) require(path.join(__dirname, '..', 'js', f + '.js'));
const arq = path.join(__dirname, 'cclass_privado.json');
if (!fs.existsSync(arq)) { console.log('Sem tests/cclass_privado.json — nada a validar.'); process.exit(0); }
const { casos } = JSON.parse(fs.readFileSync(arq, 'utf8'));
const detalhe = process.argv.includes('--detalhe');
let okTot = 0, nTot = 0;
for (const c of casos) {
  const ats = c.atividades || G().RTCClass.atividadesDoSegmento(c.segmento);
  let ok = 0, n = 0, pOk = 0, pTot = 0, redNosso = 0, redRef = 0;
  const dif = {};
  for (const it of c.itens) {
    const r = G().RTNcm.classificar(it.n, { atividades: ats }, it.d).red;
    const w = it.p || 1; n++; pTot += w; redNosso += w * r; redRef += w * it.red;
    if (Math.abs(r - it.red) < 0.5) { ok++; pOk += w; }
    else { const k = it.n.slice(0, 4) + ' ref ' + it.red + ' → nosso ' + r; const x = dif[k] || (dif[k] = { n: 0, p: 0, ex: it.d }); x.n++; x.p += w; }
  }
  okTot += ok; nTot += n;
  console.log(`${c.nome.padEnd(24)} itens ${String(n).padStart(6)}  mesma redução ${(ok / n * 100).toFixed(1)}%  (por ${c.peso === 'receita' ? 'receita' : 'item'}: ${(pOk / pTot * 100).toFixed(1)}%)  redução média ref ${(redRef / pTot).toFixed(2)}% × nosso ${(redNosso / pTot).toFixed(2)}%`);
  if (detalhe) Object.entries(dif).sort((a, b) => b[1].p - a[1].p).slice(0, 15).forEach(([k, x]) => console.log(`    ${k.padEnd(28)} ${String(x.n).padStart(5)} itens  ${(x.p / pTot * 100).toFixed(2)}%  ex.: ${String(x.ex).slice(0, 50)}`));
}
console.log(`TOTAL mesma redução: ${okTot}/${nTot} (${(okTot / nTot * 100).toFixed(1)}%)`);
function G() { return globalThis; }

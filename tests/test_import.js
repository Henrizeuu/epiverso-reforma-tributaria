// Testa o importador com as planilhas reais, no Node (mesmo código do navegador).
// Uso: node tests/test_import.js "<pasta com .xlsx>" [somente-notas]
const fs = require('fs'), path = require('path');
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } };
for (const f of ['params', 'engine', 'cclass_base', 'cclass', 'ncm', 'cnpj', 'xlsx', 'importer']) require(path.join(__dirname, '..', 'js', f + '.js'));
const { File } = require('buffer');
(async () => {
  const dir = process.argv[2];
  const so = process.argv[3];
  let nomes = fs.readdirSync(dir).filter(n => /\.xlsx$/i.test(n));
  if (so === 'notas') nomes = nomes.filter(n => /Notas/.test(n) && !/Itens/.test(n));
  if (so === 'itens') nomes = nomes.filter(n => /Itens/.test(n));
  const files = nomes.map(n => new File([fs.readFileSync(path.join(dir, n))], n));
  const t0 = Date.now();
  const res = await globalThis.RTImport.analisar(files, { onProgress: () => {} });
  console.log('tempo', ((Date.now() - t0) / 1000).toFixed(1) + 's', 'empresa', res.cnpjEmpresa, 'meses', res.nMeses, res.meses[0], res.meses[res.meses.length - 1]);
  res.arquivos.forEach(a => console.log('  arq', a.tipo.padEnd(6), String(a.linhas).padStart(7), 'cancel', a.canceladas, 'dup', a.duplicadas, a.nome.slice(0, 70), a.erro || ''));
  console.log('classes:'); Object.entries(res.acc.porClasse).sort((a, b) => b[1].valor - a[1].valor).forEach(([k, x]) => console.log('  ', k.padEnd(14), x.valor.toFixed(2).padStart(14), x.qtd, x.rotulo));
  console.log('canceladas', res.acc.canceladas, 'naoRealizadas', res.acc.naoRealizadas, 'ignoradas', res.acc.ignoradas);
  console.log('totais', res.totais);
  console.log('fornecedores', res.fornecedores, 'clientes', res.clientes);
  console.log('sugestao', res.sugestao);
  const comp = res.composicao.linhas;
  const red = comp.reduce((s, l) => s + l.pctReceita * (l.reducaoPct ?? 0), 0) / 100;
  const fontes = {}; comp.forEach(l => fontes[l.fonte] = (fontes[l.fonte] || 0) + l.pctReceita);
  console.log('NCMs', comp.length, 'reducao media', red.toFixed(3), 'fontes %receita', fontes);
  const bk = {}; comp.forEach(l => { const k = l.reducaoPct === null ? 'seg' : l.reducaoPct; bk[k] = (bk[k] || 0) + l.pctReceita; });
  console.log('buckets', bk);
  console.log('por mes', Object.fromEntries(Object.entries(res.acc.porMes).sort().map(([k, v]) => [k, Math.round(v.vendas)])));
  console.log('icms', res.acc.icms);
})().catch(e => { console.error(e); process.exit(1); });

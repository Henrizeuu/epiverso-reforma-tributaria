// Valida o motor contra as simulações de referência (tests/fixtures.json).
// Uso: node tests/validate.js [filtro] [--detalhe]
const fs = require('fs');
const path = require('path');
const E = require('../js/engine.js');
// fixtures.json: casos sintéticos (públicos). fixtures_privadas.json: casos de clientes reais — só local, fora do git.
const fx = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures.json'), 'utf8'));
const privadas = path.join(__dirname, 'fixtures_privadas.json');
if (fs.existsSync(privadas)) fx.push(...JSON.parse(fs.readFileSync(privadas, 'utf8')));
const filtro = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : null;
const det = process.argv.includes('--detalhe');

const mapReg = { SimplesUnificado: 'simplesUnificado', SimplesHibrido: 'simplesHibrido', LucroPresumido: 'lucroPresumido', LucroReal: 'lucroReal' };

function mapear(f) {
  const i = f.inputs;
  const fat = i.faturamentoMensal;
  let ats;
  if (i.atividades && i.atividades.length) {
    ats = i.atividades.map(a => ({
      nome: a.descricao, anexo: a.anexo, pct: fat ? a.receita / fat * 100 : 100,
      presKey: (a.perfil && a.perfil.presKey) || i.presKey || 'comercio',
      margemPct: a.perfil && a.perfil.percentualMargem != null ? a.perfil.percentualMargem : i.percentualMargem,
      servico: a.perfil ? a.perfil.ehServico : i.ehServico,
      restaurante: a.perfil ? a.perfil.ehRestaurante : i.ehRestaurante,
      sujeitaFatorR: a.sujeitaFatorR || i.sujeitaFatorR
    }));
  } else {
    ats = [{ nome: 'Atividade', anexo: i.anexo, pct: 100, presKey: i.presKey || 'comercio', margemPct: i.percentualMargem, servico: i.ehServico, restaurante: i.ehRestaurante, sujeitaFatorR: i.sujeitaFatorR }];
  }
  const aliq = {};
  (f.aliquotasReferencia || []).forEach(a => { aliq[a.ano] = { cbs: a.cbs, ibs: a.ibs }; });
  const comp = (i.composicao || []).map(c => ({ pctReceita: c.percentualReceita, reducaoPct: c.percentualReducao }));
  return {
    regimeAtual: mapReg[i.regimeAtual] || 'simplesUnificado', uf: i.uf,
    faturamentoMensal: fat, rbt12: i.rbt12,
    devolucoesPct: i.percentualDevolucoes, devolucoesNoDas: f.modo === "detalhado", cargaHojeInformada: i.cargaHojeInformada,
    exportacaoPct: i.percentualExportacao,
    atividades: ats, composicao: comp,
    comprasPct: i.percentualInsumos, outrasDespesasPct: i.percentualOutrasDespesas,
    fornecedorNormalPct: i.percentualFornecedorNormal, vendasPjNormalPct: i.percentualVendasPjNormal, vendasPjSimplesPct: i.percentualVendasPjSimplesOuSimei,
    folhaPct: i.percentualFolha, cppPct: i.cppPct != null ? i.cppPct * 100 : null,
    icmsEfetivoPct: i.icmsEfetivo != null ? i.icmsEfetivo * 100 : 0,
    icmsSobreReceita: !!i.ehRestaurante && f.modo === "rapido", segregarIcmsSt: !i.ehRestaurante,
    issEfetivoPct: i.issEfetivo != null ? i.issEfetivo * 100 : null, ipiPct: i.ipiEfetivo,
    receitaIs: i.receitaSujeitaIs, aliquotaIsPct: i.aliquotaIs,
    impeditivoSimples: i.impeditivoSimples, industriaZfm: i.industriaIncentivadaZfm,
    aliquotas: aliq
  };
}

let nOk = 0, nTot = 0, piores = [];
const regs = ['simplesUnificado', 'simplesHibrido', 'lucroPresumido', 'lucroReal'];
for (const f of fx) {
  if (filtro && !f.nome.includes(filtro)) continue;
  const inp = mapear(f);
  let r;
  try { r = E.simular(inp); } catch (e) { console.log('ERRO', f.nome, e.message, e.stack.split('\n')[1]); continue; }
  let maxRel = 0, maxInfo = '';
  const linhasRuins = [];
  for (const reg of regs) {
    for (const ano of Object.keys(f.esperado[reg] || {})) {
      const esp = f.esperado[reg][ano];
      const got = r.anos[ano] && r.anos[ano][reg];
      if (!got) continue;
      if (esp.elegivel !== got.elegivel) { linhasRuins.push(`${reg} ${ano} elegivel esp=${esp.elegivel} got=${got.elegivel}`); maxRel = Math.max(maxRel, 1); continue; }
      if (!esp.elegivel) continue;
      const d = Math.abs(esp.total - got.total), rel = esp.total ? d / esp.total : d;
      nTot++; if (rel < 0.001 || d < 0.05) nOk++;
      if (rel > maxRel) { maxRel = rel; maxInfo = `${reg} ${ano} esp=${esp.total.toFixed(2)} got=${got.total.toFixed(2)}`; }
      if (det || rel > 0.001) {
        const gl = {}; got.linhas.forEach(l => { gl[l.codigo] = l.valor; });
        for (const [k, v] of Object.entries(esp.linhas)) {
          const g = gl[k];
          if (g === undefined || Math.abs(g - v) > Math.max(0.05, Math.abs(v) * 0.001)) linhasRuins.push(`${reg} ${ano} ${k}: esp=${(+v).toFixed(2)} got=${g === undefined ? '—' : g.toFixed(2)}`);
        }
      }
    }
  }
  // melhores/recomendação
  const extra = [];
  if (f.melhoresPorAno) {
    const m0 = f.melhoresPorAno[0], g0 = r.melhoresPorAno[0];
    if (mapReg[m0.menorCarga] !== g0.menorCarga) extra.push(`menorCarga27 esp=${m0.menorCarga} got=${g0.menorCarga}`);
    if (mapReg[m0.maisEconomico] !== g0.maisEconomico) extra.push(`maisEconomico27 esp=${m0.maisEconomico} got=${g0.maisEconomico}`);
    if (m0.creditoMensalCliente != null && Math.abs(m0.creditoMensalCliente - (g0.creditoMensalCliente || 0)) > 1) extra.push(`credCliente esp=${m0.creditoMensalCliente.toFixed(2)} got=${(g0.creditoMensalCliente || 0).toFixed(2)}`);
  }
  if (f.recomendacao) {
    const re = f.recomendacao, rg = r.recomendacao;
    if (Math.abs(re.economiaTotalPercentual - rg.economiaTotalPercentual) > 0.002) extra.push(`economia esp=${(re.economiaTotalPercentual * 100).toFixed(2)}% got=${(rg.economiaTotalPercentual * 100).toFixed(2)}%`);
    if (mapReg[re.regimeRecomendado] !== rg.regimeRecomendado) extra.push(`recomendado esp=${re.regimeRecomendado} got=${rg.regimeRecomendado}`);
  }
  if (f.cargaHoje && Math.abs(f.cargaHoje.carga - r.cargaHoje.carga) > 0.05) extra.push(`cargaHoje esp=${f.cargaHoje.carga.toFixed(2)} got=${r.cargaHoje.carga.toFixed(2)}`);
  const status = maxRel < 0.001 ? 'OK ' : (maxRel < 0.01 ? '~  ' : 'XX ');
  console.log(`${status} ${f.nome.padEnd(34)} maxDif=${(maxRel * 100).toFixed(3)}% ${maxInfo} ${extra.join(' | ')}`);
  if ((det || maxRel >= 0.001) && linhasRuins.length) console.log('      ' + linhasRuins.slice(0, det ? 200 : 8).join('\n      '));
  piores.push([maxRel, f.nome]);
}
console.log(`\nTotais regime×ano dentro de 0,1%: ${nOk}/${nTot} (${(nOk / nTot * 100).toFixed(1)}%)`);

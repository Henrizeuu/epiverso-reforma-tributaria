/* Tela de resultado, laudo (resumido/detalhado) e exportação do detalhamento. */
(function (G) {
  'use strict';
  const P = G.RTParams, E = G.RTEngine;
  const R = () => G.RT;
  const h = s => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtR = v => (v === null || v === undefined || isNaN(v)) ? '—' : 'R$ ' + (+v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtP = (v, d = 2) => (v === null || v === undefined || isNaN(v)) ? '—' : (+v).toLocaleString('pt-BR', { maximumFractionDigits: d }) + '%';
  const REGN = { simplesUnificado: 'Simples Unificado', simplesHibrido: 'Simples Híbrido', lucroPresumido: 'Lucro Presumido', lucroReal: 'Lucro Real' };
  const REGL = { simplesUnificado: 'Simples Nacional — dentro do DAS', simplesHibrido: 'Simples Nacional — fora do DAS', lucroPresumido: 'Lucro Presumido', lucroReal: 'Lucro Real' };
  const REGD = { simplesUnificado: 'DAS único', simplesHibrido: 'DAS reduzido + IBS/CBS por fora', lucroPresumido: 'presunção + IBS/CBS', lucroReal: 'lucro real + IBS/CBS' };
  const REGC = { simplesUnificado: '#0a0a0a', simplesHibrido: '#71717a', lucroPresumido: '#a1a1aa', lucroReal: '#d4d4d8' };
  const TAGS = { lei: 'lei', oficial: 'oficial', media: 'média', dado: 'seu dado', premissa: 'premissa', metodo: 'método' };
  const expl = s => h(s || '').replace(/\{\{(\w+)\}\}/g, (m, k) => `<em class="${k}">${TAGS[k] || k}</em>`);
  const semTags = s => String(s || '').replace(/\{\{(\w+)\}\}/g, '');
  const regs = E.REG;
  const fmtCnpj = c => { c = String(c || '').replace(/\D/g, ''); return c.length === 14 ? c.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5') : c; };

  function textoReco(r) {
    const rec = r.recomendacao, m = rec.melhorCalculado, at = rec.regimeAtual;
    if (rec.nivel === 'nao' || m === at) return { titulo: `Em 2027: manter o ${REGN[at] === 'Simples Unificado' ? 'Simples Nacional' : REGN[at]}`, txt: 'O regime atual continua sendo o de menor custo total no horizonte da reforma (média 2030–2033).', classe: 'manter' };
    if (rec.nivel === 'empate') return { titulo: `Em 2027: empate técnico — ${REGN[m]} × ${REGN[at]}`, txt: `A diferença de custo total é menor que 1% (média 2030–2033): a decisão depende de fatores não tributários (caixa, obrigações acessórias, perfil dos clientes).`, classe: 'empate' };
    const verbo = rec.nivel === 'vale' ? 'migrar para o' : 'avaliar a migração para o';
    return { titulo: `Em 2027: ${verbo} ${REGN[m]}`, txt: `A migração ${rec.nivel === 'vale' ? 'vale a pena' : 'pode valer a pena'} no horizonte da reforma (custo total = tributos + honorários, média 2030–2033).${rec.mantemAte2033 ? ' E se mantém a melhor opção em toda a transição, até 2033.' : ' Confira a tabela ano a ano: a melhor opção muda durante a transição.'}`, classe: rec.nivel };
  }

  function graficoSvg(r, w = 760, hh = 260) {
    const anos = P.anos, pad = { l: 64, r: 10, t: 14, b: 34 };
    const vals = anos.flatMap(a => regs.map(k => r.anos[a][k].elegivel ? r.anos[a][k].total : 0));
    const max = Math.max(1, ...vals) * 1.08;
    const gw = (w - pad.l - pad.r) / anos.length, bw = gw * 0.78 / regs.length;
    const y = v => pad.t + (hh - pad.t - pad.b) * (1 - v / max);
    let s = `<svg viewBox="0 0 ${w} ${hh}" width="100%" xmlns="http://www.w3.org/2000/svg" style="max-width:${w}px">`;
    for (let i = 0; i <= 4; i++) { const v = max / 4 * i, yy = y(v); s += `<line x1="${pad.l}" x2="${w - pad.r}" y1="${yy}" y2="${yy}" stroke="#e5e7eb"/><text x="${pad.l - 6}" y="${yy + 4}" font-size="10" text-anchor="end" fill="#6b7280">R$ ${(v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}k</text>`; }
    anos.forEach((a, i) => {
      const x0 = pad.l + gw * i + gw * 0.11;
      regs.forEach((k, j) => { const it = r.anos[a][k]; if (!it.elegivel) return; const yy = y(it.total); s += `<rect x="${x0 + j * bw}" y="${yy}" width="${bw - 2}" height="${Math.max(0, hh - pad.b - yy)}" fill="${REGC[k]}" rx="2"><title>${REGN[k]} ${a}: ${fmtR(it.total)}</title></rect>`; });
      s += `<text x="${pad.l + gw * i + gw / 2}" y="${hh - pad.b + 16}" font-size="11" text-anchor="middle" fill="#374151">${a}</text>`;
    });
    const hoje = r.cargaHoje.carga; if (hoje) { const yy = y(hoje); s += `<line x1="${pad.l}" x2="${w - pad.r}" y1="${yy}" y2="${yy}" stroke="#111827" stroke-dasharray="4 3"/><text x="${w - pad.r}" y="${yy - 4}" font-size="10" text-anchor="end" fill="#111827">hoje (2026) ${fmtR(hoje)}</text>`; }
    s += '</svg>';
    return s + `<div class="legenda" style="justify-content:center">${regs.map(k => `<span style="--c:${REGC[k]}">${REGN[k]}</span>`).join('')}</div>`;
  }

  function barra(itens, tot) { return R().barraHtml(itens, tot); }

  function vetores(r, F) {
    const n = r.norm, al = n.aliq[2033], cf = R().composicaoFinal(F);
    const tcf = cf.reduce((s, x) => s + x.pctReceita, 0) || 1;
    const bk = {}; cf.forEach(x => { const k = +x.reducaoPct; bk[k] = (bk[k] || 0) + x.pctReceita / tcf * 100; });
    const corR = k => k >= 100 ? '#16a34a' : k <= 0 ? '#ef4444' : '#0a0a0a';
    const rot = k => k >= 100 ? 'Alíquota zero (−100%)' : k <= 0 ? `Alíquota cheia (~${fmtP((al.cbs + al.ibs) * 100, 1)})` : `Redução ${fmtP(k, 1)}`;
    const margem = n.atividades.reduce((s, a) => s + a.w * a.margem, 0);
    const pjn = n.pjn * 100, pjs = n.pjs * 100;
    return `<div class="grid g4">
      <div class="kpi"><small>Receita mensal</small><b>${fmtR(n.R)}</b><span>faturamento médio</span></div>
      <div class="kpi"><small>RBT12 · 12 meses</small><b>${fmtR(n.rbt12)}</b><span>base das faixas</span></div>
      <div class="kpi"><small>Alíquota IBS/CBS (2033)</small><b>${fmtP((al.cbs + al.ibs) * 100, 2)}</b><span>IBS ${fmtP(al.ibs * 100, 2)} + CBS ${fmtP(al.cbs * 100, 2)}</span></div>
      <div class="kpi"><small>Redução de alíquota</small><b>${fmtP(n.r * 100, 3)}</b><span>média efetiva (fora do DAS)</span></div>
      <div class="kpi"><small>Margem considerada</small><b>${fmtP(margem * 100, 2)}</b><span>lucro antes dos impostos</span></div>
      <div class="kpi"><small>Folha / receita</small><b>${fmtP(n.folha * 100, 2)}</b><span>base da CPP · CPP ${fmtP(n.cpp * 100, 2)}</span></div>
      <div class="kpi"><small>Compras / receita</small><b>${fmtP(n.c * 100, 2)}</b><span>base de crédito</span></div>
      <div class="kpi"><small>ICMS efetivo</small><b>${fmtP(n.icms * 100, 2)}</b><span>no regime regular</span></div>
    </div>
    <div class="grid g3" style="margin-top:12px">
      <div><b>Clientes (% PJ)</b>${barra([['PJ fora do Simples', pjn, '#0a0a0a'], ['PJ Simples/SIMEI', pjs, '#a1a1aa'], ['Pessoas físicas e outros', Math.max(0, 100 - pjn - pjs), '#e4e4e7']], 100)}<p class="pequeno muted">${fmtP(pjn, 2)} do faturamento vai para empresas fora do Simples, que aproveitam o crédito integral de IBS/CBS.</p></div>
      <div><b>Fornecedores (geram crédito)</b>${barra([['Fora do Simples — crédito integral', n.fn * 100, '#0a0a0a'], ['Do Simples — crédito limitado', (1 - n.fn) * 100, '#a1a1aa']], 100)}<p class="pequeno muted">${fmtP(n.fn * 100, 2)} das compras são de fornecedores fora do Simples. Compras somam ${fmtP(n.c * 100, 2)} da receita.</p></div>
      <div><b>Reduções de alíquota</b>${barra(Object.entries(bk).sort((a, b) => b[0] - a[0]).map(([k, v]) => [rot(+k), v, corR(+k)]), 100)}<p class="pequeno muted">Redução média efetiva de ${fmtP(n.r * 100, 3)} sobre o IBS/CBS — benefício que vale fora do DAS.</p></div>
    </div>`;
  }

  function tabelaAnoHtml(r, ano) {
    const y = r.anos[ano];
    return `<div class="grid g2" style="padding:10px">${regs.map(k => { const it = y[k]; if (!it.elegivel) return `<div class="card"><div class="cab"><h2>${REGN[k]}</h2></div><div class="corpo muted">Inelegível: ${h(it.motivo || '')}</div></div>`; return `<div class="card"><div class="cab"><h2 style="border-color:${REGC[k]}">${REGN[k]} — ${ano}</h2><b>${fmtR(it.total)}</b></div><div class="corpo" style="padding:0"><table>${it.linhas.map(l => `<tr class="${l.memoria ? 'mem' : ''}"><td>${h(l.descricao)}<div class="expl">${expl(l.explicacao)}</div></td><td class="n" style="${l.informativo ? 'color:#6b7280' : ''}">${fmtR(l.valor)}</td></tr>`).join('')}<tr class="tot"><td>Total do mês</td><td class="n">${fmtR(it.total)}</td></tr></table></div></div>`; }).join('')}</div>`;
  }

  function demonstrativoIrpj(r) {
    const lr = r.anos[2027].lucroReal.apuracao, lp = r.anos[2027].lucroPresumido.elegivel ? r.anos[2027].lucroPresumido.apuracao : null;
    let s = `<div class="grid g2"><div><h3>Lucro Real — estimado por premissas (valores anuais)</h3><table>
      <tr><td>Lucro antes do IRPJ/CSLL (LAIR) — margem ${fmtP(lr.margemPct * 100, 2)} × receita</td><td class="n">${fmtR(lr.lair)}</td></tr>
      <tr><td>(+) Adições líquidas — premissa de +${fmtP(P.adicoesLucroReal * 100, 0)} do LAIR</td><td class="n">${fmtR(lr.adicoes)}</td></tr>
      <tr class="tot"><td>(=) Base estimada do IRPJ e da CSLL</td><td class="n">${fmtR(lr.base)}</td></tr>
      <tr><td>IRPJ · 15% da base</td><td class="n">${fmtR(lr.irpj15)}</td></tr>
      <tr><td>(+) Adicional · 10% do que excede R$ 240.000/ano</td><td class="n">${fmtR(lr.adicional)}</td></tr>
      <tr class="tot"><td>(=) IRPJ estimado (${fmtR(lr.irpj / 12)}/mês)</td><td class="n">${fmtR(lr.irpj)}</td></tr>
      <tr class="tot"><td>CSLL · 9% da base (${fmtR(lr.csll / 12)}/mês)</td><td class="n">${fmtR(lr.csll)}</td></tr></table></div>`;
    if (lp) s += `<div><h3>Lucro Presumido — exato pela lei (valores anuais)</h3><table>
      ${lp.parcelas.map(p => `<tr><td>${h(p.nome)}: ${fmtR(p.receitaAno)} × ${fmtP(p.presIrpj * 100, 2)} (IRPJ) / ${fmtP(p.presCsll * 100, 2)} (CSLL)</td><td class="n"></td></tr>`).join('')}
      <tr><td>Base do IRPJ — presunção de ${fmtP(lp.presuncaoIrpj * 100, 2)} × receita</td><td class="n">${fmtR(lp.baseIrpj)}</td></tr>
      <tr><td>IRPJ · 15% da base</td><td class="n">${fmtR(lp.irpj15)}</td></tr>
      <tr><td>(+) Adicional · 10% do que excede R$ 240.000/ano</td><td class="n">${fmtR(lp.adicional)}</td></tr>
      <tr class="tot"><td>(=) IRPJ (${fmtR(lp.irpj / 12)}/mês)</td><td class="n">${fmtR(lp.irpj)}</td></tr>
      <tr><td>Base da CSLL — presunção de ${fmtP(lp.presuncaoCsll * 100, 2)} × receita</td><td class="n">${fmtR(lp.baseCsll)}</td></tr>
      <tr class="tot"><td>(=) CSLL · 9% da base (${fmtR(lp.csll / 12)}/mês)</td><td class="n">${fmtR(lp.csll)}</td></tr></table></div>`;
    return s + '</div>';
  }

  function oportunidades(r, interativo) {
    if (!r.gatilhos.length) return '<p class="muted">Nenhuma alavanca adicional relevante identificada com as premissas atuais.</p>';
    const o = r.cenarioOtimizado;
    return `${o ? `<div class="reco ok"><div><small>OPORTUNIDADE DE OTIMIZAÇÃO</small><h2>−${fmtP(o.economiaPercentual * 100, 1)} de carga no ${REGN[o.regime]}</h2><p>Economia estimada de −${fmtR(o.economiaMensal)}/mês → ${fmtR(o.economiaMensal * 12)}/ano, adotando as providências abaixo em conjunto (os impactos individuais não se somam).</p></div>${interativo ? '<div class="num"><button class="btn" onclick="RT.aplicarOtimizado()">Ver o cenário otimizado →</button></div>' : ''}</div>` : ''}
    <table><tr><th>Alavanca</th><th>Hoje → Meta</th><th class="n">Impacto estimado</th><th>Esforço</th><th>Responsável</th>${interativo ? '<th></th>' : ''}</tr>
    ${r.gatilhos.map((g, i) => `<tr><td><b>${h(g.titulo)}</b><div class="expl">${h(g.texto || '')}</div></td><td>${fmtP(g.valorAtual * 100, 1)} → ${fmtP(g.valorAlvo * 100, 1)}</td><td class="n">−${fmtR(g.economiaMensal)}/mês (−${fmtP(g.economiaPercentual * 100, 1)})<br><span class="muted pequeno">no ${REGN[g.regime]}</span></td><td>${h(g.esforco)}</td><td>${g.responsavel === 'contador' ? 'Contador' : 'Ação do cliente'}</td>${interativo ? `<td><button class="btn peq" onclick="RT.gatilho(${i})">Simular</button></td>` : ''}</tr>`).join('')}</table>`;
  }

  function asIsToBe(r) {
    const rec = r.recomendacao, m = rec.melhorCalculado;
    return `<div class="grid g3">
      <div class="kpi"><small>Hoje</small><b>${fmtR(r.cargaHoje.carga)}/mês</b><span>Hoje (2026) no ${REGN[r.cargaHoje.regime] || REGN[rec.regimeAtual]}${r.cargaHoje.informada ? ' (informada)' : ''}. ${rec.regimeAtual === 'simplesUnificado' ? 'Em 2027, mantido o regime, a guia praticamente não muda: PIS/COFINS e ICMS viram CBS/IBS por dentro do DAS.' : ''}</span></div>
      <div class="kpi"><small>Inércia</small><b>${fmtR(rec.inercia)}/mês</b><span>Mantendo o regime atual até o fim da transição (média 2030–2033, regime pleno da reforma).</span></div>
      <div class="kpi"><small>Otimização</small><b>${m === rec.regimeAtual ? 'manter' : REGN[m]}</b><span>${m === rec.regimeAtual ? 'O regime atual já é o de menor custo.' : `2027–2033: ${REGN[m]} — economia ~${fmtR(rec.economiaAnualMedia)}/ano`}</span></div></div>`;
  }

  function splitHtml(r) {
    const sp = r.splitPayment; if (!sp) return '';
    return `<p class="muted">Com a reforma, a CBS e o IBS da própria venda são recolhidos na fonte (split payment) no momento do pagamento — esse valor deixa de entrar no caixa. Valores de 2027, sem média, para o ${REGN[sp.regime]}.</p>
    <div class="grid g3"><div class="kpi"><small>CBS+IBS recolhido na fonte</small><b>${fmtR(sp.debitoMensal)}/mês</b><span>${fmtR(sp.anual)}/ano vão direto ao Fisco</span></div>
    <div class="kpi"><small>Capital de giro que deixa de circular</small><b>${fmtR(sp.anual)}</b><span>${fmtR(sp.debitoMensal)}/mês imobilizados (prazo ~${sp.prazo} dias) × 12</span></div>
    <div class="kpi"><small>Custo financeiro estimado</small><b>${fmtR(sp.custoFinanceiroAno)}/ano</b><span>${fmtR(sp.debitoMensal)} × ${fmtP(sp.custoCapital * 100, 1)} a.a. (custo de capital)</span></div></div>
    <p class="pequeno muted">Dentro do DAS (Simples Unificado): R$ 0 recolhido na fonte — a CBS/IBS segue no DAS mensal e o caixa é preservado. Fora do DAS / Presumido / Real: sujeito ao split.</p>`;
  }

  // aviso de responsabilidade (laudo, resultado e planilha)
  const AVISO = [
    'Este estudo é uma projeção para planejamento, feita a partir das premissas informadas ou apuradas nos documentos fiscais disponibilizados. Não é apuração de tributos nem garantia de resultado.',
    'A regulamentação da reforma (LC 214/2025, LC 227/2026, regulamentos do Comitê Gestor do IBS e da Receita Federal e resoluções do Senado sobre as alíquotas de referência) ainda está em curso. As alíquotas de 2027 a 2033 usadas aqui são de referência e podem mudar, alterando os valores projetados.',
    'A classificação de cada produto ou serviço (NCM/NBS, CST e cClassTrib) e o enquadramento em reduções, alíquota zero ou regimes específicos devem ser confirmados item a item. A lista oficial de medicamentos com alíquota zero (art. 146) ainda não foi publicada.',
    'A decisão de regime e de operação deve considerar fatores não modelados (fluxo de caixa, obrigações acessórias, perfil dos clientes, contratos e mudanças futuras na operação) e ser tomada com o profissional responsável, a quem cabe a análise técnica e a responsabilidade pelo parecer.'
  ];
  const tabelasTxt = () => { const V = G.RTVersoes || {}; return 'Tabelas oficiais: classificação tributária IBS/CBS ' + ((V.cclass || {}).atualizadoEm || (G.RTCClassBase || {}).versao || '—') + '; medicamentos CMED/Anvisa ' + ((V.anvisa || {}).atualizadoEm || (G.RTAnvisaBase || {}).versao || '—') + '.'; };
  const avisoHtml = (titulo) => `<div class="aviso"><b>${titulo || 'Limitações e responsabilidade'}</b><ul>${AVISO.map(t => `<li>${t}</li>`).join('')}</ul><p>${tabelasTxt()}</p></div>`;

  function resultadoHtml(r, F, emp, o) {
    const rec = r.recomendacao, tr = textoReco(r), ano = o.ano || 2027, y = r.anos[ano];
    const atual = rec.regimeAtual, totAtual = y[atual] && y[atual].elegivel ? y[atual].total : null;
    const melhorAno = r.melhoresPorAno.find(m => m.ano === ano);
    const margem = r.norm.atividades.reduce((s, a) => s + a.w * a.margem, 0);
    return `<div class="linha"><div><h1>${h(emp.nome || 'Empresa')} — ${h(F.nomeCenario || '')}</h1>
      <p class="sub">${F.modo === 'detalhado' ? 'Cálculo detalhado · planilhas' : 'Cálculo rápido · estimativas'} · ${h(fmtCnpj(emp.cnpj))} · ${new Date().toLocaleString('pt-BR')} · folha ${fmtP(r.norm.folha * 100, 2)} · margem ${fmtP(margem * 100, 2)}</p></div><span class="esp"></span>
      <button class="btn" onclick="RT.ir('form')">Editar premissas</button><button class="btn" onclick="RT.salvarSim()">Salvar</button><button class="btn lar" onclick="RT.gerarLaudo(false)">Gerar laudo</button><button class="btn" onclick="RT.gerarLaudo(true)">Relatório detalhado</button><button class="btn pri" onclick="RT.exportarXlsx()">Exportar detalhamento (.xlsx)</button></div>
    ${r.avisos.map(a => `<div class="alerta">${h(a.texto)}</div>`).join('')}
    <div class="reco"><div><small>RECOMENDAÇÃO · AÇÃO IMEDIATA (2027)</small><h2>${h(tr.titulo)}</h2><p>${h(tr.txt)}</p></div><div class="num"><small>Economia no custo total</small><b>${fmtP(rec.economiaTotalPercentual * 100, 1)}</b><small>Economia de tributo: ${fmtP(rec.economiaTributoPercentual * 100, 1)}</small></div></div>
    <div class="card"><div class="cab"><h2>Da situação atual (as is) ao futuro até 2033 (to be)</h2></div><div class="corpo">${asIsToBe(r)}</div></div>
    <div class="card"><div class="cab"><h2>Oportunidades de otimização</h2></div><div class="corpo">${oportunidades(r, true)}</div></div>
    <div class="card"><div class="cab"><h2>Vetores de decisão · parâmetros do cálculo</h2></div><div class="corpo">${vetores(r, F)}</div></div>
    <div class="card"><div class="cab"><h2>Os 4 regimes lado a lado — carga mensal em ${ano}</h2><div class="chips">${P.anos.map(a => `<button class="${a === ano ? 'on' : ''}" onclick="RT.setAno(${a})">${a}</button>`).join('')}</div></div><div class="corpo"><div class="regs">
      ${regs.map(k => { const it = y[k]; const best = melhorAno && melhorAno.menorCarga === k; const df = (totAtual && it.elegivel && k !== atual) ? (it.total - totAtual) / totAtual * 100 : null; return `<div class="reg ${best ? 'melhor' : ''} ${it.elegivel ? '' : 'inel'}"><div class="nm"><span style="color:${REGC[k]}">●</span> ${REGN[k]}</div><div class="ds">${REGD[k]}${k === atual ? ' · seu regime atual (base)' : ''}</div><div class="vl">${it.elegivel ? fmtR(it.total) + '<small style="font-size:12px;font-weight:400">/mês</small>' : 'inelegível'}</div><div class="df">${df === null ? (k === atual ? '<span class="tag cinza">SEU HOJE</span>' : '') : (df < 0 ? `<span class="ok">Redução de ${fmtP(-df, 2)}</span>` : `<span class="erro">Aumento de ${fmtP(df, 2)}</span>`)} ${best ? '<span class="tag verde">menor carga</span>' : ''}</div></div>`; }).join('')}
      </div>${melhorAno && melhorAno.candidatoFora ? `<div class="info">Clientes PJ: recolhendo por fora (${REGN[melhorAno.candidatoFora]}) seus clientes ganhariam ${fmtR(melhorAno.creditoMensalCliente)}/mês de crédito, contra um aumento de carga de ${fmtR(melhorAno.aumentoCargaMensal)}/mês. ${melhorAno.empateTecnico ? '<b>Empate técnico.</b>' : melhorAno.foraVant ? '<b>Vale recolher por fora</b> — o crédito ao cliente supera o custo.' : 'O crédito não compensa o aumento.'}</div>` : ''}</div></div>
    <div class="card"><div class="cab"><h2>Carga mensal ano a ano</h2><span class="muted pequeno">● menor carga do ano · clique em "detalhar" para a memória de cálculo</span></div><div class="corpo" style="padding:0"><table>
      <tr><th>Ano</th>${regs.map(k => `<th class="n">${REGN[k]}</th>`).join('')}<th class="n">CBS + IBS</th><th></th></tr>
      ${P.anos.map(a => { const m = r.melhoresPorAno.find(x => x.ano === a); const al = r.norm.aliq[a]; return `<tr><td><b>${a}</b></td>${regs.map(k => `<td class="n">${r.anos[a][k].elegivel ? fmtR(r.anos[a][k].total) + (m.menorCarga === k ? ' <span style="color:#10b981">●</span>' : '') : '—'}</td>`).join('')}<td class="n">${fmtP((al.cbs + al.ibs) * 100, 2)}</td><td><button class="btn peq" onclick="RT.toggleDet(${a})">${o.aberto[a] ? 'fechar' : 'detalhar'}</button></td></tr>${o.aberto[a] ? `<tr class="det"><td colspan="7">${tabelaAnoHtml(r, a)}</td></tr>` : ''}`; }).join('')}
      <tr class="tot"><td>Média 2030–33</td>${regs.map(k => `<td class="n">${r.resumo[k].elegivel ? fmtR(r.resumo[k].media3033) : '—'}</td>`).join('')}<td></td><td></td></tr></table></div></div>
    <div class="card"><div class="cab"><h2>Comparativo visual</h2></div><div class="corpo">${graficoSvg(r)}</div></div>
    <div class="card"><div class="cab"><h2>Split payment — impacto no caixa</h2></div><div class="corpo">${splitHtml(r)}</div></div>
    <div class="card"><div class="cab"><h2>Apuração do IRPJ e da CSLL (memória de cálculo)</h2></div><div class="corpo">${demonstrativoIrpj(r)}</div></div>
    ${o.imp ? `<div class="card"><div class="cab"><h2>Origem dos dados (planilhas)</h2></div><div class="corpo pequeno">${h(o.imp.texto || '')}. Canceladas removidas: ${(o.imp.canceladas || {}).linhas || 0} itens/${(o.imp.canceladas || {}).qtd || 0} notas.</div></div>` : ''}
    <p class="pequeno muted">Premissas: alíquota de referência 2033 IBS+CBS ${fmtP((r.norm.aliq[2033].cbs + r.norm.aliq[2033].ibs) * 100, 2)}; transição da LC 214/2025 (CBS a partir de 2027; IBS crescendo de 2029 a 2033; ICMS/ISS reduzindo 10% ao ano de 2029 a 2032 e extintos em 2033). Estimativas direcionais — não substituem a apuração formal de cada período.</p>${avisoHtml()}`;
  }

  // ---------------- laudo (documento) ----------------
  function laudoHtml(r, F, emp, o) {
    const cfg = o.config || {}, rec = r.recomendacao, tr = textoReco(r), det = !!o.detalhado;
    const hoje = new Date().toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
    const nome = h(emp.nome || 'Empresa');
    const css = `body{font-family:Inter,"Segoe UI",Arial,sans-serif;color:#20242e;max-width:900px;margin:24px auto;padding:0 24px;font-size:13.5px;line-height:1.5}h1{color:#0a0a0a;font-size:22px}h2{color:#0a0a0a;font-size:16px;border-bottom:2px solid #0a0a0a;padding-bottom:4px;margin-top:26px}h3{color:#0a0a0a;font-size:14px}table{border-collapse:collapse;width:100%;margin:8px 0}td,th{border:1px solid #e4e4e7;padding:5px 7px;font-size:12.5px;vertical-align:top}th{background:#fafafa;text-align:left}td.n,th.n{text-align:right;white-space:nowrap}tr.tot td{font-weight:700;background:#fafbff}tr.mem td{color:#555}.reco{background:#0a0a0a;color:#fff;padding:14px 18px;border-radius:8px}.reco h2{color:#fff;border:0;margin:4px 0}.kpi{border:1px solid #e4e4e7;border-radius:6px;padding:8px}.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.g3{grid-template-columns:repeat(3,1fr)}.g2{grid-template-columns:1fr 1fr}.kpi small{color:#6b7280;font-size:10.5px;text-transform:uppercase}.kpi b{display:block;font-size:15px}.kpi span{font-size:11.5px;color:#6b7280}.barra{height:10px;display:flex;border-radius:5px;overflow:hidden;background:#eee;margin:4px 0}.barra i{display:block}.legenda span{margin-right:10px;font-size:11.5px}.legenda span::before{content:"■ ";color:var(--c)}.expl{font-size:11px;color:#555}.expl em{font-style:normal;font-size:9.5px;background:#eef2ff;padding:0 4px;border-radius:4px}.muted{color:#6b7280}.pequeno{font-size:11.5px}.tag{font-size:11px;background:#eef2ff;padding:1px 6px;border-radius:8px}.barbtn{position:sticky;top:0;background:#fff;padding:8px 0;border-bottom:1px solid #eee;display:flex;gap:8px}.barbtn button{padding:7px 12px;border:1px solid #0a0a0a;background:#0a0a0a;color:#fff;border-radius:6px;cursor:pointer}.quebra{page-break-before:always}.aviso-lista li{font-size:12.5px;margin:3px 0}@media print{.barbtn{display:none}body{margin:0;max-width:none}}`;
    const anosTab = `<table><tr><th>Ano</th>${regs.map(k => `<th class="n">${REGN[k]}</th>`).join('')}</tr>${P.anos.map(a => { const m = r.melhoresPorAno.find(x => x.ano === a); return `<tr><td>${a}</td>${regs.map(k => `<td class="n">${r.anos[a][k].elegivel ? fmtR(r.anos[a][k].total) + (m.menorCarga === k ? ' ●' : '') : '—'}</td>`).join('')}</tr>`; }).join('')}<tr class="tot"><td>Média 2030–33</td>${regs.map(k => `<td class="n">${r.resumo[k].elegivel ? fmtR(r.resumo[k].media3033) : '—'}</td>`).join('')}</tr></table><p class="pequeno">● menor carga do ano</p>`;
    let corpo = `<div class="barbtn"><button onclick="window.print()">Imprimir / salvar em PDF</button><button onclick="baixarDoc()">Baixar .doc (Word)</button></div>
      <p><b>${h(cfg.escritorio || 'Escritório de Contabilidade')}</b><br>${h(cfg.cidade ? cfg.cidade + ', ' : '')}${hoje}</p>
      <p>À<br><b>${nome}</b><br>CNPJ ${h(fmtCnpj(emp.cnpj))}</p><p><b>REF.: Estudo de impacto da Reforma Tributária${det ? ' — relatório detalhado' : ''}</b></p>
      <h2>Introdução</h2><p>A Emenda Constitucional nº 132/2023 e a Lei Complementar nº 214/2025 instituíram a reforma da tributação sobre o consumo. PIS, COFINS, ICMS, ISS e IPI serão substituídos por um IVA dual — a CBS (federal) e o IBS (estados e municípios) —, acrescido do Imposto Seletivo (IS) sobre bens prejudiciais à saúde e ao meio ambiente.</p>
      <p>A migração é gradual entre 2027 e 2033: em 2027 a CBS passa a ser cobrada e extinguem-se PIS e COFINS; o IBS é implantado progressivamente de 2029 a 2033, enquanto ICMS e ISS são reduzidos no mesmo ritmo, até a extinção. Em 2033 o novo sistema estará pleno, com alíquota de referência estimada em ${fmtP((r.norm.aliq[2033].cbs + r.norm.aliq[2033].ibs) * 100, 1)}.</p>
      <p>Este estudo projeta, ano a ano, o impacto da reforma sobre a ${nome}, comparando os regimes Simples Nacional (com IBS/CBS dentro e fora do DAS), Lucro Presumido e Lucro Real. Os valores são estimativas direcionais com base nas premissas informadas e na legislação vigente — não substituem a apuração formal de cada período.</p>
      <div class="reco"><small>RECOMENDAÇÃO · AÇÃO IMEDIATA (2027)</small><h2>${h(tr.titulo)}</h2><p>${h(tr.txt)}</p><p>Economia no custo total: <b>${fmtP(rec.economiaTotalPercentual * 100, 1)}</b> · Economia de tributo: <b>${fmtP(rec.economiaTributoPercentual * 100, 1)}</b></p></div>
      <h2>1. Da situação atual (as is) ao futuro até 2033 (to be)</h2>${asIsToBe(r)}
      <h2>2. Vetores de decisão · parâmetros do cálculo</h2>${vetores(r, F)}
      <h2>3. Carga tributária mensal por regime — ano a ano</h2>${anosTab}
      <h2>4. Comparativo visual (tributos)</h2>${graficoSvg(r, 760, 240)}
      <h2>5. Split payment — impacto no caixa</h2>${splitHtml(r)}
      <h2>6. Apuração do IRPJ e da CSLL (memória de cálculo)</h2>${demonstrativoIrpj(r)}
      <h2>7. Oportunidades de otimização</h2><p>Além da escolha do regime, a projeção identificou ajustes na operação capazes de reduzir a carga estimada — dependem de decisão e execução e foram mensurados sobre as mesmas premissas (média 2030–2033).</p>${oportunidades(r, false)}`;
    if (det) {
      corpo += `<h2 class="quebra">8. Memória de cálculo — ano a ano, linha a linha</h2>`;
      for (const a of P.anos) {
        corpo += `<h3>${a} — alíquota de referência CBS ${fmtP(r.norm.aliq[a].cbs * 100, 2)} + IBS ${fmtP(r.norm.aliq[a].ibs * 100, 2)}; ICMS/ISS remanescente ${fmtP(P.fatorTransicao[a] * 100, 0)}</h3><table><tr><th>Regime / linha</th><th class="n">Valor (R$/mês)</th><th>Como foi calculado</th></tr>`;
        for (const k of regs) { const it = r.anos[a][k]; if (!it.elegivel) { corpo += `<tr><td><b>${REGN[k]}</b></td><td class="n">—</td><td>Inelegível: ${h(it.motivo || '')}</td></tr>`; continue; } corpo += `<tr class="tot"><td>${REGN[k]}</td><td class="n">${fmtR(it.total)}</td><td></td></tr>` + it.linhas.map(l => `<tr class="${l.memoria ? 'mem' : ''}"><td>${h(l.descricao)}</td><td class="n">${fmtR(l.valor)}</td><td class="expl">${expl(l.explicacao)}</td></tr>`).join(''); }
        corpo += '</table>';
      }
      corpo += `<h2>9. Premissas e parâmetros utilizados</h2><table>${premissasLinhas(r, F).map(([k, v]) => `<tr><td>${h(k)}</td><td>${h(v)}</td></tr>`).join('')}</table>`;
      const d = r.anos[2027].simplesUnificado.das;
      if (d && d.detalheAtiv) corpo += `<h3>Simples Nacional — enquadramento</h3><table><tr><th>Atividade</th><th>Anexo</th><th>Faixa</th><th class="n">Alíquota efetiva</th><th>Partilha 2027 (%)</th></tr>${d.detalheAtiv.map(x => `<tr><td>${h(x.nome)}</td><td>${h(x.anexo)}${x.anexo !== x.anexoOriginal ? ' (de ' + h(x.anexoOriginal) + ')' : ''}</td><td>${x.faixa}ª</td><td class="n">${fmtP(x.aliq * 100, 3)}</td><td class="pequeno">${Object.entries(x.partilha).filter(([, v]) => v > 0).map(([kk, v]) => kk.toUpperCase() + ' ' + (+v).toLocaleString('pt-BR', { maximumFractionDigits: 3 })).join(' · ')}</td></tr>`).join('')}</table>`;
      const cf = R().composicaoFinal(F);
      corpo += `<h3>Composição da receita usada (redução de IBS/CBS)</h3><table><tr><th>Item</th><th class="n">% da receita</th><th class="n">Redução</th></tr>${cf.slice(0, 300).map(x => `<tr><td>${h(x.descricao)}</td><td class="n">${fmtP(x.pctReceita, 3)}</td><td class="n">${fmtP(x.reducaoPct, 1)}</td></tr>`).join('')}</table>`;
      if (o.imp) {
        const im = o.imp;
        corpo += `<h2>10. Origem dos dados — planilhas de documentos fiscais</h2><p>${h(im.texto || '')}. CNPJ identificado: ${h(fmtCnpj(im.cnpj))}. Canceladas removidas: ${(im.canceladas || {}).linhas || 0} itens e ${(im.canceladas || {}).qtd || 0} notas (${fmtR((im.canceladas || {}).valor)}).</p>
        <table><tr><th>Classe</th><th class="n">Valor</th><th class="n">Linhas</th></tr>${Object.values(im.porClasse || {}).sort((a, b) => b.valor - a.valor).map(c => `<tr><td>${h(c.rotulo)}</td><td class="n">${fmtR(c.valor)}</td><td class="n">${c.qtd}</td></tr>`).join('')}</table>
        <table><tr><th>Mês</th><th class="n">Vendas</th><th class="n">Devoluções</th><th class="n">Compras</th></tr>${Object.keys(im.porMes || {}).sort().map(m => `<tr><td>${h(m)}</td><td class="n">${fmtR(im.porMes[m].vendas)}</td><td class="n">${fmtR(im.porMes[m].devolucoes)}</td><td class="n">${fmtR(im.porMes[m].compras)}</td></tr>`).join('')}</table>`;
      }
    }
    corpo += `<h2>Limitações e responsabilidade</h2><ul class="aviso-lista">${AVISO.map(t => `<li>${t}</li>`).join('')}</ul><p class="pequeno">${tabelasTxt()}</p>`;
    corpo += `<h2>Considerações finais</h2><p>Com base nas premissas analisadas, ${rec.melhorCalculado === rec.regimeAtual ? `o caminho recomendado é manter o ${REGN[rec.regimeAtual]}` : `o caminho recomendado é ${REGN[rec.melhorCalculado]}, com economia estimada de ${fmtP(rec.economiaTotalPercentual * 100, 1)} no custo total no regime pleno (média 2030–2033)`}.</p><p>Colocamo-nos à disposição para esclarecimentos adicionais.</p><p>Atenciosamente,</p><p style="margin-top:40px">______________________________<br><b>${h(cfg.responsavel || 'Responsável técnico')}</b>${cfg.registro ? '<br>' + h(cfg.registro) : ''}<br>${h(cfg.escritorio || '')}</p>`;
    const doc = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Laudo — ${nome}</title><style>${css}</style></head><body>${corpo}<script>function baixarDoc(){var c=document.documentElement.cloneNode(true);var b=c.querySelector('.barbtn');if(b)b.remove();var s=c.querySelectorAll('script');s.forEach(function(x){x.remove()});var blob=new Blob(['\\ufeff'+c.outerHTML],{type:'application/msword'});var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='laudo-reforma-${(emp.nome || 'empresa').replace(/[^\w]+/g, '_').slice(0, 40)}.doc';a.click();}<\/script></body></html>`;
    return doc;
  }

  function premissasLinhas(r, F) {
    const n = r.norm;
    return [
      ['Regime atual', REGN[F.regimeAtual] || F.regimeAtual], ['UF', F.uf], ['Faturamento médio mensal', fmtR(n.R)], ['RBT12', fmtR(n.rbt12)],
      ['Atividades', n.atividades.map(a => `${a.nome} — Anexo ${a.anexo}, ${fmtP(a.w * 100, 2)} da receita, presunção ${fmtP(a.presIrpj * 100, 1)}/${fmtP(a.presCsll * 100, 1)}, margem ${fmtP(a.margem * 100, 2)}`).join('; ')],
      ['Redução média do mix (IBS/CBS)', fmtP(n.r * 100, 3)], ['Compras / receita', fmtP(n.c * 100, 3)], ['Outras despesas creditáveis', fmtP((+F.outrasDespesasPct || 0), 3)],
      ['Fornecedores fora do Simples', fmtP(n.fn * 100, 3)], ['Método de crédito', F.metodoCredito === 'ncm' ? 'Por NCM das compras' : 'Padrão (1 − 0,8 × redução do mix)'],
      ['Vendas a PJ fora do Simples / do Simples', fmtP(n.pjn * 100, 2) + ' / ' + fmtP(n.pjs * 100, 2)], ['Folha / receita', fmtP(n.folha * 100, 3)], ['CPP + RAT + terceiros', fmtP(n.cpp * 100, 2)],
      ['ICMS efetivo', fmtP(n.icms * 100, 3) + (F.icmsSobreReceita ? ' (sobre a receita)' : ' (sobre receita − compras)') + (F.segregarIcmsSt ? '; parcela do DAS limitada (segregação ST)' : '')],
      ['ISS', fmtP(n.iss * 100, 2)], ['IPI', fmtP(+F.ipiPct || 0, 2)], ['Devoluções', fmtP(+F.devolucoesPct || 0, 3)], ['Exportação', fmtP(+F.exportacaoPct || 0, 3)],
      ['Imposto Seletivo', F.receitaIs ? fmtR(F.receitaIs) + ' × ' + fmtP(F.aliquotaIsPct, 2) : '—'],
      ['Alíquotas de referência', P.anos.map(a => `${a}: CBS ${fmtP(n.aliq[a].cbs * 100, 2)} + IBS ${fmtP(n.aliq[a].ibs * 100, 2)}`).join('; ')],
      ['Honorários', regs.map(k => `${REGN[k]}: ${F.honorarios[k] ? fmtR(F.honorarios[k]) : '—'}`).join('; ')]
    ];
  }

  // ---------------- Excel ----------------
  function detalhamentoXlsx(r, F, emp, imp) {
    const W = G.RTXlsxWriter;
    const t = v => ({ v, s: 'titulo' }), c = v => ({ v, s: 'cab' }), m = v => ({ v: Math.round((v || 0) * 100) / 100, s: 'moeda' }), pc = v => ({ v: (v || 0), s: 'pct' });
    const abas = [];
    const rec = r.recomendacao, tr = textoReco(r);
    abas.push({ nome: 'Resumo', larguras: [44, 20, 20, 20, 20], linhas: [
      [t('Planejamento Tributário para a Reforma — detalhamento')], [emp.nome || '', fmtCnpj(emp.cnpj)], ['Cenário', F.nomeCenario], ['Gerado em', new Date().toLocaleString('pt-BR')], [],
      [c('Recomendação'), tr.titulo], ['', semTags(tr.txt)], ['Economia no custo total (média 2030–33)', pc(rec.economiaTotalPercentual)], ['Economia de tributo', pc(rec.economiaTributoPercentual)],
      ['Carga hoje (2026) R$/mês', m(r.cargaHoje.carga)], ['Inércia (média 2030–33 no regime atual)', m(rec.inercia)], [],
      [c('Limitações e responsabilidade')], ...AVISO.map(t => ['', t]), ['', tabelasTxt()], [],
      [c('Regime'), c('2027'), c('Média 2030–33'), c('2033'), c('Elegível')],
      ...regs.map(k => [REGN[k], r.anos[2027][k].elegivel ? m(r.anos[2027][k].total) : '—', r.resumo[k].elegivel ? m(r.resumo[k].media3033) : '—', r.anos[2033][k].elegivel ? m(r.anos[2033][k].total) : '—', r.anos[2027][k].elegivel ? 'sim' : 'não']),
      [], [c('Oportunidade'), c('Hoje'), c('Meta'), c('Economia R$/mês'), c('Regime')],
      ...r.gatilhos.map(g => [g.titulo, pc(g.valorAtual), pc(g.valorAlvo), m(g.economiaMensal), REGN[g.regime]])
    ] });
    abas.push({ nome: 'Ano a ano', larguras: [10, 20, 20, 20, 20, 14, 14, 20], linhas: [[c('Ano'), ...regs.map(k => c(REGN[k])), c('CBS'), c('IBS'), c('Menor carga')], ...P.anos.map(a => [a, ...regs.map(k => r.anos[a][k].elegivel ? m(r.anos[a][k].total) : '—'), pc(r.norm.aliq[a].cbs), pc(r.norm.aliq[a].ibs), REGN[r.melhoresPorAno.find(x => x.ano === a).menorCarga]])] });
    const det = [[c('Ano'), c('Regime'), c('Código'), c('Linha'), c('Valor R$/mês'), c('Memória'), c('Como foi calculado')]];
    P.anos.forEach(a => regs.forEach(k => { const it = r.anos[a][k]; if (!it.elegivel) { det.push([a, REGN[k], '', 'Inelegível: ' + (it.motivo || ''), '', '', '']); return; } it.linhas.forEach(l => det.push([a, REGN[k], l.codigo, l.descricao, m(l.valor), l.memoria ? 'sim' : '', semTags(l.explicacao)])); det.push([a, REGN[k], 'total', { v: 'TOTAL', s: 'negrito' }, { v: Math.round(it.total * 100) / 100, s: 'moedaNeg' }, '', '']); }));
    abas.push({ nome: 'Detalhamento', larguras: [8, 18, 16, 50, 16, 9, 120], linhas: det });
    abas.push({ nome: 'Premissas', larguras: [44, 120], linhas: [[c('Premissa'), c('Valor')], ...premissasLinhas(r, F)] });
    const cf = R().composicaoFinal(F);
    abas.push({ nome: 'Composição', larguras: [60, 14, 14, 12, 14], linhas: [[c('Item'), c('NCM'), c('% receita'), c('Redução %'), c('Fonte')], ...(F.composicao || []).map(l => [l.descricao, l.ncm || '', { v: (+l.pctReceita || 0) / 100, s: 'pct' }, l.reducaoPct === null || l.reducaoPct === undefined ? 'segmento' : +l.reducaoPct, l.fonte || '']), [], [c('Composição final sobre 100% da receita'), '', c('% receita'), c('Redução %')], ...cf.map(x => [x.descricao, '', { v: x.pctReceita / 100, s: 'pct' }, x.reducaoPct])] });
    if (imp) {
      abas.push({ nome: 'CFOP', larguras: [14, 50, 18, 10], linhas: [[c('CFOP'), c('Classe'), c('Valor'), c('Linhas')], ...Object.values(imp.acc.porCfop).sort((a, b) => b.valor - a.valor).map(x => [x.cfop, x.rotulo, m(x.valor), x.qtd])] });
      abas.push({ nome: 'Meses', larguras: [10, 18, 18, 18, 18, 18], linhas: [[c('Mês'), c('Vendas'), c('Devoluções'), c('Compras'), c('Devol. compras'), c('Excluídos')], ...Object.keys(imp.acc.porMes).sort().map(k => { const x = imp.acc.porMes[k]; return [k, m(x.vendas), m(x.devolucoes), m(x.compras), m(x.devolCompras), m(x.outrosExcluidos)]; })] });
      abas.push({ nome: 'Fornecedores', larguras: [20, 50, 18, 14], linhas: [[c('CNPJ'), c('Nome'), c('Compras'), c('Regime')], ...Object.entries(imp.acc.fornecedores).sort((a, b) => b[1].valor - a[1].valor).map(([k, f]) => [fmtCnpj(k), f.nome || '', m(f.valor), f.sn === true ? 'Simples' : f.sn === false ? 'Normal' : '?'])] });
      abas.push({ nome: 'NCM vendas', larguras: [12, 50, 18, 12, 10, 40], linhas: [[c('NCM'), c('Descrição'), c('Receita'), c('%'), c('Redução'), c('Fonte')], ...imp.composicao.linhas.map(l => [l.ncm, l.descricao, m(l.receita), { v: l.pctReceita / 100, s: 'pct' }, l.reducaoPct === null ? 'segmento' : l.reducaoPct, l.rotulo])] });
    }
    return W.gerar(abas);
  }

  G.RTReport = { resultadoHtml, laudoHtml, detalhamentoXlsx, graficoSvg, textoReco, AVISO, avisoHtml, tabelasTxt };
})(typeof globalThis !== 'undefined' ? globalThis : this);

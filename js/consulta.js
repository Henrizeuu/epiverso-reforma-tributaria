/* Consulta cClassTrib em lote — Upload → Empresa → Base → Resultado.
 * Fontes de itens: planilha de itens (Código, Descrição, NCM, EX), planilhas DFe (itens das notas),
 * planilha padrão do sistema ou XMLs de NF-e/NFC-e. Base: tabela oficial de cClassTrib (sem APIs externas). */
(function (G) {
  'use strict';
  const RT = G.RT, CC = G.RTCClass, X = G.RTXlsx, P = G.RTParams;
  const $ = id => document.getElementById(id);
  const h = s => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const so = v => String(v || '').replace(/\D/g, '');
  const num = v => { if (v === undefined || v === null || v === '') return 0; let s = String(v).trim(); if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.'); const n = parseFloat(s); return isNaN(n) ? 0 : n; };
  const fmtR = v => 'R$ ' + (+v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtP = (v, d = 2) => (+v || 0).toLocaleString('pt-BR', { maximumFractionDigits: d }) + '%';
  const ST = { etapa: 1, escritorio: localStorage.getItem('rt_cc_escritorio') || '', origem: 'planilha', arquivos: [], linhas: [], empresas: [], empresa: null, atividades: JSON.parse(localStorage.getItem('rt_cc_atividades') || '[]'), zeroCandidatos: false, data: new Date().toISOString().slice(0, 10), ano: 2027, juntar: true, resultado: null, pagina: 1, busca: '', filtro: 'todos' };
  RT.CC = ST;

  // aliases de cabeçalho (planilha de itens, DFe, planilha padrão)
  const ALIAS = {
    codigo: ['codigo prod', 'código prod', 'codigo do produto', 'código do produto', 'produto', 'cprod', 'codigo', 'código'],
    descricao: ['descricao', 'descrição', 'descricaoproduto', 'xprod', 'descricao do produto', 'descrição do produto'],
    ncm: ['ncm', 'ncmproduto'], ean: ['ean', 'gtin', 'gtinproduto', 'cean', 'codigo de barras', 'código de barras', 'ean/gtin'], ex: ['ex', 'extipi', 'ex tipi'], cfop: ['cfop', 'cfopproduto'],
    cclass: ['cclasstrib', 'cclasstribibscbs', 'cclasstrib informado'], cst: ['cst ibs/cbs', 'cstibscbs', 'cst'],
    tipo: ['tipo (e/s)', 'tipooperacaodocumento', 'tipo'], situacao: ['situação', 'situacao', 'situacaodocumento'],
    emit: ['cnpj emitente', 'cnpjemitente', 'cnpjoucpfdoemitente'], dest: ['cnpj/cpf destinatário', 'cnpj/cpf destinatario', 'cnpjoucpfdodestinatario', 'cnpjdodestinatario'],
    valor: ['valor total do item', 'valortotalproduto', 'vprod', 'valor'], data: ['data de emissão', 'data de emissao', 'dataemissaonfe', 'periododereferencia'],
    chave: ['chave de acesso', 'chaveacesso', 'chave']
  };
  const normH = s => String(s || '').trim().toLowerCase();
  function mapear(headers) { const m = {}; headers.forEach(hd => { const n = normH(hd); for (const [k, al] of Object.entries(ALIAS)) if (!m[k] && al.includes(n)) m[k] = hd; }); return m; }

  async function lerPlanilhas(files) {
    const linhas = [];
    for (const f of files) {
      let mp = null;
      await X.lerPlanilha(f, {
        onHeader: hd => { mp = mapear(hd); return null; },
        onRow: o => {
          if (!mp.ncm) return;
          const g = k => mp[k] ? o[mp[k]] : undefined;
          const sit = g('situacao'); if (sit && !/autoriz/i.test(sit)) return;
          linhas.push({ codigo: String(g('codigo') || '').trim(), descricao: String(g('descricao') || '').trim(), ncm: so(g('ncm')).padStart(8, '0').slice(0, 8), ean: so(g('ean')), ex: so(g('ex')), cfop: so(g('cfop')), cclass: g('cclass') ? String(g('cclass')).padStart(6, '0') : '', cst: g('cst') ? String(g('cst')).padStart(3, '0') : '', tipo: g('tipo') || '', emit: so(g('emit')), dest: so(g('dest')), valor: num(g('valor')), data: String(g('data') || ''), arq: f.name });
        }
      });
    }
    return linhas;
  }
  async function lerXmls(files) {
    const linhas = [], dp = new DOMParser();
    const tag = (el, n) => { const x = el && el.getElementsByTagName(n)[0]; return x ? x.textContent : ''; };
    // .zip com XMLs: abre e lê cada XML de dentro
    const lista = [];
    for (const f of files) { if (/\.zip$/i.test(f.name)) { for (const x of await G.RTXlsx.abrirZip(f)) lista.push({ name: f.name + '/' + x.nome, text: x.texto }); } else lista.push(f); }
    files = lista;
    for (const f of files) {
      const doc = dp.parseFromString(await f.text(), 'text/xml');
      const inf = doc.getElementsByTagName('infNFe')[0]; if (!inf) continue;
      const emit = so(tag(inf.getElementsByTagName('emit')[0], 'CNPJ') || tag(inf.getElementsByTagName('emit')[0], 'CPF'));
      const dEl = inf.getElementsByTagName('dest')[0];
      const dest = so(tag(dEl, 'CNPJ') || tag(dEl, 'CPF'));
      const tpNF = tag(inf.getElementsByTagName('ide')[0], 'tpNF');
      const data = tag(inf.getElementsByTagName('ide')[0], 'dhEmi').slice(0, 10);
      for (const det of inf.getElementsByTagName('det')) {
        const pr = det.getElementsByTagName('prod')[0], ib = det.getElementsByTagName('IBSCBS')[0];
        linhas.push({ codigo: tag(pr, 'cProd'), descricao: tag(pr, 'xProd'), ncm: so(tag(pr, 'NCM')), ean: so(tag(pr, 'cEAN')) || so(tag(pr, 'cEANTrib')), ex: so(tag(pr, 'EXTIPI')), cfop: tag(pr, 'CFOP'), cclass: ib ? tag(ib, 'cClassTrib') : '', cst: ib ? tag(ib, 'CST') : '', pRedIbs: ib ? num(tag(ib, 'pRedAliq')) : null, tipo: tpNF === '0' ? 'E' : 'S', emit, dest, valor: num(tag(pr, 'vProd')), data, arq: f.name, xml: true });
      }
    }
    return linhas;
  }

  function candidatosEmpresa(linhas) {
    const c = {}; linhas.forEach(l => { if (l.emit) c[l.emit] = (c[l.emit] || 0) + 1; if (l.dest && l.dest.length === 14) c[l.dest] = (c[l.dest] || 0) + 1; });
    return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([cnpj, n]) => ({ cnpj, n }));
  }

  function processar() {
    const emp = ST.empresa;
    const itens = new Map();
    for (const l of ST.linhas) {
      if (!l.ncm || l.ncm.length !== 8 || l.ncm === '00000000') continue;
      let sentido = 'item';
      if (emp) sentido = l.emit === emp ? 'saida' : (l.dest === emp ? 'entrada' : 'fora');
      if (sentido === 'fora') continue;
      const k = (ST.juntar ? '' : sentido + '|') + (l.codigo || l.descricao) + '|' + l.ncm + '|' + (l.ex || '');
      let it = itens.get(k);
      if (!it) { it = { codigo: l.codigo, descricao: l.descricao, ncm: l.ncm, ean: '', ex: l.ex, sentido, ocorrencias: 0, valor: 0, informados: {}, cfops: {} }; itens.set(k, it); }
      if (!it.ean && l.ean && l.ean.length >= 8) it.ean = l.ean; it.ocorrencias++; it.valor += l.valor || 0; if (l.cfop) it.cfops[l.cfop] = 1;
      if (l.cclass) { const kk = l.cclass + '|' + (l.cst || ''); it.informados[kk] = (it.informados[kk] || 0) + 1; }
    }
    const al = (RT.S && RT.S.form && RT.S.form.aliquotas && RT.S.form.aliquotas[ST.ano]) || P.aliquotasPadrao[ST.ano];
    const out = [];
    for (const it of itens.values()) {
      const r = CC.sugerir(it.ncm, it.descricao, { atividades: ST.atividades, zeroCandidatos: ST.zeroCandidatos, ean: it.ean, data: ST.data });
      const s = r.sugestao;
      const inf = Object.entries(it.informados).sort((a, b) => b[1] - a[1])[0];
      const infCod = inf ? inf[0].split('|')[0] : '', infCst = inf ? inf[0].split('|')[1] : '';
      const permitidos = new Set(r.possibilidades.filter(p => p.aplicavel).map(p => p.cod).concat(['000001']));
      let conf = null;
      if (infCod) conf = infCod === s.cod ? 'confere' : (permitidos.has(infCod) || (CC.classe(infCod) && !r.possibilidades.length && infCod.startsWith('000')) ? 'possível' : 'diverge');
      out.push(Object.assign(it, { sug: s, confianca: r.confianca, med: r.med, candidatoZero: r.candidatoZero, poss: r.possibilidades, infCod, infCst, conf, aliqIbs: al.ibs * (1 - s.redIbs / 100) * 100, aliqCbs: al.cbs * (1 - s.redCbs / 100) * 100 }));
    }
    out.sort((a, b) => b.valor - a.valor || b.ocorrencias - a.ocorrencias);
    const est = { itens: out.length, ncms: new Set(out.map(i => i.ncm)).size, comBeneficio: out.filter(i => i.sug.redIbs > 0).length, conferir: out.filter(i => i.confianca === 'conferir').length, candidatosZero: out.filter(i => i.candidatoZero).length, medicamentos: out.filter(i => i.med).length, semPoss: out.filter(i => !i.poss.length).length, informados: out.filter(i => i.infCod).length, divergentes: out.filter(i => i.conf === 'diverge').length, confere: out.filter(i => i.conf === 'confere').length };
    ST.resultado = { itens: out, est, al };
    ST.pagina = 1;
  }

  // ---------- telas ----------
  function render() {
    const steps = ['Upload', 'Empresa', 'Atividades', 'Resultado'];
    let html = `<div class="linha"><div><div class="eyebrow">Reforma tributária</div><h1>Consulta cClassTrib em lote</h1><p class="sub">CBS/IBS por NCM — envie a planilha de itens, as planilhas de notas ou os XMLs da empresa para identificar as possibilidades de cClassTrib, benefícios e alíquotas efetivas por produto. Base: tabela oficial de classificação tributária (LC 214/2025).</p></div></div>
      <div class="passos">${steps.map((s, i) => `<button class="${ST.etapa === i + 1 ? 'on' : ''} ${ST.etapa > i + 1 ? 'feito' : ''}" onclick="RT.ccIr(${i + 1})" ${i + 1 > ST.etapa && !(i === 3 && ST.resultado) ? 'disabled' : ''}><b>${i + 1}</b>${s}</button>`).join('')}</div>`;
    if (ST.etapa === 1) html += etapaUpload();
    else if (ST.etapa === 2) html += etapaEmpresa();
    else if (ST.etapa === 3) html += etapaBase();
    else html += etapaResultado();
    $('app').innerHTML = html;
    if (ST.etapa === 1) ligar();
  }
  function etapaUpload() {
    return `<div class="card"><div class="cab"><h2>Envio de arquivos</h2></div><div class="corpo">
      <label class="campo" style="max-width:520px"><span class="rot">Nome do escritório (responsável pela análise)</span><input type="text" value="${h(ST.escritorio)}" placeholder="Ex.: escritório, empresa ou nome do consultor" onchange="RT.ccSet('escritorio',this.value)"><span class="conv">Este nome constará no cabeçalho do relatório exportado.</span></label>
      <div class="linha" style="margin:14px 0 8px"><span class="rot pequeno"><b>Origem dos itens</b></span><div class="seg"><button class="${ST.origem === 'planilha' ? 'on' : ''}" onclick="RT.ccSet('origem','planilha',true)">Planilha de itens / DFe</button><button class="${ST.origem === 'xml' ? 'on' : ''}" onclick="RT.ccSet('origem','xml',true)">XMLs NF-e / NFC-e</button></div></div>
      <div class="drop" id="ccDrop"><b>${ST.origem === 'xml' ? 'Arraste os XMLs de NF-e/NFC-e aqui' : 'Arraste a planilha de itens aqui'}</b> ou clique para selecionar<br><span class="muted pequeno">${ST.origem === 'xml' ? 'Arquivos .xml de NF-e (modelo 55) e NFC-e (65) — vários de uma vez, soltos ou em .zip.' : 'Planilha de itens (Código Prod, Descrição, NCM, EX), planilhas DFe "Itens das notas" ou a planilha padrão do sistema · .xlsx ou .csv'}</span><input type="file" id="ccArq" multiple accept="${ST.origem === 'xml' ? '.xml,.zip' : '.xlsx,.csv,.txt'}" style="display:none"></div>
      ${ST.arquivos.length ? `<p class="pequeno">${ST.arquivos.length} arquivo(s) · ${ST.linhas.length.toLocaleString('pt-BR')} linha(s) válida(s) lida(s). Canceladas e linhas sem NCM de 8 dígitos são ignoradas.</p>` : ''}
      <div class="linha" style="margin-top:10px"><button class="btn" onclick="RT.ccTemplate()">Baixar template de itens</button><span class="esp"></span><button class="btn pri" ${ST.linhas.length ? '' : 'disabled'} onclick="RT.ccIr(2)">Avançar →</button></div>
      <details style="margin-top:10px"><summary class="pequeno">Regras da planilha de itens</summary><ol class="pequeno muted"><li>Um item por linha (Código Prod e Descrição).</li><li>NCM com exatamente 8 dígitos (ex.: 30049099).</li><li>EX (se houver) até 3 dígitos; senão, deixe em branco.</li><li>Sem pontos/traços/espaços em NCM e EX.</li><li>Mantenha a linha de cabeçalho. Colunas opcionais: CFOP, cClassTrib, CST IBS/CBS (para conferir o informado).</li></ol></details>
    </div></div>`;
  }
  function etapaEmpresa() {
    const cand = ST.empresas;
    return `<div class="card"><div class="cab"><h2>Empresa analisada</h2></div><div class="corpo">
      <p class="pequeno muted">Identificada pelos CNPJs/CPFs dos arquivos. Notas em que a empresa não é emitente nem destinatária são ignoradas. Na planilha de itens simples (sem CNPJ), siga sem empresa.</p>
      ${cand.length ? cand.map(c => `<label class="linha" style="padding:6px 0"><input type="radio" name="ccemp" ${ST.empresa === c.cnpj ? 'checked' : ''} onchange="RT.ccSet('empresa','${c.cnpj}')"> <b>${h(RT.fmtCnpj(c.cnpj))}</b> <span class="muted pequeno">${c.n.toLocaleString('pt-BR')} ocorrências${(RT.S.empresas.find(e => e.cnpj === c.cnpj) || {}).nome ? ' · ' + h(RT.S.empresas.find(e => e.cnpj === c.cnpj).nome) : ''}</span></label>`).join('') + `<label class="linha" style="padding:6px 0"><input type="radio" name="ccemp" ${!ST.empresa ? 'checked' : ''} onchange="RT.ccSet('empresa',null)"> Sem empresa (todos os itens)</label>` : '<p>Os arquivos não trazem CNPJ — a análise segue com todos os itens.</p>'}
      <label class="pequeno"><input type="checkbox" ${ST.juntar ? 'checked' : ''} onchange="RT.ccSet('juntar',this.checked)"> Juntar entradas e saídas e remover duplicados (itens únicos por Código + NCM + EX)</label>
      <div class="linha" style="margin-top:12px"><button class="btn" onclick="RT.ccIr(1)">← Voltar</button><span class="esp"></span><button class="btn pri" onclick="RT.ccIr(3)">Avançar →</button></div></div></div>`;
  }
  function etapaBase() {
    const grupos = {}; Object.entries(CC.ATIVIDADES).forEach(([k, a]) => { (grupos[a.grupo] = grupos[a.grupo] || []).push([k, a]); });
    const A = G.RTAnvisaBase;
    return `<div class="card"><div class="cab"><h2>Atividades da empresa</h2><div class="linha"><select onchange="if(this.value)RT.ccAtivSeg(this.value)"><option value="">Marcar pelas atividades típicas do segmento…</option>${Object.keys(P.segmentos).map(s => `<option>${h(s)}</option>`).join('')}</select><button class="btn peq" onclick="RT.ccAtivLimpar()">Limpar</button></div></div><div class="corpo">
      <p class="pequeno muted">Marque como a empresa atua. Com atividades marcadas, cada NCM recebe só as possibilidades dessas atividades — se nenhuma se aplica, tributação integral (000001). Sem nenhuma marcada, o benefício só é sugerido com evidência (descrição do produto aderente ao item do anexo, item definido pelo próprio NCM ou medicamento identificado); sem evidência, fica integral e marcado para conferir. Todas as possibilidades continuam listadas no detalhe de cada item.</p>
      <div class="grid g3">${Object.entries(grupos).map(([g, l]) => `<div><div class="eyebrow" style="margin:8px 0 4px">${h(g)}</div>${l.map(([k, a]) => `<label class="linha pequeno" style="padding:3px 0;align-items:flex-start;flex-wrap:nowrap"><input type="checkbox" ${ST.atividades.includes(k) ? 'checked' : ''} onchange="RT.ccAtiv('${k}',this.checked)"> <span>${h(a.nome)} <span class="mono muted">${a.cods.join(', ')}</span></span></label>`).join('')}</div>`).join('')}</div>
      <label class="linha pequeno" style="margin-top:12px;align-items:flex-start;flex-wrap:nowrap"><input type="checkbox" ${ST.zeroCandidatos ? 'checked' : ''} onchange="RT.ccSet('zeroCandidatos',this.checked)"> <span>Aplicar alíquota zero (200009) aos medicamentos candidatos do art. 146 — classe terapêutica da CMED (oncologia, diabetes, cardiovascular, HIV/IST) ou princípio ativo do Anexo XIV original. A lista oficial (ato conjunto MF/CGIBS) ainda não foi publicada; sem marcar, ficam em 200032 (60%) e aparecem no filtro "candidato à alíquota zero".</span></label>
      ${A ? `<p class="pequeno muted">Base de medicamentos CMED/Anvisa de ${h(A.versao)}: ${Object.keys(A.ean).length.toLocaleString('pt-BR')} códigos de barras (EAN) e ${A.subst.length.toLocaleString('pt-BR')} princípios ativos. O medicamento é identificado pelo EAN do item (coluna EAN/GTIN da planilha ou cEAN do XML) ou pelo nome comercial / princípio ativo na descrição.</p>` : ''}
      <div class="grid g3" style="margin-top:12px"><label class="campo"><span class="rot">Data de referência para a vigência</span><input type="text" value="${h(ST.data)}" onchange="RT.ccSet('data',this.value)"><span class="conv">AAAA-MM-DD. A CBS/IBS vale a partir de 01/01/2026.</span></label>
      <label class="campo"><span class="rot">Ano das alíquotas efetivas</span><select onchange="RT.ccSet('ano',+this.value)">${P.anos.map(a => `<option ${a === ST.ano ? 'selected' : ''}>${a}</option>`).join('')}</select><span class="conv">Alíquotas de referência da simulação atual.</span></label></div>
      <div class="linha" style="margin-top:12px"><button class="btn" onclick="RT.ccIr(2)">← Voltar</button><span class="esp"></span><button class="btn pri" onclick="RT.ccProcessar()">Processar análise →</button></div></div></div>`;
  }
  function etapaResultado() {
    const R = ST.resultado; if (!R) return '<div class="vazio">Sem resultado.</div>';
    const e = R.est;
    let itens = R.itens;
    const q = ST.busca.toLowerCase();
    if (q) itens = itens.filter(i => (i.descricao + ' ' + i.codigo + ' ' + i.ncm + ' ' + i.sug.cod).toLowerCase().includes(q));
    if (ST.filtro === 'beneficio') itens = itens.filter(i => i.sug.redIbs > 0);
    if (ST.filtro === 'conferir') itens = itens.filter(i => i.confianca === 'conferir');
    if (ST.filtro === 'zero') itens = itens.filter(i => i.candidatoZero);
    if (ST.filtro === 'diverge') itens = itens.filter(i => i.conf === 'diverge');
    if (ST.filtro === 'semposs') itens = itens.filter(i => !i.poss.length);
    const tam = 50, tot = itens.length, pags = Math.max(1, Math.ceil(tot / tam)); ST.pagina = Math.min(ST.pagina, pags);
    const pag = itens.slice((ST.pagina - 1) * tam, ST.pagina * tam); ST._lista = itens;
    const conf = c => c === 'alta' ? '<span class="tag verde">alta</span>' : c === 'média' ? '<span class="tag">média</span>' : c === 'sem benefício' ? '<span class="tag cinza">sem benefício</span>' : '<span class="tag lar">' + c + '</span>';
    return `<div class="grid g4">
      <div class="kpi"><small>Itens únicos</small><b>${e.itens.toLocaleString('pt-BR')}</b><span>${e.ncms} NCMs distintos</span></div>
      <div class="kpi"><small>Com benefício</small><b>${e.comBeneficio.toLocaleString('pt-BR')}</b><span>redução ou alíquota zero sugerida</span></div>
      <div class="kpi"><small>Para conferir</small><b>${e.conferir.toLocaleString('pt-BR')}</b><span>há possibilidade, mas sem evidência — ficou integral</span></div>
      <div class="kpi escuro"><small>cClassTrib informado</small><b>${e.informados.toLocaleString('pt-BR')}</b><span>${e.confere} conferem · ${e.divergentes} divergem</span></div></div>
    <div class="card" style="margin-top:14px"><div class="cab"><h2>Resultado por item</h2><div class="linha"><input type="text" placeholder="Pesquisar descrição, código, NCM ou cClassTrib" value="${h(ST.busca)}" onchange="RT.ccSet('busca',this.value,true)" style="width:300px">
      <select onchange="RT.ccSet('filtro',this.value,true)">${[['todos', 'Todos'], ['beneficio', 'Com benefício'], ['conferir', 'Para conferir'], ['diverge', 'Informado diverge'], ['semposs', 'Sem possibilidade na base'], ['zero', 'Medicamento candidato à alíquota zero']].map(([k, r]) => `<option value="${k}" ${ST.filtro === k ? 'selected' : ''}>${r}</option>`).join('')}</select>
      <button class="btn" onclick="RT.ccAplicarSimulador()">Usar no simulador</button><button class="btn pri" onclick="RT.ccExportar()">Exportar (.xlsx)</button><button class="btn" onclick="RT.ccIr(3)">Refazer</button></div></div>
    <div class="corpo" style="padding:0"><table><tr><th>Código / Descrição</th><th>NCM</th><th class="n">Ocorr.</th><th>Sugestão (CST · cClassTrib)</th><th class="n">Red. IBS/CBS</th><th class="n">Alíq. efetiva ${ST.ano}</th><th>Confiança</th><th>Informado</th><th></th></tr>
    ${pag.map((i, k) => { const idx = (ST.pagina - 1) * tam + k; return `<tr><td><b>${h(i.codigo)}</b> ${h(i.descricao)}<div class="muted pequeno">${i.sentido !== 'item' ? (i.sentido === 'saida' ? 'saída' : 'entrada') + ' · ' : ''}${Object.keys(i.cfops).slice(0, 4).join(', ')}</div></td><td class="mono">${h(i.ncm)}${i.ex ? '-' + h(i.ex) : ''}</td><td class="n">${i.ocorrencias.toLocaleString('pt-BR')}</td><td><span class="mono">${h(i.sug.cst)} · ${h(i.sug.cod)}</span><div class="pequeno">${h(i.sug.nome)}</div></td><td class="n">${fmtP(i.sug.redIbs, 0)} / ${fmtP(i.sug.redCbs, 0)}</td><td class="n">IBS ${fmtP(i.aliqIbs, 3)}<br>CBS ${fmtP(i.aliqCbs, 3)}</td><td>${conf(i.confianca)}</td><td>${i.infCod ? `<span class="mono">${h(i.infCst)} · ${h(i.infCod)}</span><br>${i.conf === 'confere' ? '<span class="tag verde">confere</span>' : i.conf === 'possível' ? '<span class="tag">possível</span>' : '<span class="tag verm">diverge</span>'}` : '<span class="muted">—</span>'}</td><td><button class="btn peq" onclick="RT.ccDetalhe(${idx})">${i.poss.length} poss.</button></td></tr>`; }).join('')}
    </table><div class="linha" style="padding:10px 14px"><span class="muted pequeno">${tot.toLocaleString('pt-BR')} item(ns) · página ${ST.pagina}/${pags}</span><span class="esp"></span><button class="btn peq" ${ST.pagina <= 1 ? 'disabled' : ''} onclick="RT.ccPag(-1)">‹</button><button class="btn peq" ${ST.pagina >= pags ? 'disabled' : ''} onclick="RT.ccPag(1)">›</button></div></div></div>
    ${G.RTReport ? `<div class="aviso"><b>Uso responsável</b><ul><li>As sugestões são apoio à classificação: confirme cada item (NCM, CST, cClassTrib e as condições do anexo) antes de emitir documentos fiscais. A responsabilidade pela classificação é do contribuinte e do profissional que o assessora.</li><li>Itens marcados "conferir" e medicamentos candidatos à alíquota zero exigem análise individual; a lista oficial do art. 146 ainda não foi publicada.</li><li>A regulamentação da LC 214/2025 está em curso e a tabela oficial muda com frequência — mantenha as tabelas atualizadas (Parâmetros e atividades).</li></ul></div>` : ''}
    <p class="pequeno muted">${ST.atividades.length ? 'Com atividades marcadas: vale a possibilidade das atividades da empresa; NCM sem possibilidade nessas atividades = tributação integral.' : 'Sem atividades marcadas: só há benefício com evidência (descrição aderente ao item do anexo, item definido pelo próprio NCM ou medicamento); sem evidência = tributação integral, marcada para conferir.'} Medicamentos (NCM 3003, 3004 e 3006.60) entram pelo art. 133 (60%); ${e.medicamentos} identificados na base CMED/Anvisa, ${e.candidatosZero} candidatos à alíquota zero do art. 146 (lista oficial ainda pendente). ${RT.versoesTexto ? RT.versoesTexto() : 'Base oficial ' + h(G.RTCClassBase.versao)}.</p>`;
  }
  function filtrados() { return ST.resultado ? ST.resultado.itens : []; }

  RT.ccDetalhe = idx => {
    const i = (ST._lista || filtrados())[idx]; if (!i) return;
    RT.abrirModal(`<h2>${h(i.codigo)} ${h(i.descricao)}</h2><p class="muted">NCM ${h(i.ncm)}${i.ex ? ' · EX ' + h(i.ex) : ''} · ${i.ocorrencias} ocorrência(s)</p>
      <table><tr><th>CST · cClassTrib</th><th>Descrição</th><th class="n">Red. IBS/CBS</th><th>Item do anexo / condição</th><th class="n">Aderência</th><th>Aplicável</th></tr>
      ${(i.poss.length ? i.poss : []).map(p => `<tr ${p.cod === i.sug.cod ? 'style="background:#f4f4f5"' : ''}><td class="mono">${h(p.cst)} · ${h(p.cod)}</td><td>${h(p.nome)}</td><td class="n">${fmtP(p.redIbs, 0)} / ${fmtP(p.redCbs, 0)}</td><td class="pequeno">${h(p.item)}${p.cond ? '<br><b>Condição:</b> ' + h(p.cond) : ''}${p.exc ? '<br><b>Exceto:</b> ' + h(p.exc) : ''}</td><td class="n">${Math.round(p.score * 100)}%</td><td>${p.aplicavel ? (p.vigente ? 'sim' : 'fora da vigência') : '<span class="muted">só com a atividade: ' + h(p.restrito.join('; ')) + '</span>'}</td></tr>`).join('') || '<tr><td colspan="6">Nenhuma possibilidade de redução na base para este NCM — tributação integral (000 · 000001).</td></tr>'}</table>
      ${i.med ? `<p class="pequeno"><b>Base CMED/Anvisa</b> (${h(i.med.via)}): ${h(i.med.substancia)}${i.med.produto && i.med.via !== 'princípio ativo' ? ' · ' + h(i.med.produto) : ''}${i.med.classe ? ' · classe ' + h(i.med.classe) : ''}${i.med.tarja ? ' · tarja ' + h(i.med.tarja) : ''}${i.med.tipo ? ' · ' + h(i.med.tipo) : ''}${i.candidatoZero ? '<br><b>Candidato à alíquota zero (art. 146)</b> — ' + (i.med.grupoZero ? 'destinação: ' + h(i.med.grupoZero) : '') + (i.med.anexoXIVOriginal ? ' · consta do Anexo XIV original (revogado)' : '') + '. Confirme na lista oficial quando publicada.' : ''}</p>` : ''}
      ${i.infCod ? `<p>Informado no documento: <b>${h(i.infCst)} · ${h(i.infCod)}</b> — ${(CC.classe(i.infCod) || {}).nome || 'código não encontrado na tabela oficial'}</p>` : ''}`);
  };
  function filtradosAtuais() { return ST.resultado ? ST.resultado.itens : []; }

  function ligar() {
    const d = $('ccDrop'), f = $('ccArq'); if (!d) return;
    d.onclick = () => f.click();
    const rec = async files => {
      RT.toast('Lendo arquivos…');
      try {
        const novas = ST.origem === 'xml' ? await lerXmls(files) : await lerPlanilhas(files);
        ST.arquivos = ST.arquivos.concat(files.map(x => x.name)); ST.linhas = ST.linhas.concat(novas);
        ST.empresas = candidatosEmpresa(ST.linhas); ST.empresa = ST.empresas[0] ? ST.empresas[0].cnpj : null;
        RT.toast(`${novas.length.toLocaleString('pt-BR')} linha(s) lida(s).`); render();
      } catch (e) { RT.toast('Erro ao ler: ' + e.message, 6000); }
    };
    f.onchange = () => rec([...f.files]);
    d.ondragover = e => { e.preventDefault(); d.classList.add('over'); };
    d.ondragleave = () => d.classList.remove('over');
    d.ondrop = e => { e.preventDefault(); d.classList.remove('over'); rec([...e.dataTransfer.files]); };
  }
  RT.ccLerArquivos = async (files, origem) => { ST.origem = origem || ST.origem; const novas = ST.origem === 'xml' ? await lerXmls(files) : await lerPlanilhas(files); ST.arquivos = ST.arquivos.concat(files.map(x => x.name)); ST.linhas = ST.linhas.concat(novas); ST.empresas = candidatosEmpresa(ST.linhas); ST.empresa = ST.empresas[0] ? ST.empresas[0].cnpj : null; return novas.length; };
  RT.ccIr = n => { if (n === 4 && !ST.resultado) return; ST.etapa = n; render(); };
  RT.ccSet = (k, v, re) => { ST[k] = v; if (k === 'escritorio') localStorage.setItem('rt_cc_escritorio', v); if (k === 'origem') { ST.arquivos = []; ST.linhas = []; } if (k === 'busca' || k === 'filtro') ST.pagina = 1; if (re) render(); };
  RT.ccAtiv = (k, on) => { ST.atividades = ST.atividades.filter(x => x !== k); if (on) ST.atividades.push(k); localStorage.setItem('rt_cc_atividades', JSON.stringify(ST.atividades)); };
  RT.ccAtivSeg = seg => { ST.atividades = CC.atividadesDoSegmento(seg); localStorage.setItem('rt_cc_atividades', JSON.stringify(ST.atividades)); render(); };
  RT.ccAtivLimpar = () => { ST.atividades = []; localStorage.setItem('rt_cc_atividades', '[]'); render(); };
  RT.ccPag = d => { ST.pagina += d; render(); };
  RT.ccProcessar = () => { processar(); ST.etapa = 4; render(); RT.toast('Análise concluída.'); };
  RT.renderConsulta = render;
  RT.ccTemplate = () => {
    const linhas = [['Código Prod', 'Descrição', 'NCM', 'EX'].map(v => ({ v, s: 'cab' })), ['001', 'DIPIRONA 500MG 10CPR', '30049099', ''], ['002', 'LEITE EM PO INTEGRAL 400G', '04022110', ''], ['003', 'FRALDA INFANTIL G 30UN', '96190000', '']];
    RT.baixar(G.RTXlsxWriter.gerar([{ nome: 'Itens', linhas, larguras: [16, 50, 14, 8] }]), 'template-itens-cclasstrib.xlsx');
  };
  RT.ccAplicarSimulador = () => {
    const R = ST.resultado; if (!R) return; let n = 0;
    R.itens.forEach(i => { if (i.ncm) { RT.S.ncmManual[i.ncm] = CC.reducaoMedia(i.sug); n++; } });
    localStorage.setItem('rt_ncmManual', JSON.stringify(RT.S.ncmManual));
    RT.toast(`${n} NCMs gravados como ajuste para o simulador (Parâmetros → Ajustes manuais de NCM).`, 5000);
  };
  RT.ccExportar = () => {
    const R = ST.resultado; if (!R) return;
    const c = v => ({ v, s: 'cab' });
    const cab = [[{ v: 'Consulta cClassTrib em lote', s: 'titulo' }], [ST.escritorio || ''], ['Empresa', ST.empresa ? RT.fmtCnpj(ST.empresa) : 'todos os itens'], ['Data de referência', ST.data, 'Alíquotas do ano', ST.ano], ['Atividades', ST.atividades.map(k => (CC.ATIVIDADES[k] || {}).nome || k).join('; ') || 'nenhuma (benefício só com evidência)'], ['Alíquota zero de medicamentos', ST.zeroCandidatos ? 'aplicada aos candidatos do art. 146' : 'não aplicada (aguarda lista oficial)'], ['Base oficial', G.RTCClassBase.versao], ['Aviso', 'Sugestões de apoio à classificação. Confirme cada item (NCM, CST, cClassTrib e condições do anexo) antes de emitir documentos fiscais; a responsabilidade pela classificação é do contribuinte e do profissional que o assessora. Itens "conferir" e candidatos à alíquota zero exigem análise individual.'], []];
    const itens = cab.concat([[c('Código'), c('Descrição'), c('NCM'), c('EX'), c('Sentido'), c('Ocorrências'), c('Valor'), c('CST sugerido'), c('cClassTrib sugerido'), c('Descrição cClassTrib'), c('Red. IBS %'), c('Red. CBS %'), c('Alíq. IBS efetiva %'), c('Alíq. CBS efetiva %'), c('Confiança'), c('EAN'), c('Princípio ativo (CMED)'), c('Classe terapêutica'), c('Candidato alíquota zero'), c('Possibilidades'), c('CST informado'), c('cClassTrib informado'), c('Conferência')]],
      R.itens.map(i => [i.codigo, i.descricao, i.ncm, i.ex, i.sentido, i.ocorrencias, { v: Math.round(i.valor * 100) / 100, s: 'moeda' }, i.sug.cst, i.sug.cod, i.sug.nome, i.sug.redIbs, i.sug.redCbs, Math.round(i.aliqIbs * 1000) / 1000, Math.round(i.aliqCbs * 1000) / 1000, i.confianca, i.ean || '', i.med ? i.med.substancia : '', i.med ? i.med.classe : '', i.candidatoZero ? 'sim' : '', i.poss.length, i.infCst, i.infCod, i.conf || '']));
    const poss = [[c('Código'), c('Descrição'), c('NCM'), c('CST'), c('cClassTrib'), c('Descrição cClassTrib'), c('Red. IBS %'), c('Red. CBS %'), c('Item do anexo'), c('Condição'), c('Exceção'), c('Aderência %'), c('Aplicável'), c('Sugerida')]];
    R.itens.forEach(i => i.poss.forEach(p => poss.push([i.codigo, i.descricao, i.ncm, p.cst, p.cod, p.nome, p.redIbs, p.redCbs, p.item, p.cond, p.exc, Math.round(p.score * 100), p.aplicavel ? 'sim' : 'só com a atividade: ' + p.restrito.join('; '), p.cod === i.sug.cod ? 'sim' : ''])));
    const div = [[c('Código'), c('Descrição'), c('NCM'), c('Informado (CST · cClassTrib)'), c('Sugerido (CST · cClassTrib)'), c('Situação')]].concat(R.itens.filter(i => i.conf && i.conf !== 'confere').map(i => [i.codigo, i.descricao, i.ncm, i.infCst + ' · ' + i.infCod, i.sug.cst + ' · ' + i.sug.cod, i.conf]));
    const base = [[c('CST'), c('cClassTrib'), c('Nome'), c('Red. IBS %'), c('Red. CBS %'), c('Tipo de alíquota'), c('NF-e'), c('NFC-e'), c('Início vigência'), c('Fim vigência'), c('Legislação')]].concat(Object.entries(G.RTCClassBase.classes).map(([k, x]) => [x.cst, k, x.nome, +x.redIbs, +x.redCbs, G.RTCClassBase.tiposAliquota[x.tipoAliq] || x.tipoAliq, x.nfe ? 'sim' : 'não', x.nfce ? 'sim' : 'não', x.ini || '', x.fim || '', x.url || '']));
    RT.baixar(G.RTXlsxWriter.gerar([{ nome: 'Itens', linhas: itens, larguras: [14, 46, 11, 6, 9, 10, 14, 8, 12, 50, 9, 9, 11, 11, 11, 8, 9, 12, 12] }, { nome: 'Possibilidades', linhas: poss, larguras: [14, 40, 11, 6, 10, 46, 9, 9, 60, 30, 30, 9, 16, 8] }, { nome: 'Divergências', linhas: div, larguras: [14, 46, 11, 24, 24, 12] }, { nome: 'Tabela cClassTrib', linhas: base, larguras: [6, 10, 70, 9, 9, 16, 6, 6, 12, 12, 60] }]), 'consulta-cclasstrib.xlsx');
  };
  G.RTConsulta = { processar, lerPlanilhas, lerXmls, mapear };
})(typeof globalThis !== 'undefined' ? globalThis : this);

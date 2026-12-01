/* Importação e análise das planilhas de documentos fiscais (DFe — "Itens das notas" e "Notas").
 * - remove canceladas/denegadas e operações não realizadas;
 * - identifica a empresa (CNPJ), quais linhas são VENDA (faturamento), COMPRA, DEVOLUÇÃO, TRANSFERÊNCIA, REMESSA;
 * - usa CFOP quando há planilha de itens; usa emitente/destinatário quando há só planilha de notas;
 * - evita contar duas vezes a mesma nota (itens têm prioridade sobre o resumo da nota). */
(function (G) {
  'use strict';
  const X = G.RTXlsx, NCM = G.RTNcm;
  const num = v => {
    if (v === undefined || v === null || v === '') return 0;
    if (typeof v === 'number') return v;
    let s = String(v).trim();
    if (s.indexOf(',') >= 0) s = s.indexOf('.') >= 0 && s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(',', '.');
    const n = parseFloat(s); return isNaN(n) ? 0 : n;
  };
  const so = v => String(v || '').replace(/\D/g, '');
  const raiz = c => so(c).slice(0, 8);
  const per = p => { const m = String(p || '').match(/(\d{1,2})\/(\d{4})/); if (m) return m[2] + '-' + m[1].padStart(2, '0'); const d = String(p || '').match(/(\d{4})-(\d{2})/); return d ? d[1] + '-' + d[2] : '????-??'; };

  const s3 = l => new Set(l.split(' '));
  const CF = {
    venda: s3('101 102 103 104 105 106 107 108 109 110 111 112 113 114 115 116 117 118 119 120 122 123 124 125 251 252 253 254 255 256 257 258 301 302 303 304 305 306 307 351 352 353 354 355 356 357 359 360 401 402 403 405 651 652 653 654 655 656 667 932 933'),
    transf: s3('151 152 153 155 156 408 409 552 557 658 659'),
    devolCompra: s3('201 202 208 209 210 410 411 412 413 503 553 555 556 660 661 662 918 919'),
    devolVenda: s3('201 202 203 204 208 209 410 411 503 553 660 661 662 918 919'),
    compraEntrada: s3('101 102 111 113 116 117 118 120 121 122 124 125 126 128 401 403 406 407 551 556 652 653 932 933'),
    bonif: s3('910'),
    servico: s3('933 932')
  };
  const ROT = {
    venda: 'Venda — faturamento', venda_exp: 'Venda para o exterior (exportação)', servico: 'Prestação de serviço — faturamento',
    devolVenda: 'Devolução de venda (deduz o faturamento)', transf: 'Transferência entre estabelecimentos (excluída)',
    devolCompra: 'Devolução de compra (reduz as compras)', bonifDada: 'Bonificação/brinde dado (não é receita)',
    remessa: 'Remessa/retorno/outras saídas (excluída)', baixa: 'Baixa de estoque / perda (excluída)', ecf: 'Lançamento de cupom/ECF (excluído para não duplicar)',
    compra: 'Compra / aquisição (gera crédito)', bonifRec: 'Bonificação recebida (entra nas compras)', servTomado: 'Serviço tomado (outras despesas creditáveis)',
    outrasEntradas: 'Outras entradas (excluídas)', importacao: 'Importação (compra)'
  };
  function classItem(cfop, emitEmp, destEmp, tipo, opts) {
    const c = String(cfop || '').replace(/\D/g, '');
    const g = c[0], r = c.slice(1);
    if (emitEmp) {
      if (g === '5' || g === '6' || g === '7') {
        if (CF.venda.has(r)) return g === '7' ? 'venda_exp' : (CF.servico.has(r) ? 'servico' : 'venda');
        if (CF.transf.has(r)) return 'transf';
        if (CF.devolCompra.has(r)) return 'devolCompra';
        if (r === '910') return 'bonifDada';
        if (r === '927') return 'baixa';
        if (r === '929') return 'ecf';
        return 'remessa';
      }
      if (g === '1' || g === '2' || g === '3') {
        if (CF.devolVenda.has(r)) return 'devolVenda';
        if (g === '3') return 'importacao';
        if (CF.compraEntrada.has(r)) return 'compra';
        if (CF.transf.has(r)) return 'transf';
        return 'outrasEntradas';
      }
      return 'remessa';
    }
    if (destEmp) {
      if (g === '5' || g === '6') {
        if (CF.servico.has(r)) return 'servTomado';
        if (CF.venda.has(r)) return 'compra';
        if (r === '910') return opts.bonifComoCompra ? 'bonifRec' : 'outrasEntradas';
        if (CF.transf.has(r)) return 'transf';
        if (CF.devolCompra.has(r)) return 'outrasEntradas';
        return 'outrasEntradas';
      }
      if (g === '1' || g === '2' || g === '3') {
        if (CF.devolVenda.has(r)) return 'devolCompra'; // fornecedor registrou a nossa devolução
        return 'outrasEntradas';
      }
    }
    return null;
  }

  const COLS_ITENS = ['Produto', 'ExTipi', 'DataEmissaoNfe', 'ChaveAcesso', 'IdItem', 'Item', 'TipoOperacaoDocumento', 'SituacaoDocumento', 'PeriodoDeReferencia', 'SnSnaEmitente', 'CnpjEmitente', 'CnpjOuCpfDoEmitente', 'CnpjOuCpfDoDestinatario', 'CnpjDoDestinatario', 'CpfDoDestinatario', 'NcmProduto', 'DescricaoProduto', 'CfopProduto', 'ValorTotalProduto', 'ValorDesconto', 'ValorFrete', 'ValorSeguro', 'ValorOutrasDespesas', 'ValorICMS', 'PercentualIcmsAliq', 'IcmsTributacao', 'CClassTribIbscbs', 'PercentualRedAliqCClassTribCbs', 'PercentualRedAliqCClassTribIbsUf', 'ValorIcmsst', 'UfEmitente', 'UfDestinatario', 'CstIbscbs', 'ValorIpi', 'OrigemMercadoria', 'PercentualReducaoBc', 'PercentualAliqIcmsEfetiva', 'ValorIcmssnCredito'];
  // Planilha padrão do sistema (aceita dados de qualquer estado: basta preencher estas colunas)
  const PADRAO = { chave: 'Chave de acesso', data: 'Data de emissão', tipo: 'Tipo (E/S)', situacao: 'Situação', modelo: 'Modelo (55/65)', emit: 'CNPJ emitente', snEmit: 'Emitente no Simples (S/N)', dest: 'CNPJ/CPF destinatário', cfop: 'CFOP', codigo: 'Código do produto', descricao: 'Descrição', ncm: 'NCM', ex: 'EX TIPI', valor: 'Valor total do item', desconto: 'Desconto', icms: 'ICMS destacado', cst: 'CST IBS/CBS', cclass: 'cClassTrib' };
  const PADRAO_COLS = ['chave', 'data', 'tipo', 'situacao', 'modelo', 'emit', 'snEmit', 'dest', 'cfop', 'codigo', 'descricao', 'ncm', 'ex', 'valor', 'desconto', 'icms', 'cst', 'cclass'];
  const perData = d => { const s = String(d || ''); let m = s.match(/(\d{4})-(\d{2})/); if (m) return m[1] + '-' + m[2]; m = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (m) return m[3] + '-' + m[2].padStart(2, '0'); m = s.match(/(\d{1,2})\/(\d{4})/); if (m) return m[2] + '-' + m[1].padStart(2, '0'); if (/^\d{5}(\.\d+)?$/.test(s)) { const dt = new Date(Math.round((+s - 25569) * 864e5)); return dt.toISOString().slice(0, 7); } return '????-??'; };
  // exporta as linhas lidas (de qualquer formato) na planilha padrão
  function linhasPadrao(raw) {
    const out = [PADRAO_COLS.map(k => PADRAO[k])];
    for (const r of raw.itensRows) out.push([r.chave, r.data || r.mes, r.tipo, r.sit, r.mod || '', r.emit, r.sn === '1' ? 'S' : (r.sn === '0' ? 'N' : ''), r.dest, r.cfop, r.cod || '', r.desc || '', r.ncm, r.ex || '', Math.round(r.v * 100) / 100, '', r.icms || '', r.cst || '', r.cclass || '']);
    for (const r of raw.notasRows) if (!raw.chavesItens.has(r.chave)) out.push([r.chave, r.mes, r.tipo, r.sit, r.mod || '', r.emit, '', r.dest, '', '', 'Nota sem planilha de itens', '', '', Math.round(r.v * 100) / 100, '', r.icms || '', '', '']);
    return out;
  }
  const COLS_NOTAS = ['PeriodoDeReferencia', 'ModeloDocumento', 'TipoDocumento', 'TipoDeOperacaoEntradaOuSaida', 'Situacao', 'ChaveAcesso', 'CnpjOuCpfDoEmitente', 'CnpjDoEmitente', 'NomeEmitente', 'UfEmitente', 'CnpjOuCpfDoDestinatario', 'CnpjDoDestinatario', 'CpfDoDestinatario', 'NomeDestinatario', 'UfDestinatario', 'ValorTotalNota', 'ValorProdServ', 'ValorDesconto', 'ValorFrete', 'ValorSeguro', 'ValorDespesaAcessoria', 'ValorTotalICMSST', 'ValorIPI', 'ValorTotalICMS', 'ValorTotalFcpST', 'UltimoEventoDestinatario'];

  // ---- ICMS: alíquotas interestaduais (Resolução do Senado 22/1989; importados 4%: Resolução do Senado 13/2012)
  const SUL_SUDESTE = new Set(['SP', 'RJ', 'MG', 'PR', 'SC', 'RS']); // o ES fica fora: recebe 7% do Sul/Sudeste
  const ORIGEM_IMPORTADA = new Set(['1', '2', '3', '8']); // 6 e 7 (sem similar nacional, lista Camex) não entram nos 4%
  function aliqInterestadual(ufO, ufD, origem) {
    if (ORIGEM_IMPORTADA.has(String(origem || '').slice(0, 1))) return 0.04;
    if (SUL_SUDESTE.has(ufO) && !SUL_SUDESTE.has(ufD)) return 0.07;
    return 0.12;
  }
  const CFOP_PROD_IS = new Set('101 103 105 107 109 111 113 116 118 122 124 125 401 402'.split(' '));
  const aliqInternaUf = uf => (((G.RTParams || {}).aliquotaInternaIcms) || {})[uf] || null;
  const CSOSN = new Set(['101', '102', '103', '201', '202', '203', '300', '400', '500', '900']);
  function tribIcms(r) { let c = String(r.csosn || '').replace(/\D/g, ''); if (CSOSN.has(c)) return { sn: true, c }; if (c.length === 3) c = c.slice(1); return { sn: false, c }; }
  // compra com ICMS-ST retido (ou cobrado anteriormente)
  const stCompra = (t, r) => r.st > 0 || (t.sn ? /^(201|202|203|500)$/.test(t.c) : /^(10|30|60|70)$/.test(t.c)) || /^(5401|5403|5405|6401|6403|6404)$/.test(r.cfop);
  // venda de mercadoria que já teve o ICMS retido por ST (substituído): sem débito próprio
  const stVenda = (t, r) => (t.sn ? t.c === '500' : t.c === '60') || /^(5405|6405|5656|5667)$/.test(r.cfop);
  const isentoIcms = t => t.sn ? /^(103|300|400)$/.test(t.c) : /^(40|41|50)$/.test(t.c);
  // perfil do NCM pelas compras: ST, isento ou alíquota efetiva interna praticada pelos fornecedores do regime normal da mesma UF
  function perfilIcms(itensRows, emp, ufEmp) {
    const pf = {};
    for (const r of itensRows) {
      if (r.sit !== 'Autorizado' || r.dest !== emp || r.emit === emp || !r.ncm || r.tipo !== 'S') continue;
      const t = tribIcms(r), w = Math.max(r.v, 0.01), p = pf[r.ncm] || (pf[r.ncm] = { st: 0, isento: 0, trib: 0, aliq: 0, peso: 0 });
      p.peso += w;
      if (stCompra(t, r)) p.st += w;
      else if (isentoIcms(t)) p.isento += w;
      else if (!t.sn && ufEmp && r.ufE === ufEmp && r.pIcms > 0) { const ef = r.pEfet > 0 ? r.pEfet : r.pIcms * (1 - (r.redBc || 0) / 100); p.trib += w; p.aliq += w * ef / 100; }
    }
    const out = {};
    for (const [k, p] of Object.entries(pf)) {
      if (p.st > 0.5 * p.peso) out[k] = { tipo: 'st' };
      else if (p.isento > 0.5 * p.peso) out[k] = { tipo: 'isento' };
      else if (p.trib > 0) out[k] = { tipo: 'trib', aliq: p.aliq / p.trib };
    }
    return out;
  }

  // itens: [valor, alíq. interestadual, alíq. interna, fornecedor do Simples (1/0)]
  function calcAntecipacao(itens, regra) {
    const g = Object.assign({ escopo: 'todas', base: 'fora', dispensaFornSN: false, difMin: 0 }, regra || {});
    let total = 0, imp = 0, base = 0;
    if (g.escopo === 'nao') return { total, imp, base };
    for (const [v, ae, ai, sn] of itens || []) {
      if (g.escopo === 'importados' && ae > 0.0401) continue;
      if (g.dispensaFornSN && sn) continue;
      const dif = ai - ae; if (dif <= (g.difMin || 0) + 1e-9) continue;
      const val = g.base === 'dentro' ? Math.max(0, v * (1 - ae) / (1 - ai) * ai - v * ae) : v * dif;
      total += val; base += v; if (ae <= 0.0401) imp += val;
    }
    return { total, imp, base };
  }
  const regraAntecipacao = uf => { const P = G.RTParams || {}, r = (P.antecipacaoUf || {})[uf]; return Object.assign({}, P.antecipacaoPadrao || {}, r || {}, r ? { conferir: !!r.conferir } : {}, { uf }); };

  function novoAcc() {
    const o = () => ({ total: 0, qtd: 0 });
    return {
      porClasse: {}, porCfop: {}, porMes: {}, porArquivo: {}, vendasNcm: {}, comprasNcm: {}, cclassCompras: {}, fornecedores: {}, clientes: {},
      canceladas: { qtd: 0, valor: 0, linhas: 0 }, naoRealizadas: { qtd: 0, valor: 0 }, ignoradas: { qtd: 0, valor: 0 },
      icms: { vendasTributadas: 0, vendasST: 0, vendasOutras: 0, debitoAliq: 0, creditoCompras: 0, comprasST: 0, debitoNota: 0, debitoPerfil: 0, debitoModal: 0, debitoInterContrib: 0, debitoInterNaoContrib: 0, stInferido: 0, vendasInter: 0, comprasInter: 0, antecipacao: 0, antecipacaoImport: 0, antecItens: [], ufEmpresa: null, ncmPerfil: 0, isBase: 0, isValor: 0 },
      modelos: { nfce: o(), nfe: o() }, nomes: {}
    };
  }
  function add(map, k, v, extra) { const x = map[k] || (map[k] = Object.assign({ valor: 0, qtd: 0 }, extra || {})); x.valor += v; x.qtd++; return x; }

  // ---- XML de NF-e / NFC-e (nfeProc) e eventos de cancelamento (procEventoNFe)
  const xdec = s => (G.RTXlsx && G.RTXlsx.dec) ? G.RTXlsx.dec(s) : s;
  const xtag = (b, t) => { const m = b && b.match(new RegExp('<' + t + '>([^<]*)</' + t + '>')); return m ? xdec(m[1]) : ''; };
  const xgrp = (b, t) => { const m = b && b.match(new RegExp('<' + t + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + t + '>')); return m ? m[1] : ''; };
  function lerXmlNfe(txt, fi, ctx) {
    if (/<procEventoNFe|<evento[\s>]/.test(txt) && !/<infNFe/.test(txt)) {
      if (xtag(txt, 'tpEvento') === '110111') { const ch = xtag(txt, 'chNFe'); if (ch) ctx.canceladas.add(ch); }
      return 0;
    }
    const inf = xgrp(txt, 'infNFe'); if (!inf) return 0;
    const idm = txt.match(/<infNFe[^>]*Id="NFe(\d{44})"/); const chave = idm ? idm[1] : xtag(txt, 'chNFe');
    const ide = xgrp(inf, 'ide'), emitB = xgrp(inf, 'emit'), destB = xgrp(inf, 'dest');
    const cStat = xtag(xgrp(txt, 'protNFe'), 'cStat');
    const sit = !cStat || cStat === '100' || cStat === '150' ? 'Autorizado' : 'Cancelado';
    const emit = so(xtag(emitB, 'CNPJ') || xtag(emitB, 'CPF')), dest = so(xtag(destB, 'CNPJ') || xtag(destB, 'CPF'));
    const crt = xtag(emitB, 'CRT');
    const ufE = xtag(xgrp(emitB, 'enderEmit'), 'UF').toUpperCase(), ufD = (xtag(xgrp(destB, 'enderDest'), 'UF') || '').toUpperCase();
    const dh = xtag(ide, 'dhEmi') || xtag(ide, 'dEmi'), mes = (dh.match(/^(\d{4})-(\d{2})/) || []).slice(1).join('-') || '????-??';
    const tipo = xtag(ide, 'tpNF') === '0' ? 'E' : 'S', mod = xtag(ide, 'mod') || chave.slice(20, 22);
    let n = 0;
    const re = /<det\s+nItem="(\d+)"[^>]*>([\s\S]*?)<\/det>/g; let m;
    while ((m = re.exec(inf))) {
      const k = chave + '|' + m[1]; if (ctx.vistos.has(k)) { ctx.dup++; continue; } ctx.vistos.add(k);
      const d = m[2], pr = xgrp(d, 'prod'), imp = xgrp(d, 'imposto');
      const icG = xgrp(imp, 'ICMS'), ic = (icG.match(/<ICMS\w*>([\s\S]*?)<\/ICMS\w*>/) || [])[1] || icG;
      const ib = xgrp(imp, 'IBSCBS');
      const r = {
        a: fi, chave, tipo, sit, mes, sn: crt === '1' || crt === '2' || crt === '4' ? '1' : (crt ? '0' : undefined), emit, dest,
        ncm: so(xtag(pr, 'NCM')), desc: xtag(pr, 'xProd'), cfop: so(xtag(pr, 'CFOP')),
        v: num(xtag(pr, 'vProd')) - num(xtag(pr, 'vDesc')) + num(xtag(pr, 'vFrete')) + num(xtag(pr, 'vSeg')) + num(xtag(pr, 'vOutro')),
        icms: num(xtag(ic, 'vICMS')), pIcms: num(xtag(ic, 'pICMS')), csosn: xtag(ic, 'CSOSN') || xtag(ic, 'CST'), st: num(xtag(ic, 'vICMSST')),
        cclass: xtag(ib, 'cClassTrib'), pRed: xtag(xgrp(ib, 'gCBS'), 'pRedAliq') || undefined, mod,
        ufE, ufD, orig: xtag(ic, 'orig').slice(0, 1), redBc: num(xtag(ic, 'pRedBC')), pEfet: 0, snCred: num(xtag(ic, 'vCredICMSSN')),
        cod: xtag(pr, 'cProd'), ex: so(xtag(pr, 'EXTIPI')), src: 'xml'
      };
      ctx.itensRows.push(r); n++;
      if (sit === 'Autorizado') { if (tipo === 'S') ctx.contEmit[emit] = (ctx.contEmit[emit] || 0) + 1; ctx.contDest[dest] = (ctx.contDest[dest] || 0) + 1; }
    }
    if (n && chave) ctx.chavesItens.add(chave);
    return n;
  }

  async function analisar(files, opts = {}) {
    opts = Object.assign({ bonifComoCompra: true, ufPadrao: 'SC', aliqInterna: 0.17 }, opts);
    const arquivos = [];
    const itensRows = [], notasRows = [], chavesItens = new Set(), vistos = new Set();
    const contEmit = {}, contDest = {};
    const cnpjNome = []; // do nome do arquivo
    const raw0 = { canceladas: new Set() }; // chaves canceladas por evento (XML)
    for (let fi = 0; fi < files.length; fi++) {
      const f = files[fi];
      const info = { nome: f.name, tamanho: f.size, tipo: 'desconhecido', linhas: 0, canceladas: 0, duplicadas: 0 };
      arquivos.push(info);
      const mm = f.name.match(/\d{14}/); if (mm) cnpjNome.push(mm[0]);
      let tipo = null;
      if (/\.(xml|zip)$/i.test(f.name)) {
        try {
          const ctx = { itensRows, chavesItens, contEmit, contDest, vistos, canceladas: raw0.canceladas, dup: 0 };
          const lista = /\.zip$/i.test(f.name) ? await X.abrirZip(f) : [{ nome: f.name, texto: () => f.text() }];
          let nItens = 0, nXml = 0;
          for (let j = 0; j < lista.length; j++) {
            let txt = ''; try { txt = await lista[j].texto(); } catch (e) { ctx.falhas = (ctx.falhas || 0) + 1; continue; }
            const q = lerXmlNfe(txt, fi, ctx); if (q) { nXml++; nItens += q; }
            if (opts.onProgress && j % 200 === 0) opts.onProgress(fi, files.length, j / lista.length, f.name);
          }
          info.tipo = 'xml'; info.linhas = nItens; info.xmls = nXml; info.duplicadas = ctx.dup; if (lista.incompleto) info.aviso = 'zip incompleto (download interrompido?): ' + nXml + ' XMLs recuperados';
          if (!nXml) info.erro = 'nenhum XML de NF-e/NFC-e encontrado';
        } catch (e) { info.erro = e.message; info.tipo = 'xml'; }
        continue;
      }
      try {
        await X.lerPlanilha(f, {
          onHeader: h => {
            if (h.includes('CfopProduto') || h.includes('NcmProduto')) { tipo = 'itens'; return COLS_ITENS; }
            if (h.includes(PADRAO.cfop) && h.includes(PADRAO.valor)) { tipo = 'padrao'; return null; }
            if (h.includes('ValorTotalNota')) { tipo = 'notas'; return COLS_NOTAS; }
            tipo = 'desconhecido'; return [];
          },
          onRow: o => {
            info.linhas++;
            if (tipo === 'itens') {
              const chave = o.ChaveAcesso || '';
              const k = chave + '|' + (o.IdItem || o.Item || '') + '|' + (o.CfopProduto || '') + '|' + (o.ValorTotalProduto || '');
              if (vistos.has(k)) { info.duplicadas++; return; }
              vistos.add(k);
              const emit = so(o.CnpjEmitente || o.CnpjOuCpfDoEmitente), dest = so(o.CnpjOuCpfDoDestinatario || o.CnpjDoDestinatario || o.CpfDoDestinatario);
              const r = {
                a: fi, chave, tipo: o.TipoOperacaoDocumento, sit: o.SituacaoDocumento || 'Autorizado', mes: per(o.PeriodoDeReferencia),
                sn: o.SnSnaEmitente, emit, dest, ncm: so(o.NcmProduto), desc: o.DescricaoProduto, cfop: so(o.CfopProduto),
                v: num(o.ValorTotalProduto) - num(o.ValorDesconto) + num(o.ValorFrete) + num(o.ValorSeguro) + num(o.ValorOutrasDespesas),
                icms: num(o.ValorICMS), pIcms: num(o.PercentualIcmsAliq), csosn: String(o.IcmsTributacao || ''), st: num(o.ValorIcmsst),
                cclass: o.CClassTribIbscbs, pRed: o.PercentualRedAliqCClassTribCbs, mod: chave.slice(20, 22),
                ufE: String(o.UfEmitente || '').trim().toUpperCase(), ufD: String(o.UfDestinatario || '').trim().toUpperCase(),
                orig: String(o.OrigemMercadoria || '').trim().slice(0, 1), redBc: num(o.PercentualReducaoBc), pEfet: num(o.PercentualAliqIcmsEfetiva), snCred: num(o.ValorIcmssnCredito)
              };
              if (r.sit !== 'Autorizado') { info.canceladas++; }
              itensRows.push(r); if (chave) chavesItens.add(chave);
              if (r.sit === 'Autorizado') { if (r.tipo === 'S') contEmit[emit] = (contEmit[emit] || 0) + 1; contDest[dest] = (contDest[dest] || 0) + 1; }
            } else if (tipo === 'padrao') {
              const P2 = PADRAO, chave = String(o[P2.chave] || ('PAD' + fi + '-' + info.linhas)).trim();
              const sitP = String(o[P2.situacao] || 'Autorizado');
              const r = {
                a: fi, chave, tipo: String(o[P2.tipo] || 'S').trim().toUpperCase().slice(0, 1), sit: /cancel|deneg|inutil/i.test(sitP) ? 'Cancelado' : 'Autorizado', mes: perData(o[P2.data]),
                sn: /^s/i.test(o[P2.snEmit] || '') ? '1' : (/^n/i.test(o[P2.snEmit] || '') ? '0' : undefined), emit: so(o[P2.emit]), dest: so(o[P2.dest]), ncm: so(o[P2.ncm]), desc: o[P2.descricao], cfop: so(o[P2.cfop]),
                v: num(o[P2.valor]) - num(o[P2.desconto]), icms: num(o[P2.icms]), pIcms: 0, csosn: '', st: 0, cclass: o[P2.cclass], pRed: undefined, mod: String(o[P2.modelo] || '55'),
                cod: o[P2.codigo], ex: so(o[P2.ex]), data: o[P2.data], cst: o[P2.cst]
              };
              if (r.sit !== 'Autorizado') info.canceladas++;
              itensRows.push(r); chavesItens.add(chave);
              if (r.sit === 'Autorizado') { if (r.tipo === 'S') contEmit[r.emit] = (contEmit[r.emit] || 0) + 1; contDest[r.dest] = (contDest[r.dest] || 0) + 1; }
            } else if (tipo === 'notas') {
              const emit = so(o.CnpjDoEmitente || o.CnpjOuCpfDoEmitente), dest = so(o.CnpjOuCpfDoDestinatario || o.CnpjDoDestinatario || o.CpfDoDestinatario);
              const r = {
                a: fi, chave: o.ChaveAcesso || '', tipo: o.TipoDeOperacaoEntradaOuSaida, sit: o.Situacao || 'Autorizado', mes: per(o.PeriodoDeReferencia),
                mod: String(o.ModeloDocumento || '').trim() || (o.ChaveAcesso || '').slice(20, 22), emit, dest, nomeEmit: o.NomeEmitente, nomeDest: o.NomeDestinatario,
                v: num(o.ValorTotalNota) - num(o.ValorTotalICMSST) - num(o.ValorIPI) - num(o.ValorTotalFcpST), icms: num(o.ValorTotalICMS), st: num(o.ValorTotalICMSST),
                evento: o.UltimoEventoDestinatario || ''
              };
              if (r.sit !== 'Autorizado') info.canceladas++;
              notasRows.push(r);
              if (r.sit === 'Autorizado') { if (r.tipo === 'S') contEmit[emit] = (contEmit[emit] || 0) + 1; contDest[dest] = (contDest[dest] || 0) + 1; }
            }
          },
          onProgress: p => opts.onProgress && opts.onProgress(fi, files.length, p, f.name)
        });
      } catch (e) { info.erro = e.message; }
      info.tipo = tipo || 'desconhecido';
    }
    if (raw0.canceladas.size) for (const r of itensRows) if (raw0.canceladas.has(r.chave)) r.sit = 'Cancelado';
    // a mesma nota em XML e na planilha de itens: fica a versão do XML
    const chXml = new Set(itensRows.filter(r => r.src === 'xml').map(r => r.chave));
    if (chXml.size && itensRows.some(r => r.src !== 'xml' && chXml.has(r.chave))) {
      let tirados = 0; const ficam = itensRows.filter(r => { const fora = r.src !== 'xml' && chXml.has(r.chave); if (fora) { tirados++; const a = arquivos[r.a]; if (a) a.duplicadas = (a.duplicadas || 0) + 1; } return !fora; });
      itensRows.length = 0; ficam.forEach(r => itensRows.push(r));
    }
    const raw = { arquivos, itensRows, notasRows, chavesItens, contEmit, contDest, cnpjNome };
    return agregar(raw, opts);
  }

  /* agrega as linhas lidas. opts.competencia = 'AAAA-MM' (um mês específico) ou vazio (média do período);
   * opts.comprasMetodo = 'padrao' (compras + devoluções de venda) ou 'liquido' (compras − devoluções de compra) */
  function agregar(raw, opts) {
    opts = Object.assign({ bonifComoCompra: true, aliqInterna: 0.17, comprasMetodo: 'padrao' }, opts || {});
    const { arquivos, itensRows, notasRows, chavesItens, contEmit, contDest, cnpjNome } = raw;
    const comp = opts.competencia || null;
    // ---- empresa: CNPJ do nome dos arquivos ou o que mais aparece como emitente E destinatário
    let emp = opts.cnpjEmpresa ? so(opts.cnpjEmpresa) : null;
    if (!emp) {
      const cont = {}; cnpjNome.filter(x => typeof x === 'string').forEach(c => cont[c] = (cont[c] || 0) + 1000);
      for (const c of Object.keys(contEmit)) if (c.length === 14) cont[c] = (cont[c] || 0) + contEmit[c] + (contDest[c] || 0) * 0.5;
      for (const c of Object.keys(contDest)) if (c.length === 14 && contEmit[c]) cont[c] = (cont[c] || 0);
      emp = Object.keys(cont).sort((a, b) => cont[b] - cont[a])[0] || '';
    }
    const empRaiz = raiz(emp);
    const acc = novoAcc();
    const nomes = acc.nomes;
    notasRows.forEach(r => { if (r.nomeEmit && r.emit) nomes[r.emit] = r.nomeEmit; if (r.nomeDest && r.dest) nomes[r.dest] = r.nomeDest; });
    const fornecedoresConhecidos = new Set();
    itensRows.forEach(r => { if (r.dest === emp && r.emit !== emp) fornecedoresConhecidos.add(r.emit); });
    notasRows.forEach(r => { if (r.dest === emp && r.emit !== emp && r.tipo === 'S') fornecedoresConhecidos.add(r.emit); });

    const lanc = (classe, r, cfopKey, motivo) => {
      const v = r.v;
      const mm = acc.porMes[r.mes] || (acc.porMes[r.mes] = { vendas: 0, devolucoes: 0, compras: 0, devolCompras: 0, outrosExcluidos: 0 });
      if (classe === 'venda' || classe === 'venda_exp' || classe === 'servico') mm.vendas += v;
      else if (classe === 'devolVenda') mm.devolucoes += v;
      else if (classe === 'compra' || classe === 'bonifRec' || classe === 'importacao' || classe === 'servTomado') mm.compras += v;
      else if (classe === 'devolCompra') mm.devolCompras += v;
      else mm.outrosExcluidos += v;
      if (comp && r.mes !== comp) return false;
      const pa = acc.porArquivo[r.a] || (acc.porArquivo[r.a] = {}); pa[classe] = (pa[classe] || 0) + v;
      const pc = acc.porClasse[classe] || (acc.porClasse[classe] = { valor: 0, qtd: 0, rotulo: ROT[classe] || classe });
      pc.valor += v; pc.qtd++;
      const ck = (cfopKey || '—') + '|' + classe;
      const x = acc.porCfop[ck] || (acc.porCfop[ck] = { cfop: cfopKey || '—', classe, rotulo: ROT[classe] || classe, valor: 0, qtd: 0, motivo });
      x.valor += v; x.qtd++;
      return true;
    };
    // ---- UF da empresa (pelas próprias notas) e perfil de ICMS por NCM (pelas compras)
    const ufEmp = (() => { const c = {}; for (const r of itensRows) { if (r.emit === emp && r.ufE) c[r.ufE] = (c[r.ufE] || 0) + 1; if (r.dest === emp && r.ufD) c[r.ufD] = (c[r.ufD] || 0) + 0.5; } return Object.keys(c).sort((a, b) => c[b] - c[a])[0] || opts.uf || null; })();
    const perfil = perfilIcms(itensRows, emp, ufEmp);
    acc.icms.ufEmpresa = ufEmp; acc.icms.ncmPerfil = Object.keys(perfil).length;
    const aliqUf = aliqInternaUf(ufEmp) || opts.aliqInterna;
    // ---- itens
    for (const r of itensRows) {
      if (r.sit !== 'Autorizado') { acc.canceladas.linhas++; acc.canceladas.valor += r.v; continue; }
      const emitEmp = r.emit === emp, destEmp = r.dest === emp;
      let cl = classItem(r.cfop, emitEmp, destEmp, r.tipo, opts);
      if (!cl) { acc.ignoradas.qtd++; acc.ignoradas.valor += r.v; continue; }
      // transferências entre estabelecimentos da mesma raiz
      if ((cl === 'compra' || cl === 'venda') && ((emitEmp && raiz(r.dest) === empRaiz && r.dest !== emp) || (destEmp && raiz(r.emit) === empRaiz))) cl = 'transf';
      if (!lanc(cl, r, r.cfop)) continue;
      if (cl === 'venda' || cl === 'venda_exp' || cl === 'servico') {
        const nx = add(acc.vendasNcm, r.ncm || '(sem NCM)', r.v, { desc: r.desc });
        if (!nx.desc && r.desc) nx.desc = r.desc;
        const modo = r.mod === '65' ? 'nfce' : 'nfe'; acc.modelos[modo].total += r.v;
        if (r.dest && r.dest.length === 14 && raiz(r.dest) !== empRaiz) add(acc.clientes, r.dest, r.v);
        // ICMS para apuração débito × crédito (regime normal)
        const t = tribIcms(r), I = acc.icms;
        // Imposto Seletivo: só na venda de produção própria (CFOP x101, x401…) de produto sujeito
        if (cl === 'venda' && CFOP_PROD_IS.has(String(r.cfop || '').slice(1)) && r.ncm) {
          const a = ((G.RTParams || {}).isAliquotas2027 || []).find(([pre]) => r.ncm.startsWith(pre));
          if (a) { I.isBase += r.v; I.isValor += r.v * a[1]; }
        }
        const interna = !r.ufD || !ufEmp || r.ufD === ufEmp;
        if (cl === 'venda_exp') I.vendasOutras += r.v; // exportação: imune
        else if (cl === 'servico') { /* serviço: ISS */ }
        else if (stVenda(t, r)) I.vendasST += r.v;
        else if (isentoIcms(t)) I.vendasOutras += r.v;
        else if (!t.sn && r.icms > 0) { I.vendasTributadas += r.v; I.debitoAliq += r.icms; I.debitoNota += r.icms; if (!interna) I.vendasInter += r.v; } // regime normal: ICMS destacado na nota
        else if (!interna) {
          // outra UF: contribuinte (CNPJ) paga a interestadual; não contribuinte (CPF) = interestadual + DIFAL = alíquota interna do destino (EC 87/2015)
          const contrib = String(r.dest || '').length === 14;
          const ae = aliqInterestadual(ufEmp, r.ufD, r.orig), ai = aliqInternaUf(r.ufD) || aliqUf;
          const val = contrib ? r.v * ae : r.v * ae + Math.max(0, r.v * (1 - ae) / (1 - ai) * ai - r.v * ae); // DIFAL por dentro (base dupla)
          I.vendasTributadas += r.v; I.vendasInter += r.v; I.debitoAliq += val; I[contrib ? 'debitoInterContrib' : 'debitoInterNaoContrib'] += val;
        } else {
          const pf = perfil[r.ncm];
          if (pf && pf.tipo === 'st') { I.vendasST += r.v; I.stInferido += r.v; }
          else if (pf && pf.tipo === 'isento') I.vendasOutras += r.v;
          else { const al = pf ? pf.aliq : aliqUf; I.vendasTributadas += r.v; I.debitoAliq += r.v * al; I[pf ? 'debitoPerfil' : 'debitoModal'] += r.v * al; }
        }
      } else if (cl === 'compra' || cl === 'bonifRec' || cl === 'importacao' || cl === 'servTomado') {
        const fx = add(acc.fornecedores, r.emit, r.v, { sn: null });
        if (r.sn === '1' || r.sn === '0') fx.sn = r.sn === '1';
        if (cl !== 'servTomado') add(acc.comprasNcm, r.ncm || '(sem NCM)', r.v, { desc: r.desc });
        const t = tribIcms(r), I = acc.icms;
        if (stCompra(t, r)) I.comprasST += r.v; else I.creditoCompras += r.icms + (r.snCred || 0);
        // antecipação (Simples): compra de outra UF para revenda, sem ST — diferença entre a alíquota interna e a interestadual (LC 123, art. 13, § 1º, XIII, "g")
        if (cl === 'compra' && r.ufE && ufEmp && r.ufE !== ufEmp && !stCompra(t, r) && !isentoIcms(t)) {
          const pf = perfil[r.ncm];
          if (!pf || pf.tipo === 'trib') {
            const ai = pf ? pf.aliq : aliqUf;
            const ae = (!t.sn && r.pIcms > 0) ? r.pIcms / 100 : aliqInterestadual(r.ufE, ufEmp, r.orig);
            I.antecItens.push([Math.round(r.v * 100) / 100, ae, ai, (t.sn || r.sn === '1') ? 1 : 0]); I.comprasInter += r.v;
          }
        }
        if (r.cclass && r.ncm) {
          const cod = String(r.cclass).padStart(6, '0');
          const c = acc.cclassCompras[r.ncm] || (acc.cclassCompras[r.ncm] = { n: 0, peso: 0, porCod: {} });
          c.n++; c.peso += Math.max(r.v, 0.01); c.porCod[cod] = (c.porCod[cod] || 0) + Math.max(r.v, 0.01);
        }
      } else if (cl === 'devolCompra') {
        if (acc.fornecedores[r.dest]) acc.fornecedores[r.dest].valor -= 0; // mantido em separado
      }
    }
    { const rg = opts.antecipacaoRegra || regraAntecipacao(ufEmp), c = calcAntecipacao(acc.icms.antecItens, rg); acc.icms.antecipacao = c.total; acc.icms.antecipacaoImport = c.imp; acc.icms.antecRegra = rg; }
    // ---- notas sem itens correspondentes
    for (const r of notasRows) {
      if (r.chave && chavesItens.has(r.chave)) continue;
      if (r.sit !== 'Autorizado') { acc.canceladas.qtd++; acc.canceladas.valor += r.v; continue; }
      if (/n[aã]o realizada|desconhec/i.test(r.evento)) { acc.naoRealizadas.qtd++; acc.naoRealizadas.valor += r.v; lanc('remessa', r, 'nota', 'Destinatário declarou operação não realizada/desconhecida'); continue; }
      const emitEmp = r.emit === emp, destEmp = r.dest === emp;
      let cl = null;
      if (emitEmp && r.tipo === 'S') {
        if (r.dest && raiz(r.dest) === empRaiz) cl = 'transf';
        else if (r.dest && fornecedoresConhecidos.has(r.dest)) cl = 'devolCompra';
        else cl = 'venda';
      } else if (emitEmp && r.tipo === 'E') cl = 'devolVenda';
      else if (destEmp && r.tipo === 'S') cl = raiz(r.emit) === empRaiz ? 'transf' : 'compra';
      else if (destEmp && r.tipo === 'E') cl = 'devolCompra';
      if (!cl) { acc.ignoradas.qtd++; acc.ignoradas.valor += r.v; continue; }
      if (!lanc(cl, r, r.mod === '65' ? 'NFC-e (nota)' : 'NF-e (nota)')) continue;
      if (cl === 'venda') {
        add(acc.vendasNcm, '(nota sem itens)', r.v, { desc: 'Notas sem planilha de itens — usa a composição do segmento' });
        const modo = r.mod === '65' ? 'nfce' : 'nfe'; acc.modelos[modo].total += r.v;
        if (r.dest && r.dest.length === 14 && raiz(r.dest) !== empRaiz) add(acc.clientes, r.dest, r.v);
      } else if (cl === 'compra') {
        add(acc.fornecedores, r.emit, r.v, { sn: null });
        add(acc.comprasNcm, '(nota sem itens)', r.v, {});
        acc.icms.creditoCompras += r.icms;
      }
    }
    // ---- totais
    const C = acc.porClasse, val = k => (C[k] ? C[k].valor : 0);
    const vendas = val('venda') + val('venda_exp') + val('servico');
    const devol = val('devolVenda');
    const compras = val('compra') + val('bonifRec') + val('importacao');
    const devolCompras = val('devolCompra');
    const servTomados = val('servTomado');
    const meses = Object.keys(acc.porMes).filter(m => acc.porMes[m].vendas > 0).sort();
    const nMeses = comp ? 1 : (meses.length || 1);
    // RBT12: com competência, os 12 meses anteriores a ela (PGDAS); sem competência, os últimos 12 meses
    const ult12 = comp ? meses.filter(m => m < comp).slice(-12) : meses.slice(-12);
    const base12 = ult12.length ? ult12 : meses.slice(-12);
    const rbt12bruto = base12.reduce((s, m) => s + acc.porMes[m].vendas - acc.porMes[m].devolucoes, 0);
    const rbt12 = base12.length >= 12 ? rbt12bruto : rbt12bruto / Math.max(1, base12.length) * 12;
    // fornecedores
    let compN = 0, compS = 0, compD = 0;
    for (const [c, f] of Object.entries(acc.fornecedores)) {
      const cache = G.RTCnpj && G.RTCnpj.doCache(c);
      if (f.sn === null && cache && cache.ok) f.sn = cache.simples || cache.mei;
      f.nome = nomes[c] || (cache && cache.nome) || '';
      if (f.sn === true) compS += f.valor; else if (f.sn === false) compN += f.valor; else compD += f.valor;
    }
    let pjN = 0, pjS = 0, pjD = 0;
    for (const [c, x] of Object.entries(acc.clientes)) {
      const cache = G.RTCnpj && G.RTCnpj.doCache(c);
      x.nome = nomes[c] || (cache && cache.nome) || '';
      if (cache && cache.ok) { x.sn = cache.simples || cache.mei; if (x.sn) pjS += x.valor; else pjN += x.valor; } else { x.sn = null; pjD += x.valor; }
    }
    const res = {
      arquivos, cnpjEmpresa: emp, empRaiz, acc, meses, nMeses,
      totais: { vendas, devol, compras, devolCompras, servTomados, comprasLiq: opts.comprasMetodo === 'liquido' ? compras - devolCompras : compras + devol, exportacao: val('venda_exp'), servicos: val('servico') },
      competencia: comp, comprasMetodo: opts.comprasMetodo, raw, opts, rbt12Meses: base12.length,
      fornecedores: { normal: compN, simples: compS, desconhecido: compD },
      clientes: { pjNormal: pjN, pjSimples: pjS, pjDesconhecido: pjD },
      rbt12, faturamentoMensal: vendas / nMeses
    };
    res.composicao = montarComposicao(res, opts.manualNcm || {}, opts.atividades || []);
    res.sugestao = sugerir(res, opts);
    return res;
  }

  function montarComposicao(res, manual, atividades) {
    const ctx = { manual, compras: res.acc.cclassCompras, atividades: atividades || [] };
    const tot = Object.values(res.acc.vendasNcm).reduce((s, x) => s + x.valor, 0) || 1;
    const linhas = Object.entries(res.acc.vendasNcm).map(([ncm, x]) => {
      const semItens = ncm === '(nota sem itens)';
      const c = semItens ? { red: null, fonte: 'segmento', rotulo: 'Composição do segmento' } : NCM.classificar(ncm, ctx, x.desc);
      return { ncm, descricao: x.desc || '', receita: x.valor, pctReceita: x.valor / tot * 100, reducaoPct: c.red, fonte: c.fonte, rotulo: c.rotulo, semItens };
    }).sort((a, b) => b.receita - a.receita);
    // compras por NCM (para crédito pelo método NCM)
    const totC = Object.values(res.acc.comprasNcm).reduce((s, x) => s + x.valor, 0);
    let redC = 0, pesoC = 0;
    for (const [ncm, x] of Object.entries(res.acc.comprasNcm)) {
      if (ncm === '(nota sem itens)') continue;
      const c = NCM.classificar(ncm, ctx, x.desc); redC += c.red * x.valor; pesoC += x.valor;
    }
    return { linhas, totalVendasNcm: tot, reducaoComprasPct: pesoC > 0 ? redC / pesoC : null, coberturaCompras: totC ? pesoC / totC : 0 };
  }

  function sugerir(res, opts) {
    const t = res.totais, fat = res.faturamentoMensal, vendas = t.vendas || 1;
    const comprasLiq = Math.max(0, t.comprasLiq);
    const fornTot = res.fornecedores.normal + res.fornecedores.simples + res.fornecedores.desconhecido;
    const icmsDeb = res.acc.icms.debitoAliq, icmsCred = res.acc.icms.creditoCompras;
    return {
      faturamentoMensal: Math.round(fat * 100) / 100,
      rbt12: Math.round(res.rbt12 * 100) / 100,
      devolucoesPct: t.devol / vendas * 100,
      exportacaoPct: t.exportacao / vendas * 100,
      comprasPct: comprasLiq / vendas * 100,
      outrasDespesasPct: t.servTomados / vendas * 100,
      fornecedorNormalPct: fornTot ? (res.fornecedores.normal + res.fornecedores.desconhecido) / fornTot * 100 : 100,
      fornecedorDesconhecidoPct: fornTot ? res.fornecedores.desconhecido / fornTot * 100 : 0,
      vendasPjNormalPct: (res.clientes.pjNormal + res.clientes.pjDesconhecido) / vendas * 100,
      vendasPjSimplesPct: res.clientes.pjSimples / vendas * 100,
      icmsApuradoPct: Math.max(0, icmsDeb - icmsCred) / vendas * 100,
      antecipacaoIcmsPct: (res.acc.icms.antecipacao || 0) / vendas * 100,
      receitaIsMensal: (res.acc.icms.isBase || 0) / (res.nMeses || 1),
      aliquotaIsPct: res.acc.icms.isBase ? res.acc.icms.isValor / res.acc.icms.isBase * 100 : 0,
      reducaoComprasPct: res.composicao.reducaoComprasPct
    };
  }

  G.RTImport = { analisar, agregar, montarComposicao, sugerir, classItem, ROT, PADRAO, PADRAO_COLS, linhasPadrao, aliqInterestadual, tribIcms, calcAntecipacao, regraAntecipacao };
})(typeof globalThis !== 'undefined' ? globalThis : this);

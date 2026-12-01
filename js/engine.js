/* Motor de cálculo — comparativo de 4 regimes, 2027–2033.
 * Metodologia validada contra simulações de referência (tests/validate.js)
 * e acrescenta: valores contínuos, múltiplas atividades, crédito por NCM, etc.
 * Todas as entradas percentuais estão em % (0–100). */
(function (G) {
  'use strict';
  const P0 = (typeof require !== 'undefined' && typeof module !== 'undefined') ? require('./params.js') : G.RTParams;

  const REG = ['simplesUnificado', 'simplesHibrido', 'lucroPresumido', 'lucroReal'];
  const NOMES = { simplesUnificado: 'Simples Unificado', simplesHibrido: 'Simples Híbrido', lucroPresumido: 'Lucro Presumido', lucroReal: 'Lucro Real' };
  const num = (v, d = 0) => (v === null || v === undefined || v === '' || isNaN(+v)) ? d : +v;
  const pct = (v, d = 0) => num(v, d) / 100;
  const fmtR = v => 'R$ ' + (Math.round((v || 0) * 100) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtP = (v, dec = 1) => (Math.round((v || 0) * 100 * Math.pow(10, dec)) / Math.pow(10, dec)).toLocaleString('pt-BR', { maximumFractionDigits: dec }) + '%';

  function faixaSimples(tab, rbt12) {
    for (let i = 0; i < tab.faixas.length; i++) if (rbt12 <= tab.faixas[i][0]) return i;
    return -1; // acima do limite
  }
  function aliqEfetiva(tab, rbt12, forcar) {
    let i = faixaSimples(tab, rbt12);
    if (i < 0 && forcar) i = tab.faixas.length - 1;
    if (i < 0) return { faixa: -1, aliq: 0 };
    const [, nom, ded] = tab.faixas[i];
    if (rbt12 <= 0) return { faixa: i, aliq: nom };
    return { faixa: i, aliq: (rbt12 * nom - ded) / rbt12 };
  }
  // partilha com teto de ISS de 5% (excesso redistribuído proporcionalmente)
  function partilha(tab, faixa, aliq, P) {
    const s = Object.assign({}, tab.partilha[faixa]);
    if (tab.tributoLocal === 'iss' && s.iss > 0 && aliq * s.iss / 100 > P.tetoIssSimples) {
      const novo = P.tetoIssSimples / aliq * 100;
      const exc = s.iss - novo; s.iss = novo;
      const outros = Object.keys(s).filter(k => k !== 'iss');
      const soma = outros.reduce((a, k) => a + s[k], 0);
      outros.forEach(k => { s[k] += exc * s[k] / soma; });
    }
    return s;
  }

  /* Normaliza a entrada. Campos (todos opcionais exceto faturamentoMensal):
   * regimeAtual, uf, faturamentoMensal, rbt12, devolucoesPct, devolucoesNoDas, exportacaoPct,
   * atividades[{nome, anexo, pct, presKey, presIrpjPct, presCsllPct, margemPct, servico, restaurante, sujeitaFatorR, vedadaSimples}],
   * reducaoMediaPct (ou composicao[{pctReceita, reducaoPct}]), reducaoComprasPct (opcional, método NCM),
   * comprasPct, outrasDespesasPct, fornecedorNormalPct, vendasPjNormalPct, vendasPjSimplesPct,
   * folhaPct, cppPct, icmsEfetivoPct, icmsSobreReceita, segregarIcmsSt, issEfetivoPct, ipiPct,
   * receitaIs, aliquotaIsPct, impeditivoSimples, industriaZfm, aliquotas{ano:{cbs,ibs}} (frações),
   * honorarios{simplesUnificado,...}, cargaHojeInformada, pisCofinsEfetivoPct, premissas{...overrides} */
  function normalizar(inp) {
    const P = Object.assign({}, P0, inp.premissas || {});
    const R = num(inp.faturamentoMensal);
    const n = {
      P, R,
      regimeAtual: inp.regimeAtual || 'simplesUnificado',
      uf: inp.uf || 'SC',
      rbt12: num(inp.rbt12, 0) || R * 12,
      dev: pct(inp.devolucoesPct),
      devNoDas: !!inp.devolucoesNoDas,
      exp: pct(inp.exportacaoPct),
      c: pct(inp.comprasPct),
      od: pct(inp.outrasDespesasPct),
      fn: pct(inp.fornecedorNormalPct, 100),
      pjn: pct(inp.vendasPjNormalPct),
      pjs: pct(inp.vendasPjSimplesPct),
      folha: pct(inp.folhaPct),
      cpp: inp.cppPct === null || inp.cppPct === undefined || inp.cppPct === '' ? P.cppPadrao : pct(inp.cppPct),
      icms: pct(inp.icmsEfetivoPct),
      antecip: pct(inp.antecipacaoIcmsPct),
      icmsSobreReceita: !!inp.icmsSobreReceita,
      segregar: inp.segregarIcmsSt !== false,
      issInformado: !(inp.issEfetivoPct === null || inp.issEfetivoPct === undefined || inp.issEfetivoPct === ''),
      iss: (inp.issEfetivoPct === null || inp.issEfetivoPct === undefined || inp.issEfetivoPct === '') ? P.issPadrao : pct(inp.issEfetivoPct),
      ipi: pct(inp.ipiPct),
      receitaIs: num(inp.receitaIs), aliqIs: pct(inp.aliquotaIsPct),
      impeditivo: !!inp.impeditivoSimples,
      zfm: !!inp.industriaZfm,
      honor: inp.honorarios || {},
      cargaHojeInformada: num(inp.cargaHojeInformada, 0) || null,
      pisCofinsEfetivo: inp.pisCofinsEfetivoPct === null || inp.pisCofinsEfetivoPct === undefined || inp.pisCofinsEfetivoPct === '' ? null : pct(inp.pisCofinsEfetivoPct),
      aliq: {}
    };
    for (const a of P.anos) {
      const src = (inp.aliquotas && inp.aliquotas[a]) || P.aliquotasPadrao[a];
      n.aliq[a] = { cbs: num(src.cbs), ibs: num(src.ibs) };
    }
    // atividades
    let ats = (inp.atividades && inp.atividades.length) ? inp.atividades : [{ nome: 'Atividade principal', anexo: inp.anexo || 'I', pct: 100, presKey: inp.presKey || 'comercio', margemPct: inp.margemPct }];
    const somaPct = ats.reduce((s, a) => s + num(a.pct, 0), 0) || 100;
    n.atividades = ats.map(a => {
      const pres = P.presuncoes[a.presKey] || P.presuncoes.comercio;
      const anexo = a.anexo || 'I';
      return {
        nome: a.nome || 'Atividade', anexo,
        w: num(a.pct, 100) / somaPct,
        presKey: a.presKey || 'comercio',
        presIrpj: a.presIrpjPct !== undefined && a.presIrpjPct !== null && a.presIrpjPct !== '' ? pct(a.presIrpjPct) : pres.irpj,
        presCsll: a.presCsllPct !== undefined && a.presCsllPct !== null && a.presCsllPct !== '' ? pct(a.presCsllPct) : pres.csll,
        presNome: pres.nome, presReduzida: pres.reduzida,
        presCustom: a.presIrpjPct !== undefined && a.presIrpjPct !== null && a.presIrpjPct !== '',
        margem: pct(a.margemPct, num(inp.margemPct, 10)),
        servico: a.servico !== undefined ? !!a.servico : ['III', 'IV', 'V'].includes(anexo),
        restaurante: !!a.restaurante,
        sujeitaFatorR: !!a.sujeitaFatorR,
        vedada: !!a.vedadaSimples
      };
    });
    // redução média do mix (vendas)
    if (inp.reducaoMediaPct !== undefined && inp.reducaoMediaPct !== null && inp.reducaoMediaPct !== '') n.r = pct(inp.reducaoMediaPct);
    else if (inp.composicao && inp.composicao.length) {
      const t = inp.composicao.reduce((s, x) => s + num(x.pctReceita), 0);
      n.r = t > 0 ? inp.composicao.reduce((s, x) => s + num(x.pctReceita) * pct(x.reducaoPct), 0) / t : 0;
    } else n.r = 0;
    n.rCompras = (inp.reducaoComprasPct === undefined || inp.reducaoComprasPct === null || inp.reducaoComprasPct === '') ? null : pct(inp.reducaoComprasPct);
    n.metodoCredito = inp.metodoCredito || 'padrao';
    n.Rn = R * (1 - n.dev);
    n.wServ = n.atividades.reduce((s, a) => s + (a.servico ? a.w : 0), 0);
    n.wMerc = 1 - n.wServ;
    n.wInd = n.atividades.reduce((s, a) => s + (a.anexo === 'II' ? a.w : 0), 0);
    n.temRestaurante = n.atividades.some(a => a.restaurante) || n.icmsSobreReceita;
    return n;
  }

  // -------- Simples Nacional: DAS de um ano --------
  function calcDas(n, ano) {
    const P = n.P, linhas = [], out = { das: 0, cbs: 0, ibs: 0, icmsDas: 0, issDas: 0, foraIcms: 0, foraIss: 0, cppFora: 0, faixa6: false, detalheAtiv: [] };
    const t = P.fatorTransicao[ano];
    const Rdas = n.devNoDas ? n.R : n.Rn;
    const folha12 = n.folha * n.R * 12;
    const fatorR = n.rbt12 > 0 ? folha12 / n.rbt12 : 0;
    let tot = { irpj: 0, csll: 0, cpp: 0, ipi: 0, icms: 0, iss: 0, cbs: 0, ibs: 0, localCheio: 0 };
    for (const a of n.atividades) {
      let anexo = a.anexo;
      if (anexo === 'V' && fatorR >= P.fatorRMinimo) anexo = 'III';
      else if (anexo === 'III' && a.sujeitaFatorR && fatorR < P.fatorRMinimo) anexo = 'V';
      if (anexo === 'II' && !n.zfm && ano >= 2027) anexo = 'I';
      const tab = P.simples[anexo];
      const { faixa, aliq } = aliqEfetiva(tab, n.rbt12, n.forcarSimples);
      if (faixa < 0) continue;
      const Ra = Rdas * a.w;
      const full = Ra * aliq;
      const sh = tab.partilha[faixa];
      const localKey = tab.tributoLocal;
      const f6 = faixa === 5;
      const piscofSh = sh.pis + sh.cofins;
      // percentuais do ano (LC 214: PIS/COFINS → CBS; ICMS/ISS → IBS de 2029 a 2033)
      const ys = { irpj: sh.irpj, csll: sh.csll, cpp: sh.cpp || 0, ipi: (sh.ipi || 0) * (ano >= 2033 ? 0 : 1) };
      if (ano <= 2028) {
        ys.ibs = f6 ? 0 : tab.ibs2027[faixa];
        ys.cbs = f6 ? piscofSh : (tab.cbs2027 ? tab.cbs2027[faixa] : piscofSh - tab.ibs2027[faixa]);
        ys.local = sh[localKey] || 0;
      } else {
        ys.cbs = piscofSh; ys.ibs = f6 ? 0 : (sh[localKey] || 0) * (1 - t); ys.local = (sh[localKey] || 0) * t;
      }
      // teto de 5% do ISS no DAS (o excesso vai para os demais tributos, proporcionalmente)
      if (localKey === 'iss' && ys.local > 0 && aliq * ys.local / 100 > P.tetoIssSimples) {
        const novo = P.tetoIssSimples / aliq * 100, exc = ys.local - novo; ys.local = novo;
        const ks = Object.keys(ys).filter(k => k !== 'local' && ys[k] > 0), soma = ks.reduce((s2, k) => s2 + ys[k], 0);
        ks.forEach(k => { ys[k] += exc * ys[k] / soma; });
      }
      const s = { irpj: ys.irpj, csll: ys.csll, cpp: ys.cpp, ipi: ys.ipi, cbs: ys.cbs, ibs: ys.ibs, [localKey]: ys.local };
      const x = {};
      x.irpj = full * ys.irpj / 100; x.csll = full * ys.csll / 100; x.cpp = full * ys.cpp / 100; x.ipi = full * ys.ipi / 100;
      // parcela local cheia (sem transição) para a segregação de ICMS-ST / ISS informado
      const localCheio = full * (sh[localKey] || 0) / 100;
      let local = full * ys.local / 100, capMotivo = null;
      if (localKey === 'icms' && n.segregar && localCheio > n.icms * Ra) { local = n.icms * Ra * (ano <= 2028 ? 1 : t); capMotivo = 'icms'; }
      if (localKey === 'iss' && n.issInformado && local > n.iss * Ra * (ano <= 2028 ? 1 : t)) { local = n.iss * Ra * (ano <= 2028 ? 1 : t); capMotivo = 'iss'; }
      x.local = local;
      x.ibs = full * ys.ibs / 100;
      x.cbs = full * ys.cbs / 100 - (f6 && ano <= 2028 ? Ra * (n.aliq[ano] ? n.aliq[ano].ibs : 0) : 0);
      if (f6 && ano <= 2028) {
        // 6ª faixa em 2027–28: o IBS é recolhido por fora; o DAS (sem ele) é repartido com a CBS na mesma
        // proporção das demais faixas (PIS/COFINS − parcela do IBS) e o restante entre os demais tributos
        const D = full - Ra * (n.aliq[ano] ? n.aliq[ano].ibs : 0);
        const cbsSh = tab.cbs2027 ? tab.cbs2027[faixa] : piscofSh - tab.ibs2027[faixa];
        const outros = x.irpj + x.csll + x.cpp + x.ipi;
        x.cbs = D * cbsSh / 100;
        const alvo = D - x.cbs - x.local;
        if (outros > 0 && alvo > 0) { const k = alvo / outros; x.irpj *= k; x.csll *= k; x.cpp *= k; x.ipi *= k; }
      }
      x.cbs *= (1 - n.exp); x.ibs *= (1 - n.exp);
      if (capMotivo === null) x.local *= (1 - n.exp);
      x.das = x.irpj + x.csll + x.cpp + x.ipi + x.local + x.cbs + x.ibs;
      tot.irpj += x.irpj; tot.csll += x.csll; tot.cpp += x.cpp; tot.ipi += x.ipi; tot.cbs += x.cbs; tot.ibs += x.ibs;
      tot[localKey] += x.local; tot.localCheio += localCheio;
      if (f6) out.faixa6 = true;
      if (tab.cppFora) out.cppFora += n.folha * n.R * a.w * P.cppAnexoIVFora;
      out.detalheAtiv.push({ nome: a.nome, anexoOriginal: a.anexo, anexo, faixa: faixa + 1, aliq, full, das: x.das, partilha: s, capMotivo, reducaoCap: (capMotivo && localCheio > 0) ? 1 - (n[capMotivo] * Ra) / localCheio : 0, fatorR });
    }
    out.das = tot.irpj + tot.csll + tot.cpp + tot.ipi + tot.icms + tot.iss + tot.cbs + tot.ibs;
    Object.assign(out, { irpj: tot.irpj, csll: tot.csll, cpp: tot.cpp, ipi: tot.ipi, icmsDas: tot.icms, issDas: tot.iss, cbs: tot.cbs, ibs: tot.ibs, fatorR });
    return out;
  }

  // fração da redução do mix de vendas que chega às compras: revenda 0,8 (compra o que vende);
  // indústria 0,6 (insumos e matérias-primas raramente estão nos mesmos anexos do produto final)
  function fatorMixK(n) {
    const wInd = n.atividades.filter(a => a.presKey === 'industria').reduce((s, a) => s + a.w, 0);
    return n.P.fatorCreditoMix - (n.P.fatorCreditoMix - n.P.fatorCreditoMixIndustria) * wInd;
  }
  // -------- IBS/CBS por fora (débito − crédito) --------
  function apuraIbsCbs(n, ano, opts) {
    const P = n.P, al = n.aliq[ano], aliq = al.cbs + al.ibs, t = P.fatorTransicao[ano];
    const exclLocal = opts.exclusaoLocal; // ICMS/ISS que sai da base
    const baseVendas = Math.max(0, n.Rn * (1 - n.exp) - exclLocal);
    const isValor = n.receitaIs * n.aliqIs;
    const debito = baseVendas * aliq * (1 - n.r) + isValor * aliq;
    const cEff = Math.min(n.c, P.tetoComprasMaisDespesas);
    const odEff = Math.min(n.od, Math.max(0, P.tetoComprasMaisDespesas - cEff));
    let fatorMix;
    if (n.metodoCredito === 'ncm' && n.rCompras !== null) fatorMix = 1 - n.rCompras;
    else fatorMix = 1 - fatorMixK(n) * n.r;
    const credReg = n.R * (cEff * n.fn * aliq * fatorMix + odEff * n.fn * aliq);
    const credSimp = n.R * (cEff + odEff) * (1 - n.fn) * P.dasFornecedorSimples * aliq;
    const cred = credReg + credSimp;
    const rec = Math.max(0, debito - cred);
    const exced = Math.max(0, cred - debito);
    return { aliq, al, baseVendas, debito, credReg, credSimp, cred, rec, exced, cbsRec: aliq ? rec * al.cbs / aliq : 0, ibsRec: aliq ? rec * al.ibs / aliq : 0, fatorMix, cEff, odEff, isValor, t };
  }

  function linhasIbs(n, ano, ap, regime) {
    const L = [];
    const ref = fmtP(ap.aliq);
    L.push({ codigo: 'ibsDebito', descricao: '· IBS/CBS — débito do mês', valor: ap.debito, memoria: true, explicacao: `IBS/CBS cheio sobre as vendas: base de ${fmtR(ap.baseVendas)} (receita líquida${n.exp ? ' sem exportações' : ''}, sem o ICMS/ISS que ainda existe em ${ano}) × alíquota de referência ${ref}{{oficial}} × (1 − redução média do mix ${fmtP(n.r, 3)}){{dado}}${ap.isValor ? ` + Imposto Seletivo de ${fmtR(ap.isValor)} na base` : ''}.` });
    const metodo = n.metodoCredito === 'ncm' && n.rCompras !== null ? `redução média apurada nas compras por NCM (${fmtP(n.rCompras)}) → aproveitamento ${fmtP(ap.fatorMix)}` : (n.r > 0 ? `aproveitamos ${fmtP(ap.fatorMix)} do crédito cheio (1 − ${String(fatorMixK(n)).replace(".", ",")} × redução do mix), média para o perfil de compras do segmento{{media}}` : 'compras com alíquota reduzida geram crédito proporcionalmente menor{{media}}');
    L.push({ codigo: 'ibsCredRegular', descricao: '· (−) crédito de fornecedores (regime regular)', valor: -ap.credReg, memoria: true, explicacao: `Compras de ${fmtP(ap.cEff)} da receita{{dado}}, ${fmtP(n.fn)} de fornecedores fora do Simples{{dado}}, à alíquota de ${ref}{{oficial}}; ${metodo}.${ap.odEff > 0 ? ` Somam-se ${fmtP(ap.odEff)} da receita em outras despesas creditáveis (aluguel, energia, software, serviços), com crédito integral.` : ''}` });
    if (ap.credSimp > 0) L.push({ codigo: 'ibsCredSimples', descricao: '· (−) crédito de fornecedor do Simples (parcela embutida · estimativa)', valor: -ap.credSimp, memoria: true, explicacao: `Fornecedor do Simples transfere só a parcela de CBS/IBS embutida no DAS: estimada com DAS representativo de ${fmtP(n.P.dasFornecedorSimples)}{{media}} × alíquota de ${ref}{{oficial}}.` });
    if (regime === 'simplesHibrido') {
      L.push({ codigo: 'cbsRecolher', descricao: '(=) CBS a recolher (débito − crédito)', valor: ap.cbsRec, explicacao: 'Saldo depois de abater os créditos; créditos abatem até o limite do débito do mês{{metodo}}.' });
      L.push({ codigo: 'ibsRecolher', descricao: '(=) IBS a recolher (débito − crédito)', valor: ap.ibsRec, explicacao: 'Saldo depois de abater os créditos; créditos abatem até o limite do débito do mês{{metodo}}.' });
    } else {
      L.push({ codigo: 'ibsCbsRecolher', descricao: '(=) IBS/CBS a recolher', valor: ap.rec, explicacao: 'Saldo depois de abater os créditos; créditos abatem até o limite do débito do mês{{metodo}}.' });
    }
    if (ap.exced > 0) L.push({ codigo: 'ibsCredExcedente', descricao: '· crédito excedente do mês — não abatido (potencial ressarcimento · LC 214)', valor: ap.exced, memoria: true, informativo: true, explicacao: 'Os créditos superaram o débito. A LC 214 prevê ressarcimento do saldo, mas por prudência não descontamos da carga projetada{{metodo}}.' });
    return L;
  }

  function irpjCsllPresumido(n) {
    const P = n.P, receitaAno = n.Rn * 12;
    let baseIrpj = 0, baseCsll = 0; const parcelas = [];
    for (const a of n.atividades) {
      let pi = a.presIrpj;
      if (!a.presCustom && a.presReduzida && receitaAno <= a.presReduzida.limite) pi = a.presReduzida.irpj;
      const ra = receitaAno * a.w;
      baseIrpj += ra * pi; baseCsll += ra * a.presCsll;
      parcelas.push({ nome: a.nome, receitaAno: ra, presIrpj: pi, presCsll: a.presCsll, presNome: a.presNome });
    }
    const irpj15 = baseIrpj * P.irpj.aliquota;
    const adicional = Math.max(0, baseIrpj - P.irpj.limiteAdicionalAno) * P.irpj.adicional;
    const csll = baseCsll * P.csll;
    return { receitaAno, baseIrpj, irpj15, adicional, irpj: irpj15 + adicional, baseCsll, csll, parcelas, presuncaoIrpj: receitaAno ? baseIrpj / receitaAno : 0, presuncaoCsll: receitaAno ? baseCsll / receitaAno : 0 };
  }
  function irpjCsllReal(n) {
    const P = n.P, receitaAno = n.Rn * 12;
    const margem = n.atividades.reduce((s, a) => s + a.w * a.margem, 0);
    const lair = receitaAno * margem;
    const adicoes = lair > 0 ? lair * P.adicoesLucroReal : 0;
    const base = Math.max(0, lair + adicoes);
    const irpj15 = base * P.irpj.aliquota;
    const adicional = Math.max(0, base - P.irpj.limiteAdicionalAno) * P.irpj.adicional;
    const csll = base * P.csll;
    return { margemPct: margem, receitaAno, lair, adicoes, base, irpj15, adicional, irpj: irpj15 + adicional, csll, prejuizo: lair < 0 };
  }

  function tributosLocaisNormal(n, ano) {
    const t = n.P.fatorTransicao[ano];
    const Rm = n.Rn * n.wMerc, Rs = n.Rn * n.wServ;
    const icms = (n.icmsSobreReceita || n.temRestaurante) ? n.icms * Rm * t : n.icms * Rm * Math.max(0, 1 - n.c) * t;
    const iss = n.iss * Rs * t;
    const ipi = n.ipi * n.Rn * n.wInd * t;
    const excl = n.icms * Rm * t + n.iss * Rs * t;
    return { icms, iss, ipi, excl, t };
  }

  function calcAno(n, ano) {
    const P = n.P, res = {};
    const t = P.fatorTransicao[ano];
    const anoTxt = `Em ${ano} aplicamos ${fmtP(t, 0)} desse valor: ICMS/ISS são reduzidos até desaparecer em 2033{{lei}}.`;
    const isValor = n.receitaIs * n.aliqIs;
    const elegSimples = (n.rbt12 <= P.limiteSimples || n.forcarSimples) && !n.impeditivo && !n.atividades.some(a => a.vedada);
    const elegLP = n.Rn * 12 <= 78000000;
    const loc = tributosLocaisNormal(n, ano);

    // ---- Simples Unificado
    if (elegSimples) {
      const d = calcDas(n, ano), L = [];
      const at0 = d.detalheAtiv[0] || {};
      L.push({ codigo: 'das', descricao: 'DAS — Simples Nacional (guia única)', valor: d.das, explicacao: `Guia única do Simples: ${d.detalheAtiv.map(x => `${x.nome}: Anexo ${x.anexo}${x.anexo !== x.anexoOriginal ? ` (de ${x.anexoOriginal})` : ''}, ${x.faixa}ª faixa, alíquota efetiva ${fmtP(x.aliq, 2)}`).join('; ')} sobre a receita de ${fmtR(n.devNoDas ? n.R : n.Rn)}{{oficial}}.` });
      L.push({ codigo: 'irpjDas', descricao: 'IRPJ (DAS)', valor: d.irpj, memoria: true, explicacao: 'Parcela de IRPJ — repartição oficial da faixa{{oficial}}.' });
      L.push({ codigo: 'csllDas', descricao: 'CSLL (DAS)', valor: d.csll, memoria: true, explicacao: 'Parcela de CSLL — repartição oficial da faixa{{oficial}}.' });
      if (d.cpp) L.push({ codigo: 'cppDas', descricao: 'CPP (DAS)', valor: d.cpp, memoria: true, explicacao: 'Parcela de CPP (contribuição previdenciária) dentro do DAS{{oficial}}.' });
      if (d.ipi) L.push({ codigo: 'ipiDas', descricao: 'IPI (DAS)', valor: d.ipi, memoria: true, explicacao: 'Parcela de IPI (indústria incentivada ZFM){{lei}}.' });
      if (d.detalheAtiv.some(x => P.simples[x.anexo].tributoLocal === 'icms')) {
        const cap = d.detalheAtiv.find(x => x.capMotivo === 'icms');
        L.push({ codigo: 'icmsDas', descricao: 'ICMS (DAS)', valor: d.icmsDas, memoria: true, explicacao: `Parcela de ICMS do DAS${cap ? `: limitada à carga efetiva de ${fmtP(n.icms)} (segregação de ICMS-ST/benefício), reduzindo a parcela da tabela em ${fmtP(cap.reducaoCap)}{{premissa}}` : ' pela repartição oficial{{oficial}}'}. ${anoTxt}` });
      }
      if (d.detalheAtiv.some(x => P.simples[x.anexo].tributoLocal === 'iss')) L.push({ codigo: 'issDas', descricao: 'ISS (DAS)', valor: d.issDas, memoria: true, explicacao: `Parcela de ISS do DAS (teto efetivo de 5%){{oficial}}. ${anoTxt}` });
      L.push({ codigo: 'cbsDas', descricao: 'CBS (DAS)', valor: d.cbs, memoria: true, explicacao: `Fatia de CBS dentro da guia: ${fmtP(d.das ? d.cbs / d.das : 0)} do DAS em ${ano} (partilha da LC 214/2025){{lei}}.` });
      if (!d.faixa6) L.push({ codigo: 'ibsDas', descricao: 'IBS (DAS)', valor: d.ibs, memoria: true, explicacao: `Fatia de IBS embutida na guia: ${fmtP(d.das ? d.ibs / d.das : 0)} do DAS em ${ano}{{lei}}.` });
      let total = d.das;
      let foraIbs = 0;
      if (d.faixa6) {
        const ap = apuraIbsCbs(n, ano, { exclusaoLocal: loc.excl });
        const al = n.aliq[ano];
        foraIbs = Math.max(0, ap.debito * al.ibs / ap.aliq - ap.cred * al.ibs / ap.aliq);
        if (n.wMerc > 0) { L.push({ codigo: 'icmsForaRn18', descricao: 'ICMS por fora do DAS (6ª faixa / sublimite)', valor: loc.icms, explicacao: `Acima do sublimite o ICMS sai da guia e é recolhido por fora{{lei}}. ${anoTxt}` }); total += loc.icms; }
        if (n.wServ > 0) { L.push({ codigo: 'issForaRn18', descricao: 'ISS por fora do DAS (6ª faixa / sublimite)', valor: loc.iss, explicacao: `Acima do sublimite o ISS sai da guia{{lei}}. ${anoTxt}` }); total += loc.iss; }
        L.push({ codigo: 'ibsForaRn18', descricao: 'IBS por fora do DAS (6ª faixa)', valor: foraIbs, explicacao: 'Na 6ª faixa do RBT12 o IBS é recolhido FORA do DAS (débito − crédito){{lei}}.' });
        total += foraIbs;
      }
      if (d.cppFora) { L.push({ codigo: 'cppForaDas', descricao: 'CPP por fora do DAS (Anexo IV)', valor: d.cppFora, explicacao: `No Anexo IV a CPP não está no DAS{{lei}}: folha de ${fmtP(n.folha)} da receita × 20% (optante do Simples é dispensado de terceiros){{lei}}.` }); total += d.cppFora; }
      if (isValor) { L.push({ codigo: 'impostoSeletivo', descricao: 'Imposto Seletivo', valor: isValor, explicacao: `Receita sujeita de ${fmtR(n.receitaIs)} × ${fmtP(n.aliqIs)}{{premissa}}.` }); total += isValor; }
      const antecip = n.antecip > 0 && n.wMerc > 0 ? n.antecip * n.R * P.fatorTransicao[ano] : 0;
      const antecipTxt = `Antecipação de ICMS nas compras de outras UFs sem ST: ${fmtP(n.antecip)} da receita (diferença entre a alíquota interna e a interestadual){{premissa}}. No Simples não gera crédito — é custo (LC 123, art. 13, § 1º, XIII, "g", e art. 23). Some com o ICMS até 2033. ${anoTxt}`;
      if (antecip) { L.push({ codigo: 'icmsAntecipacao', descricao: 'Antecipação de ICMS (compras interestaduais)', valor: antecip, explicacao: antecipTxt }); total += antecip; }
      res.simplesUnificado = { total, elegivel: true, linhas: L, embutido: d.cbs + d.ibs, das: d, ibsFora: foraIbs };

      // ---- Simples Híbrido
      const L2 = [];
      const dasRed = d.das - d.cbs - d.ibs;
      L2.push({ codigo: 'dasReduzido', descricao: 'DAS reduzido — sem as parcelas de CBS/IBS', valor: dasRed, explicacao: `DAS cheio (${fmtR(d.das)}) menos as fatias de CBS/IBS (${fmtP(d.das ? (d.cbs + d.ibs) / d.das : 0)}), que no Híbrido são recolhidas por fora{{lei}}.` });
      const exclH = d.icmsDas + d.issDas + (d.faixa6 ? loc.icms + loc.iss : 0);
      const ap = apuraIbsCbs(n, ano, { exclusaoLocal: exclH });
      L2.push(...linhasIbs(n, ano, ap, 'simplesHibrido'));
      let total2 = dasRed + ap.rec;
      if (d.faixa6) {
        if (n.wMerc > 0) { L2.push({ codigo: 'icmsForaRn18', descricao: 'ICMS por fora do DAS (6ª faixa / sublimite)', valor: loc.icms, explicacao: anoTxt }); total2 += loc.icms; }
        if (n.wServ > 0) { L2.push({ codigo: 'issForaRn18', descricao: 'ISS por fora do DAS (6ª faixa / sublimite)', valor: loc.iss, explicacao: anoTxt }); total2 += loc.iss; }
      }
      if (d.cppFora) { L2.push({ codigo: 'cppForaDas', descricao: 'CPP por fora do DAS (Anexo IV)', valor: d.cppFora, explicacao: 'Folha × 20%{{lei}}.' }); total2 += d.cppFora; }
      if (isValor) { L2.push({ codigo: 'impostoSeletivo', descricao: 'Imposto Seletivo', valor: isValor, explicacao: '{{premissa}}' }); total2 += isValor; }
      if (antecip) { L2.push({ codigo: 'icmsAntecipacao', descricao: 'Antecipação de ICMS (compras interestaduais)', valor: antecip, explicacao: antecipTxt }); total2 += antecip; }
      res.simplesHibrido = { total: total2, elegivel: true, linhas: L2, ap, das: d };
    } else {
      const motivo = n.impeditivo ? 'fator impeditivo informado' : (n.atividades.some(a => a.vedada) ? 'atividade vedada ao Simples' : 'RBT12 acima de R$ 4,8 milhões');
      res.simplesUnificado = { total: 0, elegivel: false, linhas: [], motivo };
      res.simplesHibrido = { total: 0, elegivel: false, linhas: [], motivo };
    }

    // ---- Lucro Presumido / Real (comum)
    const comum = (regime) => {
      const L = [];
      const ap = apuraIbsCbs(n, ano, { exclusaoLocal: loc.excl });
      L.push(...linhasIbs(n, ano, ap, regime));
      let tot = ap.rec;
      if (n.wMerc > 0) {
        const txt = n.temRestaurante ? `Carga de ICMS de ${fmtP(n.icms)} sobre a receita (regime de alimentação/RDA){{premissa}}.` : `Carga efetiva de ICMS de ${fmtP(n.icms)}{{media}} aplicada sobre a receita líquida das compras (${fmtP(1 - n.c)} da receita) — já considera ST e benefícios{{premissa}}.`;
        L.push({ codigo: 'icms', descricao: 'ICMS', valor: loc.icms, explicacao: `${txt} ${anoTxt}` }); tot += loc.icms;
      }
      if (n.wServ > 0) { L.push({ codigo: 'iss', descricao: 'ISS', valor: loc.iss, explicacao: `ISS de ${fmtP(n.iss)}${n.issInformado ? ' informado{{premissa}}' : ' — teto da LC 116/2003, adotado porque a alíquota do município não foi informada{{premissa}}'}. ${anoTxt}` }); tot += loc.iss; }
      if (n.ipi > 0 && n.wInd > 0) { L.push({ codigo: 'ipi', descricao: 'IPI', valor: loc.ipi, explicacao: `IPI de ${fmtP(n.ipi)} sobre a produção{{premissa}}, ${fmtP(t, 0)} em ${ano}{{lei}}.` }); tot += loc.ipi; }
      if (isValor) { L.push({ codigo: 'impostoSeletivo', descricao: 'Imposto Seletivo', valor: isValor, explicacao: `Receita sujeita de ${fmtR(n.receitaIs)} × ${fmtP(n.aliqIs)}{{premissa}}.` }); tot += isValor; }
      const cpp = n.folha * n.R * n.cpp;
      L.push({ codigo: 'cpp', descricao: `CPP sobre a folha (${fmtP(n.cpp)})`, valor: cpp, explicacao: `Folha de ${fmtP(n.folha)} da receita{{premissa}} × ${fmtP(n.cpp)} (20% INSS patronal{{lei}} + RAT/terceiros{{media}}).` });
      tot += cpp;
      return { L, tot, ap };
    };
    if (elegLP) {
      const pr = irpjCsllPresumido(n), c = comum('lucroPresumido');
      const L = [
        { codigo: 'irpjPres', descricao: 'IRPJ (presunção)', valor: pr.irpj / 12, explicacao: `Lucro presumido de ${fmtP(pr.presuncaoIrpj, 2)} da receita de ${fmtR(pr.receitaAno)}/ano{{lei}} (${pr.parcelas.map(p => p.presNome + ' ' + fmtP(p.presIrpj, 1)).join('; ')}). 15% + adicional de 10% sobre o que passa de R$ 240 mil/ano{{lei}}.` },
        { codigo: 'csllPres', descricao: 'CSLL (presunção)', valor: pr.csll / 12, explicacao: `Base de ${fmtP(pr.presuncaoCsll, 2)} da receita{{lei}} × 9%{{lei}}.` }
      ].concat(c.L);
      res.lucroPresumido = { total: pr.irpj / 12 + pr.csll / 12 + c.tot, elegivel: true, linhas: L, apuracao: pr, ap: c.ap };
    } else res.lucroPresumido = { total: 0, elegivel: false, linhas: [], motivo: 'receita acima de R$ 78 milhões/ano' };
    const rl = irpjCsllReal(n), c2 = comum('lucroReal');
    const L3 = [
      { codigo: 'irpjReal', descricao: 'IRPJ (lucro real)', valor: rl.irpj / 12, explicacao: rl.prejuizo ? 'Margem negativa: prejuízo zera o IRPJ no Lucro Real{{lei}}.' : `Margem de ${fmtP(rl.margemPct)}{{premissa}} + ${fmtP(n.P.adicoesLucroReal, 0)} de adições líquidas{{media}} = base de ${fmtR(rl.base)}/ano; 15% + adicional de 10% acima de R$ 240 mil/ano{{lei}}.` },
      { codigo: 'csllReal', descricao: 'CSLL (lucro real)', valor: rl.csll / 12, explicacao: rl.prejuizo ? 'Prejuízo zera a CSLL{{lei}}.' : `9% sobre o lucro estimado de ${fmtR(rl.base)}/ano{{lei}}.` }
    ].concat(c2.L);
    res.lucroReal = { total: rl.irpj / 12 + rl.csll / 12 + c2.tot, elegivel: true, linhas: L3, apuracao: rl, ap: c2.ap };
    return res;
  }

  // carga de hoje (2026)
  function cargaHoje(n) {
    if (n.cargaHojeInformada) return { carga: n.cargaHojeInformada, informada: true, regime: n.regimeAtual };
    const P = n.P;
    if (n.regimeAtual === 'simplesUnificado') {
      // Hoje (2026) ≈ a guia de 2027 (PIS/COFINS e ICMS viram CBS/IBS por dentro do DAS)
      let y = calcAno(n, 2027).simplesUnificado;
      if (!y.elegivel) y = calcAno(Object.assign({}, n, { impeditivo: false, forcarSimples: true }), 2027).simplesUnificado;
      return { carga: y.total, regime: 'simplesUnificado', detalhe: { das: y.das ? y.das.das : 0 } };
    }
    const loc = tributosLocaisNormal(n, 2027);
    const cpp = n.folha * n.R * n.cpp;
    let irpjcsll, pisCofins, base, aliq;
    if (n.regimeAtual === 'lucroPresumido') {
      const pr = irpjCsllPresumido(n); irpjcsll = (pr.irpj + pr.csll) / 12;
      aliq = n.pisCofinsEfetivo !== null ? n.pisCofinsEfetivo : P.pisCofinsCumulativo; base = n.Rn * (1 - n.exp);
    } else {
      const rl = irpjCsllReal(n); irpjcsll = (rl.irpj + rl.csll) / 12;
      aliq = n.pisCofinsEfetivo !== null ? n.pisCofinsEfetivo : P.pisCofinsNaoCumulativo; base = Math.max(0, n.Rn * (1 - n.exp) - n.R * n.c);
    }
    pisCofins = base * aliq;
    return { carga: irpjcsll + pisCofins + loc.icms + loc.iss + loc.ipi + cpp, regime: n.regimeAtual, pisCofinsAliquota: aliq, pisCofinsBase: base, pisCofinsValor: pisCofins };
  }

  function media(arr) { return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0; }

  function simularBase(n) {
    const anos = {};
    for (const a of n.P.anos) anos[a] = calcAno(n, a);
    return anos;
  }

  function resumoRegimes(n, anos) {
    const m = {};
    for (const r of REG) {
      const el = anos[2027][r].elegivel;
      const plenos = [2030, 2031, 2032, 2033].map(a => anos[a][r].total);
      const hon = num(n.honor[r]);
      m[r] = { elegivel: el, media3033: media(plenos), mediaTodos: media(n.P.anos.map(a => anos[a][r].total)), honorario: hon, custo3033: media(plenos) + hon };
    }
    return m;
  }

  function simular(inp) {
    const n = normalizar(inp);
    const anos = simularBase(n);
    const P = n.P;
    const res = { entrada: inp, norm: { r: n.r, R: n.R, Rn: n.Rn, rbt12: n.rbt12, c: n.c, fn: n.fn, folha: n.folha, icms: n.icms, iss: n.iss, cpp: n.cpp, pjn: n.pjn, pjs: n.pjs, aliq: n.aliq, atividades: n.atividades }, anos, avisos: [] };

    // melhores por ano
    res.melhoresPorAno = P.anos.map(ano => {
      const y = anos[ano];
      const eleg = REG.filter(r => y[r].elegivel);
      const menor = eleg.reduce((b, r) => (b === null || y[r].total < y[b].total) ? r : b, null);
      const out = { ano, menorCarga: menor, maisEconomico: menor, foraVant: false, empateTecnico: false, candidatoFora: null, creditoMensalCliente: null, aumentoCargaMensal: null };
      if (menor === 'simplesUnificado' && n.pjn > 0) {
        const fora = ['simplesHibrido', 'lucroPresumido', 'lucroReal'].filter(r => y[r].elegivel);
        const cand = fora.reduce((b, r) => (b === null || y[r].total < y[b].total) ? r : b, null);
        if (cand) {
          const deb = y[cand].ap ? y[cand].ap.debito : 0;
          const credito = n.pjn * Math.max(0, deb - y.simplesUnificado.embutido);
          const aumento = y[cand].total - y.simplesUnificado.total;
          out.candidatoFora = cand; out.creditoMensalCliente = credito; out.aumentoCargaMensal = aumento;
          if (Math.abs(credito - aumento) <= Math.max(1, 0.005 * Math.abs(aumento))) out.empateTecnico = true;
          else if (credito > aumento) { out.foraVant = true; out.maisEconomico = cand; }
        }
      }
      return out;
    });

    // carga hoje e recomendação
    res.cargaHoje = cargaHoje(n);
    const rs = resumoRegimes(n, anos);
    res.resumo = rs;
    const atual = n.regimeAtual;
    const elegiveis = REG.filter(r => rs[r].elegivel);
    const melhor = elegiveis.reduce((b, r) => (b === null || rs[r].custo3033 < rs[b].custo3033) ? r : b, null);
    let base = rs[atual];
    let anosAtual = anos;
    if (!base.elegivel && atual === 'simplesUnificado') {
      // regime atual fora do limite: referência = o Simples extrapolado (como hoje é recolhido)
      anosAtual = simularBase(Object.assign({}, n, { forcarSimples: true }));
      const pl = [2030, 2031, 2032, 2033].map(a => anosAtual[a].simplesUnificado.total);
      base = { media3033: media(pl), custo3033: media(pl) + num(n.honor.simplesUnificado), elegivel: false };
      res.avisos.push({ codigo: 'SIMPLES_ACIMA_LIMITE', texto: 'RBT12 acima de R$ 4,8 milhões: o Simples sai da comparação; a referência do regime atual é a guia extrapolada pela 6ª faixa.' });
    }
    const econTotal = base.custo3033 > 0 ? 1 - rs[melhor].custo3033 / base.custo3033 : 0;
    const econTrib = base.media3033 > 0 ? 1 - rs[melhor].media3033 / base.media3033 : 0;
    const nivel = melhor === atual ? 'nao' : (econTotal >= 0.05 ? 'vale' : (econTotal >= 0.01 ? 'avaliar' : 'empate'));
    const melhor2027 = res.melhoresPorAno[0].maisEconomico;
    const sempre = res.melhoresPorAno.every(m => m.maisEconomico === melhor);
    res.recomendacao = {
      regimeAtual: atual, regimeRecomendado: melhor, melhorCalculado: melhor,
      economiaTotalPercentual: Math.max(0, econTotal), economiaTributoPercentual: Math.max(0, econTrib), nivel,
      melhor2027, mantemAte2033: sempre,
      inercia: base.media3033,
      economiaAnualMedia: media(P.anos.map(a => anosAtual[a][atual].total - anos[a][melhor].total)) * 12
    };

    // split payment (2027, regime fora recomendado ou Presumido)
    const regSplit = (melhor && melhor !== 'simplesUnificado') ? melhor : 'lucroPresumido';
    const apS = anos[2027][regSplit] && anos[2027][regSplit].ap;
    if (apS) {
      const deb = apS.debito;
      res.splitPayment = { regime: regSplit, debitoMensal: deb, anual: deb * 12, custoFinanceiroAno: deb * (P.prazoRecebimentoDias / 30) * P.custoCapitalAa, custoCapital: P.custoCapitalAa, prazo: P.prazoRecebimentoDias };
    }

    // oportunidades (gatilhos) — medidas no regime recomendado (média 2030–2033)
    res.gatilhos = [];
    const regG = melhor;
    const custo = (inp2, reg) => { const n2 = normalizar(inp2); const a2 = simularBase(n2); return media([2030, 2031, 2032, 2033].map(a => a2[a][reg].elegivel ? a2[a][reg].total : Infinity)); };
    const baseG = rs[regG].media3033;
    const comb = Object.assign({}, inp);
    if (n.wMerc > 0 && n.r < P.metaMixReducao) {
      const novo = custo(Object.assign({}, inp, { reducaoMediaPct: P.metaMixReducao * 100, composicao: null }), regG);
      if (baseG - novo > 0.5) { res.gatilhos.push({ tipo: 'mixReducao', titulo: 'Ampliar mix de produtos com redução de alíquota', valorAtual: n.r, valorAlvo: P.metaMixReducao, economiaMensal: baseG - novo, economiaPercentual: (baseG - novo) / baseG, regime: regG, esforco: 'médio', responsavel: 'cliente', texto: 'Cesta básica, hortifrúti e itens com redução da LC 214/2025 têm alíquota menor ou zero.' }); comb.reducaoMediaPct = P.metaMixReducao * 100; comb.composicao = null; }
    }
    if ((n.c > 0 || n.od > 0) && n.fn < 1) {
      const alvo = n.fn < P.metaFornecedores ? P.metaFornecedores : 1;
      const novo = custo(Object.assign({}, inp, { fornecedorNormalPct: alvo * 100 }), regG);
      if (baseG - novo > 0.5) { res.gatilhos.push({ tipo: 'fornecedores', titulo: 'Aumentar fornecedores geradores de crédito', valorAtual: n.fn, valorAlvo: alvo, economiaMensal: baseG - novo, economiaPercentual: (baseG - novo) / baseG, regime: regG, esforco: 'médio', responsavel: 'cliente', texto: 'Priorizar fornecedores fora do Simples (crédito integral) e formalizar todas as notas de compra.' }); comb.fornecedorNormalPct = alvo * 100; }
    }
    const temV = n.atividades.some(a => a.anexo === 'V' || (a.anexo === 'III' && a.sujeitaFatorR));
    const fatorRAtual = n.rbt12 > 0 ? n.folha * n.R * 12 / n.rbt12 : 0;
    if (temV && fatorRAtual < P.fatorRMinimo && rs.simplesUnificado.elegivel) {
      const folhaAlvo = P.fatorRMinimo * n.rbt12 / 12 / n.R * 100;
      const novo = custo(Object.assign({}, inp, { folhaPct: folhaAlvo }), 'simplesUnificado');
      const b = rs.simplesUnificado.media3033;
      if (b - novo > 0.5) res.gatilhos.push({ tipo: 'fatorR', titulo: 'Estruturar folha para cruzar o Fator R (Anexo III)', valorAtual: fatorRAtual, valorAlvo: P.fatorRMinimo, folhaAlvoPct: folhaAlvo, economiaMensal: b - novo, economiaPercentual: (b - novo) / b, regime: 'simplesUnificado', esforco: 'baixo', responsavel: 'contador', texto: 'Pró-labore e folha que levem o Fator R a 28% migram a atividade do Anexo V para o III.' });
    }
    res.gatilhos.sort((a, b) => b.economiaMensal - a.economiaMensal);
    const gMerc = res.gatilhos.filter(g => g.regime === regG);
    if (gMerc.length) {
      const novo = custo(comb, regG);
      res.cenarioOtimizado = { regime: regG, cargaBaseMensal: baseG, cargaOtimizadaMensal: novo, economiaMensal: baseG - novo, economiaPercentual: (baseG - novo) / baseG, entrada: comb };
    }
    return res;
  }

  const API = { simular, normalizar, calcDas, aliqEfetiva, faixaSimples, partilha, REG, NOMES, fmtR, fmtP, media };
  G.RTEngine = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);

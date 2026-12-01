/* Aplicação — telas, formulário, importação, resultado. */
(function (G) {
  'use strict';
  const P = G.RTParams, E = G.RTEngine, IMP = G.RTImport, CN = G.RTCnpj, NCM = G.RTNcm;
  const RT = G.RT = G.RT || {};
  const $ = id => document.getElementById(id);
  const h = s => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtR = v => (v === null || v === undefined || isNaN(v)) ? '—' : 'R$ ' + (+v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtN = (v, d = 2) => (v === null || v === undefined || isNaN(v)) ? '' : (+v).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: d });
  const fmtP = (v, d = 2) => (v === null || v === undefined || isNaN(v)) ? '—' : (+v).toLocaleString('pt-BR', { maximumFractionDigits: d }) + '%';
  const num = v => { if (v === '' || v === null || v === undefined) return null; const s = String(v).replace(/\s/g, '').replace(/R\$/, ''); const x = s.indexOf(',') >= 0 ? parseFloat(s.replace(/\./g, '').replace(',', '.')) : parseFloat(s); return isNaN(x) ? null : x; };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const clone = o => JSON.parse(JSON.stringify(o));
  RT.h = h; RT.fmtR = fmtR; RT.fmtP = fmtP; RT.fmtN = fmtN;
  const REGN = { simplesUnificado: 'Simples Unificado', simplesHibrido: 'Simples Híbrido', lucroPresumido: 'Lucro Presumido', lucroReal: 'Lucro Real' };
  const REGD = { simplesUnificado: 'DAS único (IBS/CBS dentro do DAS)', simplesHibrido: 'DAS reduzido + IBS/CBS por fora', lucroPresumido: 'presunção + IBS/CBS', lucroReal: 'lucro real + IBS/CBS' };
  const REGC = { simplesUnificado: '#0a0a0a', simplesHibrido: '#71717a', lucroPresumido: '#a1a1aa', lucroReal: '#d4d4d8' };
  RT.REGN = REGN; RT.REGC = REGC; RT.REGD = REGD;

  // ---------------- armazenamento ----------------
  const LS = { get: (k, d) => { try { const v = localStorage.getItem('rt_' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem('rt_' + k, JSON.stringify(v)); } catch (e) { toast('Armazenamento local cheio: ' + e.message); } } };
  const S = {
    empresas: LS.get('empresas', []), simulacoes: LS.get('simulacoes', []), atividades: LS.get('atividades', []),
    ncmManual: LS.get('ncmManual', {}), config: LS.get('config', { escritorio: 'Escritório de Contabilidade', responsavel: '', cidade: '', aliquotas: null, custoCapital: 15, prazo: 30 }),
    form: LS.get('form', null), importacao: null, resultado: null, tela: 'lista', unidades: LS.get('unidades', {}), anoSel: 2027, detAberto: {}
  };
  const salvar = () => { if (G.EPIVERSO_BRIDGE) { LS.set('form', S.form); LS.set('unidades', S.unidades); LS.set('ncmManual', S.ncmManual); LS.set('atividades', S.atividades); LS.set('config', S.config); return; } LS.set('empresas', S.empresas); LS.set('simulacoes', S.simulacoes); LS.set('atividades', S.atividades); LS.set('ncmManual', S.ncmManual); LS.set('config', S.config); LS.set('form', S.form); LS.set('unidades', S.unidades); };
  RT.S = S;

  // ---------------- ponte com o sistema hospedeiro (Epiverso) ----------------
  // Se a página definir window.EPIVERSO_BRIDGE, clientes e simulações vêm de lá e são salvos lá; o navegador
  // guarda só o rascunho. XML e planilhas NUNCA são gravados: são lidos na memória e descartados.
  // Contrato (todas as funções são opcionais e podem devolver Promise):
  //   listarClientes()            → [{ id, cnpj, nome, uf, regimeAtual, segmento?, cnae?, cnaeCod? }]
  //   listarSimulacoes()          → [registro de simulação]   (ver salvarSim)
  //   salvarSimulacao(registro)   → { id? }
  //   excluirSimulacao(id)
  //   dadosEscritorio()           → { escritorio, responsavel, registro, cidade }
  const BR = G.EPIVERSO_BRIDGE || null;
  RT.bridge = BR;
  const REGIME_HOST = v => { const t = String(v || '').toLowerCase(); if (/simples|mei/.test(t)) return 'simplesUnificado'; if (/presumid/.test(t)) return 'lucroPresumido'; if (/real/.test(t)) return 'lucroReal'; return v || 'simplesUnificado'; };
  async function carregarDoHost() {
    if (!BR) return;
    try {
      if (BR.listarClientes) {
        const cs = (await BR.listarClientes()) || [];
        const locais = new Map(S.empresas.map(e => [e.cnpj, e]));
        S.empresas = cs.map(c => {
          const cnpj = String(c.cnpj || '').replace(/\D/g, ''); const l = locais.get(cnpj) || {};
          return Object.assign({}, l, { id: String(c.id || l.id || cnpj), cnpj, nome: c.nome || c.razaoSocial || l.nome || cnpj, uf: c.uf || l.uf || 'SC', regimeAtual: REGIME_HOST(c.regimeAtual || l.regimeAtual), segmento: c.segmento || l.segmento || '', cnae: c.cnae || l.cnae, cnaeCod: c.cnaeCod || l.cnaeCod, doHost: true });
        });
      }
      if (BR.listarSimulacoes) { const ss = await BR.listarSimulacoes(); if (Array.isArray(ss)) S.simulacoes = ss; }
      if (BR.dadosEscritorio) { const d = await BR.dadosEscritorio(); if (d) Object.assign(S.config, d); }
      salvarLocal(); if (S.tela) ir(S.tela);
    } catch (e) { console.warn(e); toast('Não foi possível carregar clientes e simulações do Epiverso.', 6000); }
  }
  // com a ponte, o navegador guarda só rascunho e preferências (clientes e simulações ficam no Epiverso)
  function salvarLocal() { if (!BR) return; LS.set('form', S.form); LS.set('unidades', S.unidades); LS.set('ncmManual', S.ncmManual); LS.set('atividades', S.atividades); LS.set('config', S.config); }
  const hostSalvar = reg => { if (BR && BR.salvarSimulacao) Promise.resolve(BR.salvarSimulacao(clone(reg))).then(r => { if (r && r.id && r.id !== reg.id) { const old = reg.id; reg.id = r.id; if (S.form && S.form.id === old) S.form.id = r.id; } }).catch(e => { console.warn(e); toast('Falha ao salvar a simulação no Epiverso.', 6000); }); };
  const hostExcluir = id => { if (BR && BR.excluirSimulacao) Promise.resolve(BR.excluirSimulacao(id)).catch(e => console.warn(e)); };

  function toast(msg, ms = 3200) { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('on'), ms); }
  RT.toast = toast;
  RT.abrirModal = html => { $('modal-corpo').innerHTML = html; $('modal').classList.remove('oculto'); };
  RT.fecharModal = () => $('modal').classList.add('oculto');

  // ---------------- dicas (ícones "i") ----------------
  const D = {
    metodo: 'Rápido: estimativas por setor com valores padrão — todos editáveis. Detalhado: suba as planilhas de notas (DFe) e o sistema apura faturamento, compras, fornecedores, clientes e o mix de NCM sozinho.',
    empresa: 'Empresa do seu cadastro. O CNPJ é usado para reconhecer, nas planilhas, o que é venda (emitente = empresa) e o que é compra (destinatário = empresa).',
    cenario: 'Nome livre para identificar a simulação (ex.: "base 2026", "com folha maior"). Você pode clonar e comparar cenários.',
    uf: 'Estado da empresa: define a alíquota interna de ICMS usada na apuração débito × crédito e o RDA de bares/restaurantes.',
    regimeAtual: 'O regime atual define o ponto de partida (carga de hoje) e a economia medida. A simulação compara sempre os 4 regimes até 2033.',
    impeditivo: 'Situações que vedam o Simples independentemente da atividade (LC 123, art. 3º e 17): sócio com participação em outras empresas acima do limite, PJ no quadro societário, faturamento acima de R$ 4,8 mi. Com o impeditivo marcado o Simples sai da comparação.',
    fat: 'Faturamento médio mensal (receita bruta de vendas e serviços). Nas planilhas: soma das notas de venda autorizadas ÷ número de meses. Não inclua transferências, remessas, devoluções de compra nem bonificações.',
    rbt12: 'Receita bruta dos últimos 12 meses — define a faixa do Simples (e a alíquota efetiva). Vazio = 12 × o faturamento mensal.',
    atividades: 'Cada atividade usa a tabela e a partilha do próprio anexo no Simples (como na segregação do PGDAS-D) e a sua presunção no Lucro Presumido. A faixa é única, calculada pelo RBT12 total. A primeira atividade recebe o restante do percentual (100 − as demais).',
    anexo: 'Anexo do Simples. A partir de 2027 a indústria (Anexo II) passa a ser tributada no Anexo I (LC 214, art. 18 §4º), salvo ZFM. Anexo V com Fator R ≥ 28% vai para o III.',
    presuncao: 'Percentual que a lei presume de lucro (Lei 9.249/95). Revenda 8%/12%; serviços em geral 32%/32% (16% de IRPJ até R$ 120 mil/ano); hospitalar 8%/12%; transporte de passageiros 16%/12%; combustíveis 1,6%/12%. O adicional de 10% de IRPJ incide sobre a base somada de todas as atividades.',
    margem: 'Lucro antes de IRPJ/CSLL sobre a receita, usado só no Lucro Real (o sistema soma 5% de adições líquidas). Margem negativa = prejuízo: zera IRPJ e CSLL no Real.',
    fatorR: 'Fator R = folha dos últimos 12 meses ÷ RBT12. Atividades sujeitas ao Fator R ficam no Anexo III se ele for ≥ 28% e no Anexo V se for menor.',
    pjNormal: 'Parte do faturamento vendida para empresas fora do Simples (Presumido/Real). Elas aproveitam o crédito integral de IBS/CBS — quanto maior, mais vale recolher o IBS/CBS por fora do DAS (Simples Híbrido). Nas planilhas: NF-e com CNPJ de destinatário consultado na Receita.',
    pjSimples: 'Vendas para empresas do Simples/MEI: elas só aproveitam o crédito da parcela embutida.',
    compras: 'Compras de mercadorias e insumos (revenda, industrialização, uso e consumo) sobre o faturamento. Geram crédito de IBS/CBS. Nas planilhas: notas de entrada (fornecedor emitente, empresa destinatária), sem transferências, remessas e retornos, menos devoluções de compra. Compras + outras despesas são limitadas a 98% da receita.',
    outras: 'Aluguel, energia, telecom, software e serviços tomados: são comprados com a alíquota cheia e geram crédito integral, mesmo que as suas vendas tenham redução. Não some aqui as mercadorias.',
    fornNormal: 'Só fornecedor fora do Simples gera crédito integral de IBS/CBS. Do Simples o crédito é só a parcela embutida (estimada com DAS de 8%). Nas planilhas: lido do campo "SN/SNA do emitente" dos itens ou consultado por CNPJ (BrasilAPI → CNPJ.ws → CNPJá).',
    metodoCredito: 'Método padrão: o crédito das compras aproveita (1 − 0,8 × redução média do mix de vendas). Por NCM (mais preciso): usa a redução real das mercadorias compradas, classificadas NCM a NCM.',
    segmento: 'O segmento aplica a composição típica da receita (categorias com redução da LC 214), a folha, a margem e o ICMS médios do setor. Tudo pode ser ajustado.',
    composicao: 'Como a receita se divide entre produtos/serviços com alíquota cheia, reduzida (30%, 40%, 50%, 60%, 70%, 80%) ou zero. A redução média ponderada é aplicada ao IBS/CBS por fora do DAS. Com planilha de itens, o sistema classifica cada NCM (tabela oficial de cClassTrib da LC 214 e cClassTrib das notas de compra) — e você pode editar NCM a NCM.',
    folha: 'Folha de pagamento (salários + pró-labore) sobre o faturamento: base da CPP no Presumido/Real e do Fator R no Simples. Informe em % ou em R$/mês.',
    icms: 'Carga efetiva de ICMS sobre a receita de mercadorias, já considerando substituição tributária e benefícios. Usada no regime normal (Presumido/Real) e para limitar a parcela de ICMS do DAS. Pode ser a média do segmento, apurada por débito × crédito das planilhas ou informada. Na apuração pelas planilhas: vendas na UF usam a alíquota efetiva que os fornecedores do regime normal da mesma UF praticam para o NCM (ST e isenção também vêm das compras); vendas para outra UF usam 12%, 7% (do Sul/Sudeste, exceto ES, para N/NE/CO e ES) ou 4% para importados (Res. Senado 22/1989 e 13/2012) quando o destinatário tem CNPJ, e a alíquota interna do destino (interestadual + DIFAL, EC 87/2015) quando é CPF. O crédito é o ICMS destacado nas compras sem ST, inclusive o crédito do Simples (CSOSN 101).',
    antecipacao: 'Antecipação de ICMS nas compras de outras UFs para revenda, sem substituição tributária: diferença entre a alíquota interna (pelo NCM, ou a padrão da UF) e a interestadual da nota — 4% nos importados, 7% ou 12%. No Simples é custo, porque o optante não aproveita crédito (LC 123, art. 13, § 1º, XIII, "g", e art. 23). No Presumido/Real vira crédito na apuração, por isso só entra nos regimes do Simples. Cada estado define quem paga e em quais produtos — confira a legislação da UF e zere o campo se não houver cobrança.',
    segregar: 'Segregação de ICMS-ST/monofásico/benefício no PGDAS: a parcela de ICMS do DAS fica limitada ao ICMS efetivo informado (ex.: farmácia com medicamentos em ST).',
    icmsReceita: 'Regime de ICMS sobre a receita (ex.: RDA de bares e restaurantes, regimes de carga fixa): o ICMS do regime normal é a carga × receita, sem descontar as compras.',
    iss: 'Alíquota de ISS do município sobre a receita de serviços. Vazio = 5%, o teto legal da LC 116/2003. Dentro do DAS o ISS efetivo é limitado a 5%.',
    ipi: 'IPI médio sobre a produção (indústria). Sai da base de IBS/CBS e é reduzido na transição.',
    pisCofins: 'PIS/COFINS efetivo de hoje (2026) no regime atual — só para a carga de hoje do Presumido (3,65% padrão) e do Real (9,25% não cumulativo sobre receita − compras). A partir de 2027 PIS/COFINS viram CBS.',
    cargaHoje: 'Se você conhece a carga tributária mensal de hoje, informe — ela substitui a calculada como ponto de partida.',
    devol: 'Devoluções de venda ainda não deduzidas do faturamento informado. Reduzem a base dos tributos sobre a receita; folha e compras não mudam.',
    cpp: 'CPP + RAT + terceiros sobre a folha (Presumido/Real). Padrão 25,8% = 20% INSS patronal + 5,8% (média de RAT/FAP e terceiros). No Anexo IV do Simples a CPP por fora é 20%.',
    is: 'Imposto Seletivo (LC 214, arts. 409 e seguintes): bebidas alcoólicas e açucaradas, tabaco, veículos, extração mineral etc. Incide uma única vez, na fabricação, importação ou extração — o comércio que só revende NÃO recolhe IS. Preencha apenas se a empresa fabrica, importa ou extrai o produto. Entra na base do IBS/CBS.',
    exportacao: 'Vendas ao exterior: continuam no faturamento (IRPJ, CSLL e CPP incidem), mas são imunes a ICMS, ISS, IPI, CBS e IBS. Nas planilhas: CFOP 7xxx.',
    honorarios: 'Quanto o escritório cobra por mês em cada regime. Entram na recomendação (custo total = tributos + honorários).',
    aliquotas: 'Alíquotas de referência de CBS e IBS por ano. Padrão do sistema: CBS 11,3% e IBS 0,1% (2027–28), 1,85%, 3,7%, 5,55%, 7,4% e 18,5% em 2033. Você pode usar outra estimativa (ex.: 8,8% + 17,7% = 26,5%).',
    competencia: 'Média: faturamento, compras e mix pela média de todos os meses das planilhas (mais estável). Uma competência: usa só aquele mês — útil para reproduzir a apuração de um mês exato (RBT12 = 12 meses anteriores a ela).',
    comprasMetodo: 'Padrão: compras + devoluções de venda, sem abater devoluções de compra. Líquidas: compras − devoluções de compra (sem as devoluções de venda).',
    zfm: 'Indústria com industrialização incentivada na Zona Franca de Manaus mantém o Anexo II (com IPI) a partir de 2027.'
  };
  const dica = k => D[k] ? `<span class="i" tabindex="0" data-dica="${h(D[k])}">i</span>` : '';
  // balão de ajuda: flutua sobre a página e fica sempre dentro da janela
  (function () {
    if (typeof document === 'undefined') return;
    let pop = null, alvo = null;
    const mostrar = el => {
      if (!pop) { pop = document.createElement('div'); pop.id = 'dicaPop'; document.body.appendChild(pop); }
      alvo = el; pop.textContent = el.getAttribute('data-dica'); pop.style.display = 'block'; pop.style.left = '0px'; pop.style.top = '0px';
      const r = el.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight, m = 8;
      pop.style.maxWidth = Math.min(340, W - 2 * m) + 'px';
      const pw = pop.offsetWidth, ph = pop.offsetHeight;
      let x, y;
      if (r.right + 8 + pw <= W - m) { x = r.right + 8; y = r.top - 6; }          // à direita
      else if (r.left - 8 - pw >= m) { x = r.left - 8 - pw; y = r.top - 6; }     // à esquerda
      else { x = Math.max(m, Math.min(W - pw - m, r.left + r.width / 2 - pw / 2)); y = r.bottom + 8 + ph <= H - m ? r.bottom + 8 : r.top - ph - 8; } // embaixo/em cima
      y = Math.max(m, Math.min(H - ph - m, y));
      pop.style.left = x + 'px'; pop.style.top = y + 'px';
    };
    const esconder = () => { if (pop) pop.style.display = 'none'; alvo = null; };
    document.addEventListener('mouseover', e => { const el = e.target.closest && e.target.closest('.i[data-dica]'); if (el) mostrar(el); else if (alvo) esconder(); });
    document.addEventListener('focusin', e => { const el = e.target.closest && e.target.closest('.i[data-dica]'); if (el) mostrar(el); });
    document.addEventListener('focusout', esconder);
    document.addEventListener('click', e => { const el = e.target.closest && e.target.closest('.i[data-dica]'); if (el) { e.preventDefault(); alvo === el && pop && pop.style.display === 'block' ? esconder() : mostrar(el); } });
    window.addEventListener('scroll', esconder, true);
  })();
  RT.dica = dica;

  // ---------------- catálogo de atividades ----------------
  // cada segmento de comércio/indústria vira uma atividade (tipoId = seg_<nome>)
  const SEG_GENERICO = { 'Outro / Loja em geral': 'comercio', 'Indústria em geral (sem redução)': 'industria', 'Bar / Restaurante / Lanchonete': 'restaurante' };
  function tipoDoSegmento(seg) {
    if (!seg || !P.segmentos[seg]) return null;
    return SEG_GENERICO[seg] || 'seg_' + seg.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  }
  function catalogo() {
    const segs = Object.entries(P.segmentos).filter(([n]) => !SEG_GENERICO[n]).map(([n, sg]) => ({ id: tipoDoSegmento(n), grupo: sg.industria ? 'Indústria' : 'Comércio', nome: n, segmento: n, anexo: sg.industria ? 'II' : 'I', presKey: sg.industria ? 'industria' : 'comercio', servico: false, red: null, arq: sg.arq }));
    const base = segs.filter(x => x.grupo === 'Comércio').concat([
      { id: 'restaurante', grupo: 'Comércio', nome: 'Bar / Restaurante / Lanchonete', segmento: 'Bar / Restaurante / Lanchonete', anexo: 'I', presKey: 'comercio', servico: false, restaurante: true, red: 40, arq: 'restaurante' },
      { id: 'combustivel', grupo: 'Comércio', nome: 'Posto / revenda de combustíveis', anexo: 'I', presKey: 'combustivel', servico: false, red: null },
      { id: 'comercio', grupo: 'Comércio', nome: 'Comércio / revenda de mercadorias (outros)', segmento: 'Outro / Loja em geral', anexo: 'I', presKey: 'comercio', servico: false, red: null }
    ], segs.filter(x => x.grupo === 'Indústria'), [
      { id: 'industria', grupo: 'Indústria', nome: 'Indústria em geral (sem redução)', segmento: 'Indústria em geral (sem redução)', anexo: 'II', presKey: 'industria', servico: false, red: null, arq: 'indGeral' }
    ]);
    const serv = P.categoriasServico.filter(c => c.id !== 'restaurante').map(c => ({ id: 'serv_' + c.id, grupo: 'Serviços', nome: c.nome, anexo: c.anexo || (c.fatorR ? 'V' : 'III'), presKey: c.pres, servico: true, fatorR: !!c.fatorR, vedada: !!c.vedaSN, red: c.red * 100, arq: c.arq }));
    const cust = S.atividades.map(a => Object.assign({ custom: true, grupo: 'Suas atividades' }, a));
    return base.concat(serv, cust);
  }
  RT.catalogo = catalogo;
  const presOpcoes = anexo => {
    const ks = ['III', 'IV', 'V'].includes(anexo) ? ['servicos', 'regulamentada', 'hospitalar', 'transpCarga', 'transpPass', 'constrMaoObra', 'constrMaterial', 'servicosPeq'] : anexo === 'II' ? ['industria', 'comercio'] : ['comercio', 'combustivel', 'imoveis', 'industria', 'transpCarga'];
    return ks.concat(['personalizada']);
  };

  // ---------------- formulário ----------------
  function novoForm(empresa) {
    const seg = (empresa && empresa.segmento) || 'Outro / Loja em geral';
    const arq = P.arquetipos[(P.segmentos[seg] || {}).arq || 'varejoGeral'];
    return {
      id: null, modo: 'rapido', empresaId: empresa ? empresa.id : null, nomeCenario: 'Cenário base', uf: (empresa && empresa.uf) || 'SC',
      regimeAtual: (empresa && empresa.regimeAtual) || 'simplesUnificado', impeditivoSimples: false, motivosImpeditivo: [],
      faturamentoMensal: null, rbt12: null,
      atividades: [{ uid: uid(), tipoId: 'comercio', nome: 'Comércio / revenda de mercadorias', anexo: 'I', pct: 100, presKey: 'comercio', presIrpjPct: null, presCsllPct: null, margemPct: arq.margem * 100, sujeitaFatorR: false, servico: false, restaurante: false, vedadaSimples: false }],
      vendasPjNormalPct: 0, vendasPjSimplesPct: 0,
      comprasPct: 40, outrasDespesasPct: 0, fornecedorNormalPct: 60, metodoCredito: 'padrao', reducaoComprasPct: null,
      segmento: seg, composicaoModo: 'segmento', composicao: compSegmento(seg),
      folhaPct: arq.folha * 100, folhaOrigem: 'media',
      icmsEfetivoPct: arq.icms * 100, icmsOrigem: 'media', icmsSobreReceita: false, segregarIcmsSt: true,
      issEfetivoPct: null, ipiPct: 0, pisCofinsEfetivoPct: null, cargaHojeInformada: null, devolucoesPct: 0, cppPct: 25.8,
      receitaIs: 0, aliquotaIsPct: 0, exportacaoPct: 0, industriaZfm: false,
      honorarios: { simplesUnificado: null, simplesHibrido: null, lucroPresumido: null, lucroReal: null },
      aliquotas: clone(S.config.aliquotas || P.aliquotasPadrao),
      premissas: { dasFornecedorSimples: 8, fatorCreditoMix: 0.8, adicoesLucroReal: 5, tetoComprasMaisDespesas: 98, custoCapitalAa: S.config.custoCapital || 15, prazoRecebimentoDias: S.config.prazo || 30, metaMixReducao: 80, metaFornecedores: 85 }
    };
  }
  function compSegmento(seg) {
    const s = P.segmentos[seg]; if (!s) return [{ uid: uid(), descricao: 'Demais produtos — alíquota cheia', pctReceita: 100, reducaoPct: 0 }];
    return Object.entries(s.comp).map(([k, v]) => { const c = P.categoriasProduto.find(x => x.id === k); return { uid: uid(), descricao: c.nome, cat: k, pctReceita: v, reducaoPct: c.red * 100 }; });
  }
  RT.compSegmento = compSegmento;

  // composição final sobre 100% da receita (mercadorias × mix + serviços × redução da atividade)
  function composicaoFinal(F) {
    const ats = F.atividades;
    const tot = ats.reduce((s, a) => s + (+a.pct || 0), 0) || 100;
    const cat = catalogo();
    const out = [];
    // bar/restaurante: regime específico com redução de 40% sobre toda a receita da atividade (LC 214/2025, art. 275)
    const rest = ats.filter(a => !a.servico && a.restaurante);
    for (const a of rest) out.push({ descricao: a.nome + ' — regime específico (redução de 40%)', pctReceita: (+a.pct || 0) / tot * 100, reducaoPct: 40 });
    const merc = ats.filter(a => !a.servico && !a.restaurante);
    const wMerc = merc.reduce((s, a) => s + (+a.pct || 0), 0) / tot;
    if (wMerc > 0) {
      const segDe = a => { const c = cat.find(x => x.id === a.tipoId); return (c && c.segmento) || F.segmento; };
      const setores = [...new Set(merc.map(segDe))];
      if (F.composicaoModo === 'segmento' && setores.length > 1) {
        // cada atividade usa a composição típica do próprio setor
        for (const a of merc) {
          const seg = segDe(a), c = compSegmento(seg), t = c.reduce((s, x) => s + x.pctReceita, 0) || 1;
          for (const l of c) out.push({ descricao: a.nome + ' — ' + l.descricao, pctReceita: l.pctReceita / t * (+a.pct || 0) / tot * 100, reducaoPct: l.reducaoPct });
        }
      } else {
        const linhas = F.composicao || [];
        const somaL = linhas.reduce((s, l) => s + (+l.pctReceita || 0), 0) || 100;
        // linhas "sem itens" (notas sem NCM) recebem a média do segmento
        const segRed = (() => { const c = compSegmento(F.segmento); const t = c.reduce((s, x) => s + x.pctReceita, 0) || 1; return c.reduce((s, x) => s + x.pctReceita * x.reducaoPct, 0) / t; })();
        for (const l of linhas) {
          const red = (l.reducaoPct === null || l.reducaoPct === undefined || l.reducaoPct === '') ? segRed : +l.reducaoPct;
          out.push({ descricao: l.descricao, pctReceita: (+l.pctReceita || 0) / somaL * 100 * wMerc, reducaoPct: red });
        }
      }
    }
    for (const a of ats.filter(x => x.servico)) {
      const c = cat.find(x => x.id === a.tipoId);
      const red = a.reducaoPct !== undefined && a.reducaoPct !== null && a.reducaoPct !== '' ? +a.reducaoPct : (c && c.red !== null && c.red !== undefined ? c.red : 0);
      out.push({ descricao: a.nome, pctReceita: (+a.pct || 0) / tot * 100, reducaoPct: red });
    }
    return out;
  }
  RT.composicaoFinal = composicaoFinal;

  function paraEngine(F) {
    const prem = F.premissas || {};
    const pp = {
      dasFornecedorSimples: (prem.dasFornecedorSimples ?? 8) / 100, fatorCreditoMix: prem.fatorCreditoMix ?? 0.8, adicoesLucroReal: (prem.adicoesLucroReal ?? 5) / 100,
      tetoComprasMaisDespesas: (prem.tetoComprasMaisDespesas ?? 98) / 100, custoCapitalAa: (prem.custoCapitalAa ?? 15) / 100, prazoRecebimentoDias: prem.prazoRecebimentoDias ?? 30,
      metaMixReducao: (prem.metaMixReducao ?? 80) / 100, metaFornecedores: (prem.metaFornecedores ?? 85) / 100
    };
    const ats = F.atividades.map(a => ({ nome: a.nome, anexo: a.anexo, pct: +a.pct || 0, presKey: a.presKey, presIrpjPct: a.presKey === 'personalizada' ? a.presIrpjPct : null, presCsllPct: a.presKey === 'personalizada' ? a.presCsllPct : null, margemPct: a.margemPct, servico: a.servico, restaurante: a.restaurante, sujeitaFatorR: a.sujeitaFatorR, vedadaSimples: a.vedadaSimples }));
    return {
      regimeAtual: F.regimeAtual, uf: F.uf, faturamentoMensal: +F.faturamentoMensal || 0, rbt12: F.rbt12 ? +F.rbt12 : null,
      devolucoesPct: F.devolucoesPct, exportacaoPct: F.exportacaoPct, atividades: ats, composicao: composicaoFinal(F),
      comprasPct: F.comprasPct, outrasDespesasPct: F.outrasDespesasPct, fornecedorNormalPct: F.fornecedorNormalPct,
      vendasPjNormalPct: F.vendasPjNormalPct, vendasPjSimplesPct: F.vendasPjSimplesPct,
      folhaPct: F.folhaPct, cppPct: F.cppPct, icmsEfetivoPct: F.icmsEfetivoPct,
      antecipacaoIcmsPct: F.antecipacaoIcmsPct || 0, icmsSobreReceita: F.icmsSobreReceita, segregarIcmsSt: F.segregarIcmsSt, issEfetivoPct: F.issEfetivoPct, ipiPct: F.ipiPct,
      receitaIs: F.receitaIs, aliquotaIsPct: F.aliquotaIsPct, impeditivoSimples: F.impeditivoSimples, industriaZfm: F.industriaZfm,
      honorarios: F.honorarios, cargaHojeInformada: F.cargaHojeInformada, pisCofinsEfetivoPct: F.pisCofinsEfetivoPct,
      metodoCredito: F.metodoCredito, reducaoComprasPct: F.reducaoComprasPct, aliquotas: F.aliquotas, premissas: pp
    };
  }
  RT.paraEngine = paraEngine;

  function calcular() {
    const F = S.form; if (!F || !(+F.faturamentoMensal > 0)) { S.resultado = null; return null; }
    try { S.resultado = E.simular(paraEngine(F)); } catch (e) { console.error(e); S.resultado = null; toast('Erro no cálculo: ' + e.message); }
    return S.resultado;
  }
  RT.calcular = calcular;

  // ---------------- navegação ----------------
  function ir(tela) {
    S.tela = tela;
    document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('ativo', b.dataset.tela === tela));
    if (tela === 'lista') renderLista();
    else if (tela === 'form') { if (!S.form) S.form = novoForm(); renderForm(); }
    else if (tela === 'resultado') { calcular(); renderResultado(); }
    else if (tela === 'parametros') renderParametros();
    else if (tela === 'consulta') RT.renderConsulta();
    else if (tela === 'ajuda') renderAjuda();
    window.scrollTo(0, 0);
  }
  RT.ir = ir;

  // ---------------- tela: lista ----------------
  function renderLista() {
    const sims = S.simulacoes.slice().sort((a, b) => (b.criadaEm || '').localeCompare(a.criadaEm || ''));
    const emp = id => S.empresas.find(e => e.id === id) || {};
    $('app').innerHTML = `
      <h1>Planejamento Tributário para a Reforma</h1>
      <p class="sub">Compara os 4 regimes (Simples dentro e fora do DAS, Lucro Presumido e Lucro Real) ano a ano na transição 2027–2033 e recomenda o melhor caminho para cada cliente.</p>
      <div class="linha" style="margin-bottom:12px"><button class="btn pri" onclick="RT.novaSim()">＋ Nova simulação</button><button class="btn" onclick="RT.novaEmpresa()">＋ Nova empresa</button><span class="esp"></span>
      <input type="text" id="busca" placeholder="Buscar empresa ou cenário" style="max-width:300px" oninput="RT.filtrarLista(this.value)"></div>
      <div class="card"><div class="cab"><h2>Empresas</h2><span class="muted pequeno">${S.empresas.length} empresa(s)</span></div><div class="corpo">
      ${S.empresas.length ? `<table><tr><th>Empresa</th><th>CNPJ</th><th>UF</th><th>Regime atual</th><th>Segmento</th><th></th></tr>${S.empresas.map(e => `<tr><td><b>${h(e.nome)}</b></td><td>${h(fmtCnpj(e.cnpj))}</td><td>${h(e.uf)}</td><td>${h(REGN[e.regimeAtual] || '')}</td><td>${h(e.segmento || '')}</td><td class="n"><button class="btn peq" onclick="RT.novaSim('${e.id}')">Simular</button> <button class="btn peq" onclick="RT.novaEmpresa('${e.id}')">Editar</button> <button class="btn peq perigo" onclick="RT.excluirEmpresa('${e.id}')">Excluir</button></td></tr>`).join('')}</table>` : '<div class="vazio">Cadastre a primeira empresa (ou só suba as planilhas em "Nova simulação" — o CNPJ é detectado).</div>'}
      </div></div>
      <div class="card"><div class="cab"><h2>Simulações salvas</h2><span class="muted pequeno">${sims.length} cenário(s)</span></div><div class="corpo" id="listaSims">
      ${sims.length ? `<table id="tabSims"><tr><th>Empresa / Cenário</th><th>Data</th><th class="n">Faturamento</th><th>Anexo / UF</th><th>Melhor regime (2027)</th><th>Recomendação</th><th class="n">Economia</th><th></th></tr>
      ${sims.map(s => { const e = emp(s.empresaId); const r = s.resumo || {}; return `<tr data-busca="${h(((e.nome || '') + ' ' + s.nome).toLowerCase())}"><td><b>${h(e.nome || '(sem empresa)')}</b><br><span class="muted">${h(s.nome)} · ${s.form.modo === 'detalhado' ? 'detalhado (planilhas)' : 'rápido'}</span></td><td>${h(new Date(s.criadaEm).toLocaleString('pt-BR'))}</td><td class="n">${fmtR(s.form.faturamentoMensal)}</td><td>${h(s.form.atividades.map(a => a.anexo).join('+'))} · ${h(s.form.uf)}</td><td>${h(REGN[r.melhor2027] || '—')}</td><td>${r.nivel === 'vale' ? '<span class="tag verde">migrar: ' + h(REGN[r.recomendado]) + '</span>' : r.nivel === 'avaliar' ? '<span class="tag lar">avaliar: ' + h(REGN[r.recomendado]) + '</span>' : r.nivel === 'empate' ? '<span class="tag cinza">empate técnico</span>' : '<span class="tag cinza">manter</span>'}</td><td class="n">${fmtP((r.economia || 0) * 100, 1)}</td>
      <td class="n" style="white-space:nowrap"><button class="btn peq pri" onclick="RT.abrirSim('${s.id}')">Abrir</button> <button class="btn peq" onclick="RT.clonarSim('${s.id}')">Clonar</button> <button class="btn peq perigo" onclick="RT.excluirSim('${s.id}')">Excluir</button></td></tr>`; }).join('')}</table>
      <div class="linha" style="margin-top:10px"><button class="btn" onclick="RT.compararSims()">Comparar dois cenários</button><button class="btn" onclick="RT.exportarCarteira()">Exportar carteira (.xlsx)</button><button class="btn" onclick="RT.backup()">Backup (.json)</button><label class="btn" style="cursor:pointer">Restaurar backup<input type="file" accept=".json" style="display:none" onchange="RT.restaurar(this.files[0])"></label></div>` : '<div class="vazio">Nenhuma simulação salva ainda.</div>'}
      </div></div>`;
  }
  RT.filtrarLista = q => { q = q.toLowerCase(); document.querySelectorAll('#tabSims tr[data-busca]').forEach(tr => { tr.style.display = tr.dataset.busca.includes(q) ? '' : 'none'; }); };
  const fmtCnpj = c => { c = String(c || '').replace(/\D/g, ''); return c.length === 14 ? c.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5') : c; };
  RT.fmtCnpj = fmtCnpj;

  RT.novaEmpresa = (id, depois) => {
    const e = id ? S.empresas.find(x => x.id === id) : { nome: '', cnpj: '', uf: 'SC', regimeAtual: 'simplesUnificado', segmento: 'Farmácia / Drogaria' };
    RT.abrirModal(`<h2>${id ? 'Editar' : 'Nova'} empresa</h2><div class="grid g2" style="margin-top:12px">
      <label class="campo"><span class="rot">Razão social</span><input type="text" id="me_nome" value="${h(e.nome)}"></label>
      <label class="campo"><span class="rot">CNPJ <button class="btn peq" type="button" onclick="RT.buscarCnpjEmpresa()">Buscar na Receita</button></span><input type="text" id="me_cnpj" value="${h(fmtCnpj(e.cnpj))}"></label>
      <label class="campo"><span class="rot">UF</span><select id="me_uf">${P.ufs.map(u => `<option ${u === e.uf ? 'selected' : ''}>${u}</option>`).join('')}</select></label>
      <label class="campo"><span class="rot">Regime atual</span><select id="me_reg">${['simplesUnificado', 'lucroPresumido', 'lucroReal'].map(r => `<option value="${r}" ${r === e.regimeAtual ? 'selected' : ''}>${r === 'simplesUnificado' ? 'Simples Nacional' : REGN[r]}</option>`).join('')}</select></label>
      <label class="campo"><span class="rot">Segmento principal</span><select id="me_seg">${Object.keys(P.segmentos).map(s => `<option ${s === e.segmento ? 'selected' : ''}>${h(s)}</option>`).join('')}<option value="" ${!e.segmento ? 'selected' : ''}>Serviços / outro</option></select></label>
      </div><div id="me_info" class="pequeno muted" style="margin-top:6px"></div><div class="linha" style="margin-top:14px"><button class="btn pri" onclick="RT.salvarEmpresa('${id || ''}', ${depois ? 'true' : 'false'})">Salvar</button><button class="btn" onclick="RT.fecharModal()">Cancelar</button></div>`);
  };
  RT.buscarCnpjEmpresa = async () => {
    const c = $('me_cnpj').value.replace(/\D/g, ''); $('me_info').textContent = 'Consultando…';
    const r = await CN.consultar(c, { forcar: true });
    if (r.ok) { if (!$('me_nome').value) $('me_nome').value = r.nome || ''; if (r.uf) $('me_uf').value = r.uf; $('me_info').innerHTML = `${h(r.nome)} · ${r.simples ? 'optante do Simples' : 'não optante do Simples'}${r.mei ? ' (MEI)' : ''} · ${h(r.cnae || '')} <span class="badge-src">${r.fonte}</span>`; if (r.simples) $('me_reg').value = 'simplesUnificado'; }
    else $('me_info').textContent = 'Não foi possível consultar agora: ' + (r.erro || '');
  };
  RT.salvarEmpresa = (id, depois) => {
    const d = { nome: $('me_nome').value.trim(), cnpj: $('me_cnpj').value.replace(/\D/g, ''), uf: $('me_uf').value, regimeAtual: $('me_reg').value, segmento: $('me_seg').value };
    if (!d.nome) { toast('Informe a razão social.'); return; }
    let e;
    if (id) { e = S.empresas.find(x => x.id === id); Object.assign(e, d); } else { e = Object.assign({ id: uid() }, d); S.empresas.push(e); }
    salvar(); RT.fecharModal(); toast('Empresa salva.');
    if (depois && S.form) { S.form.empresaId = e.id; S.form.uf = e.uf; S.form.regimeAtual = e.regimeAtual; renderForm(); } else if (S.tela === 'lista') renderLista(); else if (S.tela === 'form') renderForm();
  };
  RT.excluirEmpresa = id => { if (!confirm('Excluir a empresa e as simulações dela? (não pode ser desfeito)')) return; S.empresas = S.empresas.filter(e => e.id !== id); S.simulacoes = S.simulacoes.filter(s => s.empresaId !== id); salvar(); renderLista(); };
  RT.novaSim = empId => { const e = empId ? S.empresas.find(x => x.id === empId) : null; S.form = novoForm(e); if (e && e.segmento) aplicarSegmento(e.segmento, true); S.importacao = null; salvar(); ir('form'); };
  RT.abrirSim = id => { const s = S.simulacoes.find(x => x.id === id); if (!s) return; S.form = clone(s.form); S.form.id = s.id; S.importacao = s.importacaoResumo ? { resumoSalvo: s.importacaoResumo } : null; salvar(); ir('resultado'); };
  RT.clonarSim = id => { const s = S.simulacoes.find(x => x.id === id); const c = clone(s); c.id = uid(); c.nome = s.nome + ' (cópia)'; c.form.nomeCenario = c.nome; c.form.id = c.id; c.criadaEm = new Date().toISOString(); S.simulacoes.push(c); salvar(); hostSalvar(c); renderLista(); toast('Cenário clonado.'); };
  RT.excluirSim = id => { if (!confirm('Excluir esta simulação?')) return; S.simulacoes = S.simulacoes.filter(s => s.id !== id); salvar(); hostExcluir(id); renderLista(); };

  function salvarSim() {
    const F = S.form; const r = calcular(); if (!r) { toast('Informe o faturamento para calcular.'); return; }
    if (!F.empresaId) { toast('Selecione ou cadastre a empresa antes de salvar.'); RT.novaEmpresa(null, true); return; }
    const resumo = { melhor2027: r.melhoresPorAno[0].maisEconomico, recomendado: r.recomendacao.regimeRecomendado, nivel: r.recomendacao.nivel, economia: r.recomendacao.economiaTotalPercentual, media3033: r.resumo };
    const imp = S.importacao && S.importacao.res ? resumoImportacao(S.importacao.res) : (S.importacao && S.importacao.resumoSalvo) || null;
    let s = F.id && S.simulacoes.find(x => x.id === F.id);
    if (s) { s.form = clone(F); s.nome = F.nomeCenario; s.resumo = resumo; s.importacaoResumo = imp; s.atualizadaEm = new Date().toISOString(); }
    else { F.id = uid(); s = { id: F.id, empresaId: F.empresaId, nome: F.nomeCenario, criadaEm: new Date().toISOString(), form: clone(F), resumo, importacaoResumo: imp }; S.simulacoes.push(s); }
    const emp = S.empresas.find(e => e.id === F.empresaId); if (emp) s.cnpj = emp.cnpj;
    salvar(); hostSalvar(s); toast('Simulação salva.');
  }
  RT.salvarSim = salvarSim;

  // ---------------- componentes de campo ----------------
  function base(kind) { const F = S.form; const fat = +F.faturamentoMensal || 0; if (kind === 'compras') return fat * (+F.comprasPct || 0) / 100; return fat; }
  // campo percentual com alternância % / R$
  function campoPct(key, rotulo, o = {}) {
    const F = S.form, un = S.unidades[key] || 'pct', v = F[key];
    const b = o.base ? base(o.base) : 0;
    const vis = un === 'rs' ? (v === null || v === undefined || v === '' ? '' : fmtN(+v / 100 * b, 2)) : (v === null || v === undefined ? '' : fmtN(v, 4));
    const conv = (v === null || v === undefined || v === '') ? (o.vazio || '') : (un === 'rs' ? `= ${fmtP(+v, 3)}` : (o.base ? `= ${fmtR(+v / 100 * b)}/mês` : ''));
    return `<label class="campo"><span class="rot">${rotulo} ${dica(o.dica || key)}${o.extraRot || ''}</span>
      <div class="dual"><input type="text" inputmode="decimal" data-k="${key}" data-un="${un}" data-base="${o.base || ''}" value="${h(vis)}" placeholder="${h(o.placeholder || '')}">
      ${o.base ? `<span class="un"><button type="button" class="${un === 'pct' ? 'on' : ''}" onclick="RT.unidade('${key}','pct')">%</button><button type="button" class="${un === 'rs' ? 'on' : ''}" onclick="RT.unidade('${key}','rs')">R$</button></span>` : '<span class="muted">%</span>'}</div>
      ${o.slider !== false ? `<input type="range" min="${o.min ?? 0}" max="${o.max ?? 100}" step="${o.step ?? 0.1}" value="${v ?? 0}" data-k="${key}" data-un="pct">` : ''}
      <span class="conv" id="conv_${key}">${conv}</span>${o.nota ? `<span class="conv">${o.nota}</span>` : ''}</label>`;
  }
  function campoR(key, rotulo, o = {}) {
    const v = S.form[key];
    return `<label class="campo"><span class="rot">${rotulo} ${dica(o.dica || key)}</span><input type="text" inputmode="decimal" data-k="${key}" data-un="rs-abs" value="${v === null || v === undefined ? '' : h(fmtN(v, 2))}" placeholder="${h(o.placeholder || 'R$')}"><span class="conv" id="conv_${key}">${o.nota || ''}</span></label>`;
  }
  RT.unidade = (key, un) => { S.unidades[key] = un; salvar(); renderForm(); };

  // ---------------- tela: formulário ----------------
  function renderForm() {
    const F = S.form;
    const empSel = `<select id="f_emp" onchange="RT.setEmpresa(this.value)"><option value="">Selecionar empresa</option>${S.empresas.map(e => `<option value="${e.id}" ${e.id === F.empresaId ? 'selected' : ''}>${h(e.nome)} — ${h(fmtCnpj(e.cnpj))}</option>`).join('')}</select>`;
    const cat = catalogo();
    const atvs = F.atividades.map((a, i) => {
      const arqK = (cat.find(c => c.id === a.tipoId) || {}).arq || (a.servico ? 'servicosGerais' : ((P.segmentos[F.segmento] || {}).arq || 'varejoGeral'));
      const arq = P.arquetipos[arqK] || {};
      return `<div class="ativ"><div class="grid g5">
        <label class="campo" style="grid-column:span 2"><span class="rot">${i === 0 ? 'Atividade principal' : 'Atividade ' + (i + 1)} ${dica('atividades')}</span><select onchange="RT.setAtiv(${i},'tipoId',this.value)">${['Comércio', 'Indústria', 'Serviços', 'Suas atividades'].map(g => { const l = cat.filter(c => c.grupo === g); return l.length ? `<optgroup label="${g}">${l.map(c => `<option value="${c.id}" ${c.id === a.tipoId ? 'selected' : ''}>${h(c.nome)}</option>`).join('')}</optgroup>` : ''; }).join('')}</select></label>
        <label class="campo"><span class="rot">Anexo ${dica('anexo')}</span><select onchange="RT.setAtiv(${i},'anexo',this.value)">${['I', 'II', 'III', 'IV', 'V'].map(x => `<option ${x === a.anexo ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
        <label class="campo"><span class="rot">% da receita</span><input type="text" inputmode="decimal" value="${h(fmtN(a.pct, 4))}" ${i === 0 && F.atividades.length > 1 ? 'disabled title="calculado: 100 − as demais"' : ''} onchange="RT.setAtiv(${i},'pct',this.value)"></label>
        <label class="campo"><span class="rot">Margem (Lucro Real) ${dica('margem')}</span><input type="text" inputmode="decimal" value="${h(fmtN(a.margemPct, 4))}" onchange="RT.setAtiv(${i},'margemPct',this.value)"><span class="conv">média do setor: ${fmtP((arq.margem || 0) * 100, 1)}</span></label>
        <label class="campo" style="grid-column:span 2"><span class="rot">Presunção de IRPJ/CSLL ${dica('presuncao')}</span><select onchange="RT.setAtiv(${i},'presKey',this.value)">${presOpcoes(a.anexo).map(k => { const p = P.presuncoes[k]; return `<option value="${k}" ${k === a.presKey ? 'selected' : ''}>${h(p.nome)}${k !== 'personalizada' ? ' — ' + fmtN(p.irpj * 100, 1) + '%/' + fmtN(p.csll * 100, 1) + '%' : ''}</option>`; }).join('')}</select></label>
        ${a.presKey === 'personalizada' ? `<label class="campo"><span class="rot">IRPJ %</span><input type="text" value="${h(fmtN(a.presIrpjPct, 3))}" onchange="RT.setAtiv(${i},'presIrpjPct',this.value)"></label><label class="campo"><span class="rot">CSLL %</span><input type="text" value="${h(fmtN(a.presCsllPct, 3))}" onchange="RT.setAtiv(${i},'presCsllPct',this.value)"></label>` : ''}
        ${a.servico ? `<label class="campo"><span class="rot">Redução IBS/CBS %</span><input type="text" value="${h(fmtN(a.reducaoPct ?? ((cat.find(c => c.id === a.tipoId) || {}).red ?? 0), 2))}" onchange="RT.setAtiv(${i},'reducaoPct',this.value)"></label>` : ''}
        <label class="campo"><span class="rot">Fator R ${dica('fatorR')}</span><span><input type="checkbox" ${a.sujeitaFatorR ? 'checked' : ''} onchange="RT.setAtiv(${i},'sujeitaFatorR',this.checked)"> sujeita ao Fator R</span></label>
        </div><div class="linha pequeno" style="margin-top:6px">${a.vedadaSimples ? '<span class="tag verm">vedada ao Simples</span>' : ''}${a.restaurante ? '<span class="tag lar">bar/restaurante</span>' : ''}<span class="esp"></span>${i > 0 ? `<button class="btn peq perigo" onclick="RT.remAtiv(${i})">Remover</button>` : ''}</div></div>`;
    }).join('');
    const comp = F.composicao || [];
    const somaComp = comp.reduce((s, l) => s + (+l.pctReceita || 0), 0);
    const cf = composicaoFinal(F); const tcf = cf.reduce((s, x) => s + x.pctReceita, 0) || 1;
    const redMed = cf.reduce((s, x) => s + x.pctReceita * x.reducaoPct, 0) / tcf;
    const seg = P.segmentos[F.segmento];
    const arqSeg = P.arquetipos[(seg || {}).arq || (F.atividades.find(a => a.servico) ? ((cat.find(c => c.id === F.atividades.find(a => a.servico).tipoId) || {}).arq || 'servicosGerais') : 'varejoGeral')] || {};
    const imp = S.importacao && S.importacao.res;
    $('app').innerHTML = `
    <div class="linha"><h1 style="margin-right:10px">${F.id ? 'Editar simulação' : 'Nova simulação'}</h1><span class="esp"></span><button class="btn" onclick="RT.resetForm()">Limpar</button><button class="btn" onclick="RT.salvarSim()">Salvar</button><button class="btn pri" onclick="RT.ir('resultado')">Ver resultado completo →</button></div>
    <div class="info">A simulação sempre compara os 4 regimes até 2033 e mede a economia frente ao regime atual. Todos os campos aceitam qualquer valor (sem degraus) — em % ou em R$, e o sistema converte.</div>
    <div class="split"><div>
    ${cnpjClienteHtml(F)}
    <div class="card"><div class="cab"><h2>Método de cálculo ${dica('metodo')}</h2></div><div class="corpo">
      <div class="seg"><button class="${F.modo === 'rapido' ? 'on' : ''}" onclick="RT.setF('modo','rapido',true)">⚡ Rápido (estimativas)</button><button class="${F.modo === 'detalhado' ? 'on' : ''}" onclick="RT.setF('modo','detalhado',true)">📄 Detalhado (planilhas)</button></div>
      <p class="muted pequeno">${F.modo === 'rapido' ? 'Estimativas por setor com valores padrão — todos editáveis nas seções abaixo.' : 'Suba as planilhas de notas/itens (NF-e, NFC-e). De preferência a de itens (produtos): ela traz CFOP e NCM. Funciona também só com a de notas.'}</p>
      ${F.modo === 'detalhado' ? painelImport() : ''}
    </div></div>
    <div class="card"><div class="cab"><h2>Empresa</h2></div><div class="corpo"><div class="grid g3">
      <label class="campo" style="grid-column:span 2"><span class="rot">Empresa (do seu cadastro) ${dica('empresa')} <button class="btn peq" type="button" onclick="RT.novaEmpresa(null,true)">＋ nova</button></span>${empSel}</label>
      <label class="campo"><span class="rot">Nome do cenário ${dica('cenario')}</span><input type="text" data-k="nomeCenario" data-un="txt" value="${h(F.nomeCenario)}"></label>
      <label class="campo"><span class="rot">Estado (UF) ${dica('uf')}</span><select onchange="RT.setF('uf',this.value)">${P.ufs.map(u => `<option ${u === F.uf ? 'selected' : ''}>${u}</option>`).join('')}</select></label>
      <label class="campo" style="grid-column:span 2"><span class="rot">Regime tributário atual ${dica('regimeAtual')}</span><div class="seg">${['simplesUnificado', 'lucroPresumido', 'lucroReal'].map(r => `<button class="${F.regimeAtual === r ? 'on' : ''}" onclick="RT.setF('regimeAtual','${r}',true)">${r === 'simplesUnificado' ? 'Simples Nacional' : REGN[r]}</button>`).join('')}</div></label>
      <label class="campo" style="grid-column:span 3"><span class="rot">Fator impeditivo ao Simples Nacional ${dica('impeditivo')}</span><div class="linha"><div class="seg"><button class="${!F.impeditivoSimples ? 'on' : ''}" onclick="RT.setF('impeditivoSimples',false,true)">Não</button><button class="${F.impeditivoSimples ? 'on' : ''}" onclick="RT.setF('impeditivoSimples',true,true)">Sim</button></div>
      ${F.impeditivoSimples ? ['Sócio com participação em outras empresas acima do limite', 'Pessoa jurídica no quadro societário', 'Faturamento acima do limite (R$ 4,8 mi)', 'Atividade vedada ao Simples'].map(m => `<label class="pequeno"><input type="checkbox" ${F.motivosImpeditivo.includes(m) ? 'checked' : ''} onchange="RT.toggleMotivo('${h(m)}')"> ${h(m)}</label>`).join('') : '<span class="muted pequeno">Com o impeditivo marcado, o Simples Nacional sai da comparação.</span>'}</div></label>
    </div></div></div>
    <div class="card"><div class="cab"><h2>Faturamento e atividade</h2></div><div class="corpo"><div class="grid g2">
      ${campoR('faturamentoMensal', 'Faturamento médio mensal', { dica: 'fat', nota: F.faturamentoMensal ? '= ' + fmtR(F.faturamentoMensal * 12) + '/ano' : 'obrigatório' })}
      ${campoR('rbt12', 'Faturamento últimos 12 meses — RBT12', { dica: 'rbt12', placeholder: F.faturamentoMensal ? fmtN(F.faturamentoMensal * 12) : 'R$', nota: rbtNota(F) })}
    </div></div></div>
    <div class="card"><div class="cab"><h2>Atividades e anexos</h2><button class="btn peq" onclick="RT.addAtiv()">＋ Adicionar atividade</button></div><div class="corpo">${ativInfoHtml(F)}${atvs}
      <p class="pequeno muted">A faixa do Simples é única (do RBT12 total); cada atividade usa a tabela e a partilha do próprio anexo — como na segregação do PGDAS-D. Para criar atividades próprias (anexo, presunção, redução, folha/margem/ICMS), use "Parâmetros e atividades".</p></div></div>
    <div class="card"><div class="cab"><h2>Clientes — quem toma crédito</h2></div><div class="corpo"><div class="grid g2">
      ${campoPct('vendasPjNormalPct', 'Vendas para empresas fora do Simples (PJ normal)', { dica: 'pjNormal', base: 'fat' })}
      ${campoPct('vendasPjSimplesPct', 'Vendas para empresas do Simples/MEI', { dica: 'pjSimples', base: 'fat' })}
    </div><p class="pequeno muted">Pessoas físicas e outros: ${fmtP(Math.max(0, 100 - (+F.vendasPjNormalPct || 0) - (+F.vendasPjSimplesPct || 0)), 2)}. Quanto mais clientes PJ que aproveitam crédito de IBS/CBS, mais vale recolher fora do DAS.</p></div></div>
    <div class="card"><div class="cab"><h2>Fornecedores e custos</h2></div><div class="corpo"><div class="grid g3">
      ${campoPct('comprasPct', 'Compras e insumos', { dica: 'compras', base: 'fat', max: 100 })}
      ${campoPct('outrasDespesasPct', 'Outras despesas que geram crédito', { dica: 'outras', base: 'fat', max: 50 })}
      ${campoPct('fornecedorNormalPct', 'Fornecedores fora do Simples', { dica: 'fornNormal', base: 'compras' })}
    </div>
      <div class="linha" style="margin-top:8px"><span class="rot pequeno"><b>Crédito das compras</b> ${dica('metodoCredito')}</span>
      <div class="seg"><button class="${F.metodoCredito !== 'ncm' ? 'on' : ''}" onclick="RT.setF('metodoCredito','padrao',true)">Padrão (1 − 0,8 × redução do mix)</button><button class="${F.metodoCredito === 'ncm' ? 'on' : ''}" onclick="RT.setF('metodoCredito','ncm',true)">Por NCM das compras</button></div>
      ${F.metodoCredito === 'ncm' ? `<label class="campo" style="width:200px"><span class="rot pequeno">Redução média das compras %</span><input type="text" data-k="reducaoComprasPct" data-un="pct" value="${h(fmtN(F.reducaoComprasPct, 3))}" placeholder="da planilha"></label>` : ''}</div>
      <p class="pequeno muted">Aluguel, energia, software e serviços tomados geram crédito integral — são comprados com a alíquota cheia, mesmo quando as suas vendas têm redução.</p></div></div>
    <div class="card"><div class="cab"><h2>Composição da receita ${dica('composicao')}</h2><span class="tag">Redução média aplicada (IBS/CBS): ${fmtP(redMed, 3)}</span></div><div class="corpo">
      ${F.atividades.length > 1 || F.atividades.some(x => x.restaurante) ? `<details style="margin-bottom:10px"><summary class="pequeno">Como a redução foi aplicada por atividade</summary><div class="scroll"><table><tr><th>Linha</th><th class="n">% da receita</th><th class="n">Redução</th></tr>${cf.map(x => `<tr><td>${h(x.descricao)}</td><td class="n">${fmtP(x.pctReceita, 2)}</td><td class="n">${fmtP(x.reducaoPct, 0)}</td></tr>`).join('')}</table></div><p class="pequeno muted">Bar/restaurante: redução de 40% do regime específico (LC 214/2025, art. 275). Com composição típica e atividades de setores diferentes, cada atividade usa a composição do próprio setor. Serviços usam a redução da própria atividade.</p></details>` : ''}
      <div class="grid g2"><label class="campo"><span class="rot">Segmento ${dica('segmento')}</span><select onchange="RT.aplicarSegmento(this.value)"><option value="">— selecione —</option>${Object.keys(P.segmentos).map(s => `<option ${s === F.segmento ? 'selected' : ''}>${h(s)}</option>`).join('')}</select></label>
      <label class="campo"><span class="rot">Origem da composição</span><div class="seg"><button class="${F.composicaoModo === 'segmento' ? 'on' : ''}" onclick="RT.setCompModo('segmento')">Típica do segmento</button><button class="${F.composicaoModo === 'ncm' ? 'on' : ''}" onclick="RT.setCompModo('ncm')" ${imp ? '' : 'disabled title="suba a planilha de itens"'}>Por NCM (planilha)</button><button class="${F.composicaoModo === 'manual' ? 'on' : ''}" onclick="RT.setCompModo('manual')">Manual</button></div></label></div>
      <div class="scroll" style="margin-top:8px;max-height:300px"><table><tr><th>Produto / categoria</th><th>NCM</th><th class="n">% da receita de mercadorias</th><th class="n">Redução IBS/CBS %</th><th></th></tr>
      ${comp.map((l, i) => `<tr><td><input type="text" value="${h(l.descricao)}" onchange="RT.setComp(${i},'descricao',this.value)"></td><td>${h(l.ncm || '')}${l.fonte ? `<span class="badge-src" title="${h(l.rotulo || '')}">${h(l.fonte)}</span>` : ''}</td><td class="n"><input type="text" style="width:100px;text-align:right" value="${h(fmtN(l.pctReceita, 4))}" onchange="RT.setComp(${i},'pctReceita',this.value)"></td><td class="n"><input list="redList" type="text" style="width:90px;text-align:right" value="${l.reducaoPct === null || l.reducaoPct === undefined ? '' : h(fmtN(l.reducaoPct, 2))}" placeholder="segmento" onchange="RT.setComp(${i},'reducaoPct',this.value)"></td><td><button class="btn peq perigo" onclick="RT.remComp(${i})">×</button></td></tr>`).join('')}
      <tr class="tot"><td>Total</td><td></td><td class="n ${Math.abs(somaComp - 100) > 0.01 ? 'erro' : ''}">${fmtP(somaComp, 3)}</td><td></td><td></td></tr></table></div>
      <datalist id="redList">${[0, 30, 40, 50, 60, 70, 80, 100].map(x => `<option value="${x}">`).join('')}</datalist>
      <div class="linha" style="margin-top:8px"><button class="btn peq" onclick="RT.addComp()">＋ linha</button><button class="btn peq" onclick="RT.normalizarComp()">Ajustar para 100%</button>${F.atividades.some(a => a.servico) ? '<span class="pequeno muted">Atividades de serviço entram com a redução da própria atividade.</span>' : ''}</div>
    </div></div>
    <div class="card"><div class="cab"><h2>Folha de pagamento ${dica('folha')}</h2></div><div class="corpo"><div class="grid g2">
      ${campoPct('folhaPct', 'Folha de pagamento sobre a receita', { dica: 'folha', base: 'fat', nota: `média do setor: ${fmtP((arqSeg.folha || 0) * 100, 1)} <a href="#" onclick="RT.setF('folhaPct',${(arqSeg.folha || 0) * 100},true);return false">usar média</a> · Fator R: ${fmtP(F.faturamentoMensal ? (+F.folhaPct || 0) / 100 * F.faturamentoMensal * 12 / (F.rbt12 || F.faturamentoMensal * 12) * 100 : 0, 2)}` })}
      ${campoPct('cppPct', 'CPP + RAT + terceiros (%)', { dica: 'cpp', max: 40 })}
    </div></div></div>
    <div class="card"><div class="cab"><h2>Premissas avançadas</h2><span class="muted pequeno">Opcional — todas as premissas são editáveis.</span></div><div class="corpo"><div class="grid g3">
      ${campoPct('icmsEfetivoPct', 'ICMS efetivo sobre a receita de mercadorias (%)', { dica: 'icms', base: 'fat', max: 25, nota: `<span class="badge-src">${F.icmsOrigem === 'apurado' ? 'apurado débito × crédito' : F.icmsOrigem === 'informado' ? 'informado' : 'média do segmento ' + fmtP((arqSeg.icms || 0) * 100, 1)}</span>${imp && imp.sugestao ? ` <a href="#" onclick="RT.usarIcmsApurado();return false">usar apurado das planilhas (${fmtP(imp.sugestao.icmsApuradoPct, 2)})</a>` : ''}` })}
      ${campoPct('antecipacaoIcmsPct', 'Antecipação de ICMS — compras de outras UFs (% da receita, só Simples)', { dica: 'antecipacao', base: 'fat', max: 10, nota: antecNota(F, imp) })}
      ${campoPct('issEfetivoPct', 'ISS sobre a receita de serviços (%)', { dica: 'iss', max: 5, placeholder: '5 (teto)', vazio: 'vazio = 5%, o teto da LC 116/2003' })}
      ${campoPct('ipiPct', 'IPI sobre a produção (%)', { dica: 'ipi', max: 30 })}
      ${campoPct('devolucoesPct', 'Devoluções de venda (% da receita)', { dica: 'devol', base: 'fat', max: 30 })}
      ${campoPct('exportacaoPct', 'Exportação (% do faturamento)', { dica: 'exportacao', base: 'fat' })}
      ${campoPct('pisCofinsEfetivoPct', 'PIS/COFINS efetivo hoje (%)', { dica: 'pisCofins', max: 10, placeholder: F.regimeAtual === 'lucroReal' ? '9,25 s/ (receita − compras)' : '3,65', slider: false })}
      ${campoR('cargaHojeInformada', 'Carga tributária atual (2026) — R$/mês', { dica: 'cargaHoje', placeholder: 'calculada' })}
      ${campoR('receitaIs', 'Imposto Seletivo — receita sujeita (R$/mês)', { dica: 'is' })}
      ${campoPct('aliquotaIsPct', 'Imposto Seletivo — alíquota (%)', { dica: 'is', max: 100, slider: false })}
    </div>
      <div class="linha" style="margin-top:8px">
        <label class="pequeno"><input type="checkbox" ${F.segregarIcmsSt ? 'checked' : ''} onchange="RT.setF('segregarIcmsSt',this.checked)"> Segregar ICMS-ST/benefício no DAS ${dica('segregar')}</label>
        <label class="pequeno"><input type="checkbox" ${F.icmsSobreReceita ? 'checked' : ''} onchange="RT.setF('icmsSobreReceita',this.checked)"> ICMS sobre a receita (RDA/carga fixa) ${dica('icmsReceita')}</label>
        <label class="pequeno"><input type="checkbox" ${F.industriaZfm ? 'checked' : ''} onchange="RT.setF('industriaZfm',this.checked)"> Indústria incentivada ZFM ${dica('zfm')}</label>
      </div></div></div>
    <div class="card"><div class="cab"><h2>Honorários por regime ${dica('honorarios')}</h2><span class="muted pequeno">Opcional — uso interno do escritório.</span></div><div class="corpo"><div class="grid g4">
      ${Object.keys(REGN).map(r => `<label class="campo"><span class="rot">${REGN[r]}</span><input type="text" inputmode="decimal" value="${F.honorarios[r] === null || F.honorarios[r] === undefined ? '' : h(fmtN(F.honorarios[r], 2))}" placeholder="R$/mês" onchange="RT.setHon('${r}',this.value)"></label>`).join('')}
    </div></div></div>
    <div class="card"><div class="cab"><h2>Alíquotas de referência e premissas do método ${dica('aliquotas')}</h2><div class="linha"><button class="btn peq" onclick="RT.presetAliq('padrao')">Padrão (29,8%)</button><button class="btn peq" onclick="RT.presetAliq('lc214')">Estimativa 26,5%</button><button class="btn peq" onclick="RT.presetAliq('pers')">Personalizada 27% (8,5+18,5)</button></div></div><div class="corpo">
      <table><tr><th>Ano</th>${P.anos.map(a => `<th class="n">${a}</th>`).join('')}</tr>
      <tr><td>CBS %</td>${P.anos.map(a => `<td class="n"><input type="text" style="width:70px;text-align:right" value="${h(fmtN(F.aliquotas[a].cbs * 100, 4))}" onchange="RT.setAliq(${a},'cbs',this.value)"></td>`).join('')}</tr>
      <tr><td>IBS %</td>${P.anos.map(a => `<td class="n"><input type="text" style="width:70px;text-align:right" value="${h(fmtN(F.aliquotas[a].ibs * 100, 4))}" onchange="RT.setAliq(${a},'ibs',this.value)"></td>`).join('')}</tr>
      <tr class="tot"><td>Total</td>${P.anos.map(a => `<td class="n">${fmtP((F.aliquotas[a].cbs + F.aliquotas[a].ibs) * 100, 2)}</td>`).join('')}</tr></table>
      <div class="grid g4" style="margin-top:10px">
        ${[['dasFornecedorSimples', 'DAS representativo do fornecedor do Simples (%)'], ['fatorCreditoMix', 'Fator do mix no crédito (0,8 = padrão)'], ['adicoesLucroReal', 'Adições líquidas no Lucro Real (% do LAIR)'], ['tetoComprasMaisDespesas', 'Teto compras + despesas (% receita)'], ['custoCapitalAa', 'Custo de capital (% a.a.) — split payment'], ['prazoRecebimentoDias', 'Prazo de recebimento (dias)'], ['metaMixReducao', 'Meta de redução do mix (%) — oportunidades'], ['metaFornecedores', 'Meta de fornecedores fora do Simples (%)']].map(([k, r]) => `<label class="campo"><span class="rot pequeno">${r}</span><input type="text" value="${h(fmtN(F.premissas[k], 4))}" onchange="RT.setPrem('${k}',this.value)"></label>`).join('')}
      </div></div></div>
    <div class="linha" style="margin-bottom:30px"><button class="btn" onclick="RT.salvarSim()">Salvar simulação</button><button class="btn pri" onclick="RT.ir('resultado')">Calcular comparativo de regimes 2027–2033 →</button></div>
    </div><div><div class="sticky" id="miniRes"></div></div></div>`;
    ligarInputs();
    renderMini();
    if (F.modo === 'detalhado') ligarDrop();
  }
  RT.renderForm = renderForm;
  function rbtNota(F) {
    if (!F.faturamentoMensal) return '';
    const rbt = F.rbt12 || F.faturamentoMensal * 12;
    const t = P.simples[(F.atividades[0] || {}).anexo || 'I'];
    const i = E.faixaSimples(t, rbt);
    if (i < 0) return '<span class="erro">acima do limite do Simples (R$ 4,8 mi)</span>';
    const a = E.aliqEfetiva(t, rbt);
    return `${i + 1}ª faixa do Anexo ${(F.atividades[0] || {}).anexo} · alíquota efetiva ${fmtP(a.aliq * 100, 3)}`;
  }

  function ligarInputs() {
    const app = $('app');
    app.querySelectorAll('input[data-k]').forEach(inp => {
      const ev = inp.type === 'range' ? 'input' : 'change';
      inp.addEventListener(ev, () => {
        const k = inp.dataset.k, un = inp.dataset.un;
        if (un === 'txt') { S.form[k] = inp.value; salvar(); return; }
        let v = num(inp.value);
        if (un === 'rs') { const b = base(inp.dataset.base); v = (v === null || !b) ? null : v / b * 100; }
        if (k === 'icmsEfetivoPct') S.form.icmsOrigem = 'informado';
        if (k === 'folhaPct') S.form.folhaOrigem = 'informado';
        S.form[k] = v;
        if (k === 'faturamentoMensal' || k === 'comprasPct') { salvar(); renderForm(); return; }
        salvar();
        if (inp.type === 'range') {
          const irm = app.querySelector(`input[type=text][data-k="${k}"]`);
          if (irm) irm.value = irm.dataset.un === 'rs' ? fmtN(v / 100 * base(irm.dataset.base), 2) : fmtN(v, 4);
        } else {
          const sl = app.querySelector(`input[type=range][data-k="${k}"]`); if (sl) sl.value = v ?? 0;
        }
        const conv = $('conv_' + k);
        if (conv && inp.dataset.base !== undefined) { const b = base(inp.dataset.base || 'fat'); const unA = S.unidades[k] || 'pct'; if (inp.dataset.base) conv.textContent = v === null ? '' : (unA === 'rs' ? '= ' + fmtP(v, 3) : '= ' + fmtR(v / 100 * b) + '/mês'); }
        renderMini();
      });
    });
  }

  RT.setF = (k, v, rerender) => { S.form[k] = v; if (k === 'uf') { if (recalcAntec(S.form)) rerender = true; } salvar(); if (rerender) renderForm(); else renderMini(); };
  RT.setEmpresa = id => { const e = S.empresas.find(x => x.id === id); S.form.empresaId = id || null; if (e) { S.form.uf = e.uf; S.form.regimeAtual = e.regimeAtual; if (e.segmento && (!S.form.segmento || S.form.composicaoModo === 'segmento')) aplicarSegmento(e.segmento, true); } salvar(); renderForm(); };
  RT.toggleMotivo = m => { const a = S.form.motivosImpeditivo; const i = a.indexOf(m); if (i >= 0) a.splice(i, 1); else a.push(m); salvar(); };
  RT.setHon = (r, v) => { S.form.honorarios[r] = num(v); salvar(); renderMini(); };
  RT.setAliq = (a, k, v) => { const x = num(v); S.form.aliquotas[a][k] = x === null ? 0 : x / 100; salvar(); renderForm(); };
  RT.setPrem = (k, v) => { S.form.premissas[k] = num(v); salvar(); renderMini(); };
  RT.presetAliq = t => {
    const A = clone(P.aliquotasPadrao);
    if (t === 'lc214') { const ibs = { 2027: 0.001, 2028: 0.001, 2029: 0.0177, 2030: 0.0354, 2031: 0.0531, 2032: 0.0708, 2033: 0.177 }; P.anos.forEach(a => { A[a] = { cbs: a <= 2028 ? 0.087 : 0.088, ibs: ibs[a] }; }); }
    if (t === 'pers') { P.anos.forEach(a => { A[a] = { cbs: a <= 2028 ? 0.084 : 0.085, ibs: P.aliquotasPadrao[a].ibs }; }); }
    S.form.aliquotas = A; salvar(); renderForm();
  };
  RT.resetForm = () => { if (!confirm('Limpar o formulário?')) return; const e = S.empresas.find(x => x.id === S.form.empresaId); S.form = novoForm(e); S.importacao = null; salvar(); renderForm(); };
  // atividades
  RT.addAtiv = () => { const F = S.form; F.ativManual = true; F.atividades.push({ uid: uid(), tipoId: 'serv_geral', nome: 'Demais serviços (beleza, manutenção, marketing…)', anexo: 'III', pct: 10, presKey: 'servicos', margemPct: 16, sujeitaFatorR: false, servico: true, restaurante: false, vedadaSimples: false, reducaoPct: null }); fecharPct(); salvar(); renderForm(); };
  RT.remAtiv = i => { S.form.ativManual = true; S.form.atividades.splice(i, 1); fecharPct(); salvar(); renderForm(); };
  function fecharPct() { const a = S.form.atividades; if (a.length === 1) { a[0].pct = 100; return; } const outros = a.slice(1).reduce((s, x) => s + (+x.pct || 0), 0); a[0].pct = Math.max(0, 100 - outros); }
  function aplicarTipo(a, v, i) {
      const c = catalogo().find(x => x.id === v); if (!c) return false;
      Object.assign(a, { tipoId: v, nome: c.nome, anexo: c.anexo, presKey: c.presKey, servico: !!c.servico, restaurante: !!c.restaurante, vedadaSimples: !!c.vedada, sujeitaFatorR: !!c.fatorR, reducaoPct: null });
      const arq = P.arquetipos[c.arq || (c.servico ? 'servicosGerais' : ((P.segmentos[S.form.segmento] || {}).arq || 'varejoGeral'))];
      if (c.margem !== undefined && c.margem !== null) a.margemPct = c.margem; else if (arq) a.margemPct = arq.margem * 100;
      if (i === 0 && arq) { if (S.form.folhaOrigem !== 'informado' && S.form.folhaOrigem !== 'planilha') S.form.folhaPct = (c.folha ?? arq.folha * 100); if (S.form.icmsOrigem === 'media') S.form.icmsEfetivoPct = (c.icms ?? arq.icms * 100); }
      if (c.restaurante && i === 0) { S.form.icmsSobreReceita = true; S.form.icmsEfetivoPct = (P.rdaPorUf[S.form.uf] || 0.032) * 100; S.form.segregarIcmsSt = false; if (!S.form.segmento || S.form.composicaoModo === 'segmento') aplicarSegmento('Bar / Restaurante / Lanchonete', true, true); }
      if (c.custom && c.red !== null && c.red !== undefined && !c.servico) { S.form.composicaoModo = 'manual'; S.form.composicao = [{ uid: uid(), descricao: c.nome, pctReceita: 100, reducaoPct: c.red }]; }
      if (c.segmento && !c.restaurante) { if (i === 0) aplicarSegmento(c.segmento, true, true); else { const aq = P.arquetipos[(P.segmentos[c.segmento] || {}).arq]; if (aq) a.margemPct = aq.margem * 100; } }
      return true;
  }
  RT.setAtiv = (i, k, v) => {
    const a = S.form.atividades[i]; S.form.ativManual = true;
    if (k === 'tipoId') { if (!aplicarTipo(a, v, i)) return; }
    else if (k === 'sujeitaFatorR') a[k] = !!v;
    else if (k === 'anexo') { a.anexo = v; if (!presOpcoes(v).includes(a.presKey)) a.presKey = presOpcoes(v)[0]; a.servico = ['III', 'IV', 'V'].includes(v) ? true : (a.tipoId === 'comercio' || a.tipoId === 'industria' || a.restaurante ? false : a.servico); }
    else if (k === 'presKey') a.presKey = v;
    else { a[k] = num(v); if (k === 'pct') fecharPct(); }
    salvar(); renderForm();
  };
  // composição
  function aplicarSegmento(seg, silencioso, daAtividade) {
    const F = S.form; F.segmento = seg;
    const a0 = F.atividades && F.atividades[0], t0 = tipoDoSegmento(seg);
    if (!daAtividade && a0 && t0 && !a0.servico && a0.tipoId !== 'combustivel' && a0.tipoId !== t0) {
      const c = catalogo().find(x => x.id === t0);
      if (c) Object.assign(a0, { tipoId: t0, nome: c.nome, anexo: c.anexo, presKey: c.presKey, restaurante: !!c.restaurante });
    }
    const s = P.segmentos[seg];
    if (F.composicaoModo !== 'ncm') { F.composicaoModo = 'segmento'; F.composicao = compSegmento(seg); }
    if (s) {
      const arq = P.arquetipos[s.arq];
      if (F.folhaOrigem !== 'informado' && F.folhaOrigem !== 'planilha') F.folhaPct = arq.folha * 100;
      if (F.icmsOrigem === 'media') F.icmsEfetivoPct = (s.restaurante ? (P.rdaPorUf[F.uf] || 0.032) : arq.icms) * 100;
      F.atividades.forEach(a => { if (!a.servico) a.margemPct = arq.margem * 100; });
      F.segregarIcmsSt = !s.restaurante; F.icmsSobreReceita = !!s.restaurante;
      if (s.isPct && !F.receitaIs) { /* sugestão de IS: deixa para o usuário */ }
    }
    if (!silencioso) { salvar(); renderForm(); }
  }
  RT.aplicarSegmento = s => aplicarSegmento(s, false);
  RT.setCompModo = m => {
    const F = S.form;
    if (m === 'segmento') { F.composicaoModo = 'segmento'; F.composicao = compSegmento(F.segmento); }
    else if (m === 'ncm') { if (!S.importacao || !S.importacao.res) { toast('Suba a planilha de itens primeiro.'); return; } aplicarComposicaoNcm(); }
    else F.composicaoModo = 'manual';
    salvar(); renderForm();
  };
  RT.setComp = (i, k, v) => { const l = S.form.composicao[i]; l[k] = k === 'descricao' ? v : num(v); if (S.form.composicaoModo !== 'ncm') S.form.composicaoModo = 'manual'; if (k === 'reducaoPct' && l.ncm) { if (l.reducaoPct === null) delete S.ncmManual[l.ncm]; else S.ncmManual[l.ncm] = l.reducaoPct; l.fonte = 'manual'; } salvar(); renderForm(); };
  RT.addComp = () => { S.form.composicao.push({ uid: uid(), descricao: 'Nova linha', pctReceita: 0, reducaoPct: 0 }); S.form.composicaoModo = S.form.composicaoModo === 'ncm' ? 'ncm' : 'manual'; salvar(); renderForm(); };
  RT.remComp = i => { S.form.composicao.splice(i, 1); salvar(); renderForm(); };
  RT.normalizarComp = () => { const c = S.form.composicao; const t = c.reduce((s, l) => s + (+l.pctReceita || 0), 0); if (t > 0) c.forEach(l => { l.pctReceita = (+l.pctReceita || 0) / t * 100; }); salvar(); renderForm(); };
  RT.usarIcmsApurado = () => { const s = S.importacao.res.sugestao; S.form.icmsEfetivoPct = s.icmsApuradoPct; S.form.icmsOrigem = 'apurado'; S.form.icmsSobreReceita = true; salvar(); renderForm(); toast('ICMS apurado por débito × crédito aplicado (sobre a receita).'); };

  // ---------------- mini resultado (ao vivo) ----------------
  function renderMini() {
    const el = $('miniRes'); if (!el) return;
    const r = calcular();
    if (!r) { el.innerHTML = '<div class="card"><div class="corpo vazio">Informe o faturamento médio mensal para ver o comparativo ao vivo.</div></div>'; return; }
    const rec = r.recomendacao, y = r.anos[2027];
    const regs = E.REG;
    el.innerHTML = `<div class="card"><div class="cab"><h2>Resultado ao vivo</h2><span class="tag ${rec.nivel === 'vale' ? 'verde' : rec.nivel === 'avaliar' ? 'lar' : 'cinza'}">${rec.nivel === 'vale' ? 'migrar' : rec.nivel === 'avaliar' ? 'avaliar' : rec.nivel === 'empate' ? 'empate técnico' : 'manter'}</span></div><div class="corpo">
      <div style="font-size:15px;margin-bottom:8px">${rec.melhorCalculado === rec.regimeAtual ? `Manter <b>${REGN[rec.regimeAtual]}</b>` : `Melhor: <b>${REGN[rec.melhorCalculado]}</b> · economia ${fmtP(rec.economiaTotalPercentual * 100, 1)} (média 2030–33)`}</div>
      <table class="mini-res"><tr><th>Regime</th><th class="n">2027</th><th class="n">Média 30–33</th><th class="n">2033</th></tr>
      ${regs.map(k => { const el2 = y[k].elegivel; const best = r.melhoresPorAno[0].menorCarga === k; return `<tr ${best ? 'style="background:#fafafa"' : ''}><td><span style="color:${REGC[k]}">●</span> ${REGN[k]}${k === rec.regimeAtual ? ' <span class="tag cinza">atual</span>' : ''}</td><td class="n">${el2 ? fmtR(y[k].total) : 'inelegível'}</td><td class="n">${el2 ? fmtR(r.resumo[k].media3033) : '—'}</td><td class="n">${el2 ? fmtR(r.anos[2033][k].total) : '—'}</td></tr>`; }).join('')}</table>
      <p class="pequeno muted" style="margin:8px 0 0">Hoje (2026): ${fmtR(r.cargaHoje.carga)}/mês · redução média do mix ${fmtP(r.norm.r * 100, 2)} · alíquota 2033 ${fmtP((r.norm.aliq[2033].cbs + r.norm.aliq[2033].ibs) * 100, 2)}</p>
      ${r.gatilhos.length ? `<p class="pequeno" style="margin:6px 0 0">💡 ${r.gatilhos.map(g => h(g.titulo) + ': −' + fmtR(g.economiaMensal) + '/mês').join(' · ')}</p>` : ''}
      <div class="linha" style="margin-top:10px"><button class="btn pri peq" onclick="RT.ir('resultado')">Resultado completo</button><button class="btn peq" onclick="RT.gerarLaudo(false)">Laudo</button><button class="btn peq" onclick="RT.gerarLaudo(true)">Relatório detalhado</button></div></div></div>`;
  }
  RT.renderMini = renderMini;
  // ---- antecipação: regra da UF (editável) recalculada sobre as compras interestaduais lidas
  const regraAntec = F => Object.assign(IMP.regraAntecipacao(F.uf), F.antecRegra || {});
  function recalcAntec(F) {
    const res = S.importacao && S.importacao.res; const it = res && res.acc && res.acc.icms && res.acc.icms.antecItens;
    if (!it || !(res.totais.compras > 0)) return false;
    const c = IMP.calcAntecipacao(it, regraAntec(F)); F.antecipacaoIcmsPct = Math.round(c.total / (res.totais.vendas || 1) * 100 * 1000) / 1000; res._antec = c;
    return true;
  }
  function antecNota(F, imp) {
    const g = regraAntec(F), sel = (k, ops) => `<select class="mini" onchange="RT.setAntecRegra('${k}',this.value)">${ops.map(([v, t]) => `<option value="${v}" ${String(g[k]) === String(v) ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
    const res = S.importacao && S.importacao.res, c = res && res._antec;
    return `<span class="badge-src">regra ${h(F.uf)}${F.antecRegra ? ' (ajustada por você)' : g.conferir ? ((P.antecipacaoUf || {})[F.uf] ? ' (conferir)' : ' (regra geral — conferir)') : ' (conferida)'}</span> <span class="pequeno">${h(g.fonte || '')}</span>
      <div class="linha pequeno" style="margin-top:4px;gap:6px">${sel('escopo', [['todas', 'todas as compras de outra UF'], ['importados', 'só importados (4%)'], ['nao', 'não cobra']])}${sel('base', [['fora', 'base por fora'], ['dentro', 'por dentro (base dupla)']])}${sel('dispensaFornSN', [['false', 'cobra de fornecedor do Simples'], ['true', 'dispensa fornecedor do Simples']])}${sel('difMin', [['0', 'sem limite'], ['0.06', 'dispensa se diferença ≤ 6%']])}${F.antecRegra ? '<a href="#" onclick="RT.setAntecRegra(null);return false">voltar à regra da UF</a>' : ''}</div>
      ${c ? `<span class="conv">calculado sobre ${fmtR(c.base / (res.nMeses || 1))}/mês de compras interestaduais elegíveis${c.total ? ' · importados (4%): ' + fmtP(c.imp / c.total * 100, 0) + ' do valor' : ''}</span>` : ''}`;
  }
  RT.setAntecRegra = (k, v) => {
    const F = S.form;
    if (k === null) F.antecRegra = null;
    else { F.antecRegra = F.antecRegra || {}; F.antecRegra[k] = k === 'dispensaFornSN' ? v === 'true' : k === 'difMin' ? +v : v; }
    recalcAntec(F); salvar(); renderForm();
  };
  // ---- CNPJ do cliente (primeiro campo da simulação)
  const cnpjOk = c => {
    c = String(c || '').replace(/\D/g, ''); if (c.length !== 14 || /^(\d)\1+$/.test(c)) return false;
    const dv = n => { let s = 0, p = n - 7; for (let i = 0; i < n; i++) { s += +c[i] * p--; if (p < 2) p = 9; } const r = s % 11; return r < 2 ? 0 : 11 - r; };
    return dv(12) === +c[12] && dv(13) === +c[13];
  };
  function cnpjClienteHtml(F) {
    const e = S.empresas.find(x => x.id === F.empresaId);
    return `<div class="card"><div class="cab"><h2>Cliente</h2></div><div class="corpo"><div class="grid g3">
      <label class="campo"><span class="rot">CNPJ do cliente</span><input type="text" id="f_cnpj" inputmode="numeric" placeholder="00.000.000/0000-00" value="${h(e ? fmtCnpj(e.cnpj) : '')}" onchange="RT.setCnpjCliente(this.value)"><span class="conv">obrigatório para ler as notas: identifica o que é venda e o que é compra</span></label>
      <div class="campo" style="grid-column:span 2"><span class="rot">Cadastro</span><div class="pequeno" style="padding-top:8px">${e ? `<b>${h(e.nome)}</b> · ${h(e.uf || F.uf)}${e.cnae ? ' · CNAE ' + h(fmtCnae(e.cnaeCod)) + ' ' + h(e.cnae) : ''}` : '<span class="muted">Digite o CNPJ: nome, UF, regime, segmento e atividade principal vêm do cadastro público.</span>'}</div></div>
    </div></div></div>`;
  }
  RT.setCnpjCliente = v => {
    const c = String(v || '').replace(/\D/g, '');
    if (!c) { S.form.empresaId = null; salvar(); renderForm(); return; }
    if (!cnpjOk(c)) { toast('CNPJ inválido — confira os dígitos.', 5000); return; }
    let e = S.empresas.find(x => x.cnpj === c);
    if (!e) {
      e = { id: uid(), nome: 'Empresa ' + fmtCnpj(c), cnpj: c, uf: S.form.uf, regimeAtual: S.form.regimeAtual, segmento: '' }; S.empresas.push(e);
      // integrado: cliente novo vai para o cadastro do Epiverso
      if (BR && BR.criarCliente) Promise.resolve(BR.criarCliente({ cnpj: c, nome: e.nome, uf: e.uf, regimeAtual: e.regimeAtual })).then(r => { if (r && r.id) { const old = e.id; e.id = String(r.id); if (S.form.empresaId === old) S.form.empresaId = e.id; e.doHost = true; salvar(); } }).catch(er => console.warn(er));
    }
    if (S.importacao && S.importacao.res && S.importacao.res.cnpjEmpresa !== c) S.importacao = null;
    RT.setEmpresa(e.id);
    completarCadastro(c);
  };

  // ---------------- importação de planilhas ----------------
  function painelImport() {
    const I = S.importacao;
    const empI = S.empresas.find(e => e.id === S.form.empresaId);
    if (!empI) return `<div class="aviso">Informe o <b>CNPJ do cliente</b> no início da página antes de subir as notas — é por ele que o sistema separa vendas (emitidas pelo cliente) de compras (recebidas pelo cliente).</div>`;
    let html = `<div class="drop" id="drop"><b>Arraste as planilhas ou os XMLs aqui</b> ou clique para escolher<br><span class="muted pequeno">Planilhas .xlsx/.csv ("Itens das notas", de preferência, e/ou "Notas") ou XMLs de NF-e/NFC-e — soltos ou em .zip (inclusive zip dentro de zip). Mande vendas <b>e</b> compras na mesma leva. Canceladas e notas repetidas entre arquivos são removidas. Notas de ${h(fmtCnpj(empI.cnpj))}.</span><input type="file" id="arqs" multiple accept=".xlsx,.csv,.txt,.xml,.zip" style="display:none"></div>`;
    html += `<div class="linha" style="margin-top:8px"><button class="btn peq" onclick="RT.modeloPadrao()">Baixar planilha padrão (modelo)</button>${I && I.res ? '<button class="btn peq" onclick="RT.exportarPadrao()">Exportar estes dados na planilha padrão</button>' : ''}<span class="pequeno muted">Para empresas de estados que não exportam as planilhas de DFe neste formato: preencha a planilha padrão (uma linha por item de nota) e suba aqui.</span></div>`;
    if (I && I.carregando) html += `<div style="margin-top:10px" id="impProg">${I.msg || 'Lendo…'}<div class="prog"><i style="width:${(I.prog || 0) * 100}%"></i></div></div>`;
    if (I && I.res) html += resumoImportHtml(I.res);
    else if (I && I.resumoSalvo) html += `<div class="info">Simulação salva com dados de planilhas: ${h(I.resumoSalvo.texto || '')}. Para reprocessar, suba as planilhas de novo.</div>`;
    return html;
  }
  function ligarDrop() {
    const d = $('drop'), f = $('arqs'); if (!d) return;
    d.onclick = () => f.click();
    f.onchange = () => importar([...f.files]);
    d.ondragover = e => { e.preventDefault(); d.classList.add('over'); };
    d.ondragleave = () => d.classList.remove('over');
    d.ondrop = e => { e.preventDefault(); d.classList.remove('over'); importar([...e.dataTransfer.files]); };
  }
  async function importar(files) {
    if (!files.length) return;
    if (!('DecompressionStream' in window)) { toast('Este navegador não suporta leitura de XLSX. Use Chrome/Edge atualizados.'); return; }
    const emp = S.empresas.find(e => e.id === S.form.empresaId);
    if (!emp) { toast('Informe primeiro o CNPJ do cliente, no início da página.', 6000); const c = $('f_cnpj'); if (c) c.focus(); return; }
    S.importacao = { carregando: true, prog: 0, msg: 'Lendo arquivos…', files };
    renderForm();
    const t0 = performance.now();
    try {
      const res = await IMP.analisar(files, {
        cnpjEmpresa: emp && emp.cnpj, manualNcm: S.ncmManual, atividades: G.RTCClass ? G.RTCClass.atividadesDoSegmento(S.form.segmento) : [], aliqInterna: P.aliquotaInternaIcms[S.form.uf] || 0.17,
        onProgress: (i, n, p, nome) => { const el = $('impProg'); if (el) el.innerHTML = `Lendo ${i + 1}/${n}: ${h(nome)} — ${Math.round(p * 100)}%<div class="prog"><i style="width:${((i + p) / n) * 100}%"></i></div>`; }
      });
      res.tempo = (performance.now() - t0) / 1000;
      const doCliente = res.raw.itensRows.some(r => r.emit === emp.cnpj || r.dest === emp.cnpj) || res.raw.notasRows.some(r => r.emit === emp.cnpj || r.dest === emp.cnpj);
      if (!doCliente) {
        const outro = Object.entries(res.raw.contEmit).sort((a, b) => b[1] - a[1])[0];
        S.importacao = null; renderForm();
        toast(`Nenhuma nota destes arquivos é do CNPJ ${fmtCnpj(emp.cnpj)}${outro ? ` — o emitente mais frequente é ${fmtCnpj(outro[0])}` : ''}. Confira o CNPJ do cliente.`, 10000);
        return;
      }
      S.importacao = { res, files };
      aplicarImportacao(true);
      toast(`Planilhas lidas em ${res.tempo.toFixed(1)} s — campos preenchidos com os dados apurados.`, 5000);
      await completarRegimes();
    } catch (e) { console.error(e); S.importacao = null; toast('Erro ao ler: ' + e.message, 6000); renderForm(); }
  }
  RT.importar = importar;
  RT.modeloPadrao = () => {
    const c = IMP.PADRAO_COLS.map(k => ({ v: IMP.PADRAO[k], s: 'cab' }));
    const ex = [
      ['42261107404471000104650010000000011000000010', '2026-08-03', 'S', 'Autorizado', '65', '07404471000104', 'S', '', '5102', '806417', 'DIPIRONA 500MG 10CPR', '30049099', '', 12.9, 0, '', '', ''],
      ['42261182873068000140550010304502781998115201', '2026-08-02', 'S', 'Autorizado', '55', '82873068000140', 'N', '07404471000104', '6102', '7891', 'FRALDA INFANTIL G 30UN', '96190000', '', 1250.5, 10, 150.06, '200', '200035'],
      ['42261107404471000104550010000000021000000020', '2026-08-15', 'E', 'Autorizado', '55', '07404471000104', 'S', '12345678901', '1202', '806417', 'DIPIRONA 500MG 10CPR', '30049099', '', 12.9, 0, '', '', '']
    ];
    const notas = [[{ v: 'Como preencher', s: 'titulo' }], ['Uma linha por item de nota (NF-e, NFC-e). Vendas: emitente = CNPJ da empresa, Tipo S. Compras: destinatário = CNPJ da empresa, Tipo S (saída do fornecedor).'], ['Devolução de venda: nota de entrada (Tipo E) emitida pela empresa com CFOP 1202/2202. Canceladas: Situação = Cancelado (são ignoradas).'], ['Datas: AAAA-MM-DD ou DD/MM/AAAA. CNPJ/NCM só números. Emitente no Simples: S ou N (se vazio, o sistema consulta o CNPJ).'], ['Valor total do item = valor do produto (sem ICMS-ST e IPI). Desconto é subtraído. CST/cClassTrib são opcionais.']];
    RT.baixar(G.RTXlsxWriter.gerar([{ nome: 'Itens', linhas: [c].concat(ex), larguras: [46, 12, 9, 11, 10, 18, 12, 18, 7, 14, 40, 11, 8, 14, 10, 12, 10, 10] }, { nome: 'Instruções', linhas: notas, larguras: [140] }]), 'planilha-padrao-notas.xlsx');
  };
  RT.exportarPadrao = () => {
    const res = S.importacao && S.importacao.res; if (!res) return;
    const linhas = IMP.linhasPadrao(res.raw); linhas[0] = linhas[0].map(v => ({ v, s: 'cab' }));
    RT.baixar(G.RTXlsxWriter.gerar([{ nome: 'Itens', linhas, larguras: [46, 12, 9, 11, 10, 18, 12, 18, 7, 14, 40, 11, 8, 14, 10, 12, 10, 10] }]), `planilha-padrao-${res.cnpjEmpresa || 'empresa'}.xlsx`);
  };
  function resumoImportacao(res) {
    return { texto: `${res.arquivos.length} arquivo(s), ${res.nMeses} meses (${res.meses[0] || ''} a ${res.meses[res.meses.length - 1] || ''}), faturamento ${fmtR(res.totais.vendas)}`, cnpj: res.cnpjEmpresa, meses: res.meses, totais: res.totais, porClasse: res.acc.porClasse, porMes: res.acc.porMes, sugestao: res.sugestao, fornecedores: res.fornecedores, clientes: res.clientes, canceladas: res.acc.canceladas, composicaoTop: res.composicao.linhas.slice(0, 60).map(l => ({ ncm: l.ncm, descricao: l.descricao, receita: l.receita, pctReceita: l.pctReceita, reducaoPct: l.reducaoPct, fonte: l.fonte })) };
  }
  RT.resumoImportacao = resumoImportacao;
  function resumoImportHtml(res) {
    const t = res.totais, sg = res.sugestao, C = res.acc.porClasse;
    const classes = Object.entries(C).sort((a, b) => b[1].valor - a[1].valor);
    const incl = k => ['venda', 'venda_exp', 'servico'].includes(k) ? '<span class="tag verde">faturamento</span>' : k === 'devolVenda' ? '<span class="tag lar">deduz</span>' : ['compra', 'bonifRec', 'importacao'].includes(k) ? '<span class="tag">compras</span>' : k === 'servTomado' ? '<span class="tag">despesa creditável</span>' : k === 'devolCompra' ? '<span class="tag lar">reduz compras</span>' : '<span class="tag cinza">excluído</span>';
    const cfops = Object.values(res.acc.porCfop).sort((a, b) => b.valor - a.valor);
    const fornTot = res.fornecedores.normal + res.fornecedores.simples + res.fornecedores.desconhecido;
    const nF = Object.keys(res.acc.fornecedores).length, nFd = Object.values(res.acc.fornecedores).filter(f => f.sn === null).length;
    const nC = Object.keys(res.acc.clientes).length, nCd = Object.values(res.acc.clientes).filter(f => f.sn === null).length;
    const comp = res.composicao.linhas;
    const buckets = {}; comp.forEach(l => { const k = l.reducaoPct === null ? 'segmento' : String(l.reducaoPct); buckets[k] = (buckets[k] || 0) + l.pctReceita; });
    const meses = res.meses;
    return `<div class="sucesso" style="margin-top:12px"><b>Planilhas analisadas</b> em ${(res.tempo || 0).toFixed(1)} s — empresa <b>${h(fmtCnpj(res.cnpjEmpresa))}</b> · ${res.nMeses} meses com vendas (${h(meses[0] || '')} a ${h(meses[meses.length - 1] || '')}).
      <div class="linha" style="margin-top:6px"><button class="btn peq" onclick="RT.aplicarImport()">↺ Reaplicar dados das planilhas</button><button class="btn peq" onclick="RT.consultarRegimes()">🔎 Consultar regime na base de CNPJ (${nFd + nCd} sem regime)</button><span id="cnpjProg" class="pequeno"></span></div>
      <p class="pequeno" style="margin:6px 0 0">Preenchido automaticamente: faturamento, RBT12, devoluções, exportação, compras, despesas creditáveis, fornecedores fora/dentro do Simples, vendas para PJ fora/dentro do Simples, composição da receita por NCM e atividades (revenda, produção própria e serviço pelo CFOP; atividade principal pelo CNAE). Folha, margem e ICMS efetivo não vêm nas notas — revise abaixo.</p></div>
      <div class="linha" style="margin-top:10px"><label class="campo" style="width:260px"><span class="rot">Período base ${dica('competencia')}</span><select onchange="RT.reagregar('competencia',this.value)"><option value="">Média de todos os meses (${Object.keys(res.acc.porMes).filter(m => res.acc.porMes[m].vendas > 0).length})</option>${Object.keys(res.acc.porMes).filter(m => res.acc.porMes[m].vendas > 0).sort().reverse().map(m => `<option value="${m}" ${res.competencia === m ? 'selected' : ''}>Só a competência ${m}</option>`).join('')}</select></label>
      <label class="campo"><span class="rot">Compras consideradas ${dica('comprasMetodo')}</span><div class="seg"><button class="${res.comprasMetodo !== 'liquido' ? 'on' : ''}" onclick="RT.reagregar('comprasMetodo','padrao')">Padrão</button><button class="${res.comprasMetodo === 'liquido' ? 'on' : ''}" onclick="RT.reagregar('comprasMetodo','liquido')">Líquidas de devoluções</button></div></label></div>
      <div class="grid g4" style="margin-top:10px">
        <div class="kpi"><small>Faturamento (${res.competencia ? res.competencia : 'período'})</small><b>${fmtR(t.vendas)}</b><span>média ${fmtR(res.faturamentoMensal)}/mês</span></div>
        <div class="kpi"><small>RBT12</small><b>${fmtR(res.rbt12)}</b><span>vendas − devoluções, ${res.rbt12Meses >= 12 ? '12 meses' : res.rbt12Meses + ' meses anualizados'}</span></div>
        <div class="kpi"><small>Compras consideradas</small><b>${fmtR(t.comprasLiq)}</b><span>${fmtP(sg.comprasPct, 2)} da receita</span></div>
        <div class="kpi"><small>Canceladas removidas</small><b>${res.acc.canceladas.linhas + res.acc.canceladas.qtd}</b><span>${fmtR(res.acc.canceladas.valor)} · não realizadas: ${res.acc.naoRealizadas.qtd}</span></div>
      </div>
      <h3>Arquivos — o que é venda e o que é compra</h3>
      <table><tr><th>Arquivo</th><th>Tipo</th><th class="n">Linhas</th><th class="n">Canceladas</th><th class="n">Duplicadas</th><th>Papel identificado</th></tr>
      ${res.arquivos.map((a, i) => { const pap = papelArquivo(res, i); return `<tr><td>${h(a.nome)}${a.erro ? `<br><span class="erro">${h(a.erro)}</span>` : ''}</td><td>${a.tipo === 'itens' ? 'Itens (CFOP/NCM)' : a.tipo === 'notas' ? 'Notas (resumo)' : a.tipo === 'xml' ? 'XML NF-e/NFC-e (' + fmtN(a.xmls || 0, 0) + ' notas)' + (a.aviso ? `<br><span class="erro">${h(a.aviso)}</span>` : '') : 'não reconhecido'}</td><td class="n">${fmtN(a.linhas, 0)}</td><td class="n">${fmtN(a.canceladas, 0)}</td><td class="n">${fmtN(a.duplicadas, 0)}</td><td>${pap}</td></tr>`; }).join('')}</table>
      <h3>Classificação (por CFOP nos itens; por emitente/destinatário nas notas)</h3>
      <table><tr><th>Classe</th><th class="n">Valor</th><th class="n">Linhas</th><th>Tratamento</th></tr>${classes.map(([k, x]) => `<tr><td>${h(x.rotulo)}</td><td class="n">${fmtR(x.valor)}</td><td class="n">${fmtN(x.qtd, 0)}</td><td>${incl(k)}</td></tr>`).join('')}</table>
      <details style="margin-top:6px"><summary class="pequeno">Ver por CFOP (${cfops.length})</summary><div class="scroll"><table><tr><th>CFOP</th><th>Classe</th><th class="n">Valor</th><th class="n">Linhas</th></tr>${cfops.map(c => `<tr><td>${h(c.cfop)}</td><td>${h(c.rotulo)}</td><td class="n">${fmtR(c.valor)}</td><td class="n">${fmtN(c.qtd, 0)}</td></tr>`).join('')}</table></div></details>
      <details><summary class="pequeno">Ver mês a mês</summary><div class="scroll"><table><tr><th>Mês</th><th class="n">Vendas</th><th class="n">Devoluções</th><th class="n">Compras</th><th class="n">Devol. compras</th><th class="n">Excluídos</th></tr>${Object.keys(res.acc.porMes).sort().map(m => { const x = res.acc.porMes[m]; return `<tr><td>${h(m)}</td><td class="n">${fmtR(x.vendas)}</td><td class="n">${fmtR(x.devolucoes)}</td><td class="n">${fmtR(x.compras)}</td><td class="n">${fmtR(x.devolCompras)}</td><td class="n">${fmtR(x.outrosExcluidos)}</td></tr>`; }).join('')}</table></div></details>
      <div class="grid g2" style="margin-top:10px">
        <div><h3>Fornecedores (${nF})</h3>${barraHtml([['Fora do Simples', res.fornecedores.normal, '#0a0a0a'], ['Do Simples/MEI', res.fornecedores.simples, '#a1a1aa'], ['Sem regime identificado', res.fornecedores.desconhecido, '#e4e4e7']], fornTot)}
          <details><summary class="pequeno">Ver fornecedores</summary><div class="scroll"><table><tr><th>CNPJ</th><th>Nome</th><th class="n">Compras</th><th>Regime</th></tr>${Object.entries(res.acc.fornecedores).sort((a, b) => b[1].valor - a[1].valor).map(([c, f]) => `<tr><td>${h(fmtCnpj(c))}</td><td>${h(f.nome || '')}</td><td class="n">${fmtR(f.valor)}</td><td>${f.sn === true ? '<span class="tag lar">Simples</span>' : f.sn === false ? '<span class="tag">Normal</span>' : '<span class="tag cinza">?</span>'}</td></tr>`).join('')}</table></div></details></div>
        <div><h3>Clientes PJ (${nC})</h3>${barraHtml([['PJ fora do Simples', res.clientes.pjNormal, '#0a0a0a'], ['PJ do Simples/MEI', res.clientes.pjSimples, '#a1a1aa'], ['PJ sem regime', res.clientes.pjDesconhecido, '#e4e4e7'], ['Pessoa física / consumidor', Math.max(0, t.vendas - res.clientes.pjNormal - res.clientes.pjSimples - res.clientes.pjDesconhecido), '#e4e4e7']], t.vendas)}
          <p class="pequeno muted">NFC-e: ${fmtR(res.acc.modelos.nfce.total)} · NF-e: ${fmtR(res.acc.modelos.nfe.total)}</p></div>
      </div>
      <h3>Composição por NCM (${comp.length} NCMs vendidos)</h3>
      <div class="legenda">${Object.entries(buckets).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<span style="--c:${k === '100' ? '#16a34a' : k === '0' ? '#ef4444' : k === 'segmento' ? '#e4e4e7' : '#0a0a0a'}">${k === 'segmento' ? 'pela composição do segmento' : k === '100' ? 'alíquota zero' : k === '0' ? 'alíquota cheia' : 'redução ' + k + '%'}: ${fmtP(v, 2)}</span>`).join('')}</div>
      <p class="pequeno muted">Redução média da receita: <b>${fmtP(comp.reduce((s, l) => s + l.pctReceita * (l.reducaoPct ?? 0), 0) / 100, 3)}</b> · Redução média das compras (por NCM): ${res.composicao.reducaoComprasPct === null ? '—' : fmtP(res.composicao.reducaoComprasPct, 2)} · ICMS débito × crédito (regime normal, estimado): ${fmtP(sg.icmsApuradoPct, 2)} da receita.</p>
      ${res.acc.icms && res.acc.icms.ufEmpresa ? (() => { const I = res.acc.icms, v = res.totais.vendas || 1, q = x => fmtP(x / v * 100, 2); return `<p class="pequeno muted">ICMS por item (UF ${h(I.ufEmpresa)}): débito pela alíquota que os fornecedores praticam no NCM ${q(I.debitoPerfil)} · pela alíquota padrão da UF ${q(I.debitoModal)} · destacado nas notas ${q(I.debitoNota)} · outra UF para contribuinte ${q(I.debitoInterContrib)} e não contribuinte ${q(I.debitoInterNaoContrib)} · crédito das compras ${q(I.creditoCompras)} · vendas com ST ${q(I.vendasST)} (${q(I.stInferido)} reconhecidas pelas compras do NCM). ${I.ncmPerfil} NCMs com perfil pelas compras. Antecipação nas compras de outras UFs: ${q(I.antecipacao)} da receita.</p>`; })() : ''}
      <details><summary class="pequeno">Ver NCMs (edite a redução de cada um na seção "Composição da receita" depois de aplicar)</summary><div class="scroll"><table><tr><th>NCM</th><th>Descrição</th><th class="n">Receita</th><th class="n">%</th><th class="n">Redução</th><th>Fonte</th></tr>${comp.slice(0, 400).map(l => `<tr><td>${h(l.ncm)}</td><td>${h(l.descricao)}</td><td class="n">${fmtR(l.receita)}</td><td class="n">${fmtP(l.pctReceita, 3)}</td><td class="n">${l.reducaoPct === null ? 'segmento' : fmtP(l.reducaoPct, 0)}</td><td><span class="badge-src" title="${h(l.rotulo)}">${h(l.fonte)}</span></td></tr>`).join('')}</table></div></details>`;
  }
  function papelArquivo(res, i) {
    const a = res.arquivos[i];
    if (a.tipo === 'desconhecido') return '<span class="tag cinza">não reconhecido</span>';
    const pa = res.acc.porArquivo[i] || {};
    const v = (pa.venda || 0) + (pa.venda_exp || 0) + (pa.servico || 0), c = (pa.compra || 0) + (pa.bonifRec || 0) + (pa.importacao || 0);
    const tot = Object.values(pa).reduce((s, x) => s + x, 0);
    if (!tot) return '<span class="muted">sem linhas válidas' + (a.tipo === 'notas' ? ' (notas já cobertas pela planilha de itens)' : '') + '</span>';
    const outros = tot - v - c;
    const tag = v >= c ? '<span class="tag verde">VENDAS (saídas)</span>' : '<span class="tag">COMPRAS (entradas)</span>';
    return `${tag} <span class="pequeno muted">vendas ${fmtR(v)} · compras ${fmtR(c)}${outros > 0.01 ? ' · outros ' + fmtR(outros) : ''}</span>`;
  }
  RT.reagregar = (k, v) => {
    const I = S.importacao; if (!I || !I.res) return;
    const o = Object.assign({}, I.res.opts, { [k]: v, manualNcm: S.ncmManual });
    const t = I.res.tempo; I.res = IMP.agregar(I.res.raw, o); I.res.tempo = t; aplicarImportacao(true);
  };
  function barraHtml(itens, tot) {
    tot = tot || 1;
    return `<div class="barra">${itens.map(([, v, c]) => `<i style="width:${Math.max(0, v / tot * 100)}%;background:${c}"></i>`).join('')}</div><div class="legenda">${itens.map(([n, v, c]) => `<span style="--c:${c}">${h(n)} ${fmtP(v / tot * 100, 2)}</span>`).join('')}</div>`;
  }
  RT.barraHtml = barraHtml;
  RT.consultarRegimes = async () => {
    const res = S.importacao && S.importacao.res; if (!res) return;
    const lista = Object.entries(res.acc.fornecedores).filter(([, f]) => f.sn === null).map(([c]) => c).concat(Object.entries(res.acc.clientes).filter(([, f]) => f.sn === null).map(([c]) => c));
    if (!lista.length) { toast('Todos os fornecedores e clientes já têm regime identificado.'); return; }
    await completarRegimes(true);
  };
  // consulta nas APIs públicas de CNPJ os fornecedores/clientes sem regime na planilha e reaplica os percentuais
  async function completarRegimes(forcar) {
    const res = S.importacao && S.importacao.res; if (!res) return;
    const lista = Object.entries(res.acc.fornecedores).filter(([, f]) => f.sn === null).map(([c]) => c).concat(Object.entries(res.acc.clientes).filter(([, f]) => f.sn === null).map(([c]) => c));
    if (!lista.length) { if (forcar) toast('Todos os fornecedores e clientes já têm regime identificado.'); return; }
    if (S.config.consultaCnpjAuto === false && !forcar) return;
    toast(`Consultando o regime de ${lista.length} fornecedor(es)/cliente(s) na base pública de CNPJ…`, 4000);
    const el = $('cnpjProg');
    try {
      await CN.consultarLote(lista, { onProgress: (f, n) => { const e2 = $('cnpjProg'); if (e2) e2.textContent = `Consultando CNPJ ${f}/${n}…`; } });
    } catch (e) { console.warn(e); }
    if (!S.importacao || S.importacao.res !== res) return; // outra importação começou
    S.importacao.res = await reprocessarRegimes(res);
    aplicarImportacao(true, true);
    const r2 = S.importacao.res, falta = Object.values(r2.acc.fornecedores).filter(f => f.sn === null).length + Object.values(r2.acc.clientes).filter(f => f.sn === null).length;
    toast(falta ? `Regimes atualizados; ${falta} CNPJ(s) sem resposta das APIs (contados como fora do Simples).` : 'Regimes de fornecedores e clientes identificados e aplicados.', 5000);
  }
  RT.completarRegimes = completarRegimes;
  async function reprocessarRegimes(res) {
    let compN = 0, compS = 0, compD = 0;
    for (const [c, f] of Object.entries(res.acc.fornecedores)) { if (f.sn === null) { const x = CN.doCache(c); if (x && x.ok) { f.sn = x.simples || x.mei; f.nome = f.nome || x.nome; } } if (f.sn === true) compS += f.valor; else if (f.sn === false) compN += f.valor; else compD += f.valor; }
    let pjN = 0, pjS = 0, pjD = 0;
    for (const [c, x] of Object.entries(res.acc.clientes)) { const k = CN.doCache(c); if (k && k.ok) { x.sn = k.simples || k.mei; x.nome = x.nome || k.nome; } if (x.sn === true) pjS += x.valor; else if (x.sn === false) pjN += x.valor; else pjD += x.valor; }
    res.fornecedores = { normal: compN, simples: compS, desconhecido: compD };
    res.clientes = { pjNormal: pjN, pjSimples: pjS, pjDesconhecido: pjD };
    res.sugestao = IMP.sugerir(res, {});
    return res;
  }
  function aplicarComposicaoNcm() {
    const res = S.importacao.res; const F = S.form;
    res.composicao = IMP.montarComposicao(res, S.ncmManual, (res.opts || {}).atividades);
    const top = res.composicao.linhas;
    F.composicao = top.map(l => ({ uid: uid(), descricao: l.descricao || l.ncm, ncm: l.semItens ? null : l.ncm, pctReceita: l.pctReceita, reducaoPct: l.reducaoPct, fonte: l.fonte, rotulo: l.rotulo }));
    F.composicaoModo = 'ncm';
    F.reducaoComprasPct = res.composicao.reducaoComprasPct;
  }
  RT.aplicarImport = () => { aplicarImportacao(false); };
  // segmento a partir da descrição do CNAE principal (cadastro público do CNPJ)
  const CNAE_SEG = [
    [/fabrica[çc][aã]o de (produtos )?farmac|medicamentos para uso humano/, 'Indústria farmacêutica'],
    [/fabrica[çc][aã]o de (cosm|perfum|produtos de higiene|sab[õo]es)/, 'Indústria de cosméticos / higiene'],
    [/fabrica[çc][aã]o de (bebidas|refrigerantes|cervej|sucos)/, 'Indústria de bebidas'],
    [/fabrica[çc][aã]o de (produtos alimen|latic|massas|biscoit|p[ãa]es|produtos de panifica|panifica)|abate|frigor[ií]fico|torrefa/, 'Indústria de alimentos'],
    [/fabrica[çc][aã]o|confec[çc][aã]o de|ind[uú]stria/, 'Indústria em geral (sem redução)'],
    [/com manipula[çc][aã]o|farm[áa]cia de manipula/, 'Farmácia de manipulação'],
    [/farmac|drogar|medicamentos/, 'Farmácia / Drogaria'],
    [/hipermercado|supermercado/, 'Supermercado / Hipermercado'],
    [/minimercado|mercearia|armaz[ée]m/, 'Mercado de vizinhança / Mercearia'],
    [/conveni[êe]ncia/, 'Loja de conveniência'],
    [/a[çc]ougue|carnes/, 'Açougue / Casa de carnes'],
    [/peixe|pescado/, 'Peixaria'],
    [/hortifrut|frutas|verduras|legumes/, 'Hortifrúti / Sacolão / Quitanda'],
    [/padaria|confeitaria/, 'Padaria / Confeitaria'],
    [/produtos naturais|alimentos naturais|emp[óo]rio/, 'Produtos naturais / Empório'],
    [/atacad.*(aliment|mercadorias em geral)|distribui.*aliment/, 'Distribuidora / Atacado de alimentos'],
    [/restaurante|lanchonete|bares|\bbar\b|alimenta[çc][aã]o/, 'Bar / Restaurante / Lanchonete'],
    [/m[ée]dico|hospitalar|ortop[ée]d/, 'Produtos médico-hospitalares'],
    [/animais dom[ée]sticos|pet ?shop|ra[çc][õo]es/, 'Pet shop'],
    [/agropecu|insumos agr|defensivos|fertiliz|sementes/, 'Agropecuária / Casa agropecuária'],
    [/materia(l|is) de constru|ferragens|madeira|tintas|materiais hidr|materiais el[ée]tricos/, 'Material de construção'],
    [/vestu[áa]rio|cal[çc]ados|roupas|artigos do vestu/, 'Vestuário / Moda / Calçados'],
    [/pe[çc]as e acess[óo]rios para ve[ií]culos|autope[çc]as/, 'Autopeças / Acessórios'],
    [/m[óo]veis|decora[çc][aã]o|colch/, 'Móveis / Decoração'],
    [/inform[áa]tica|eletr[ôo]nic|eletrodom|telefon/, 'Eletrônicos / Informática'],
    [/papelaria|livros|livraria/, 'Papelaria'],
    [/bebidas|tabacaria/, 'Bebidas / Adega / Tabacaria'],
    [/cosm[ée]ticos|perfumaria/, 'Cosméticos / Perfumaria'],
    [/[óo]ptic|[óo]tic/, 'Ótica'],
    [/joalheria|rel[óo]gios|joias/, 'Joalheria / Relojoaria'],
    [/flores|plantas|floricultura/, 'Floricultura']
  ];
  function segmentoDoCnae(txt) {
    const t = String(txt || '').toLowerCase();
    const m = CNAE_SEG.find(([re, seg]) => re.test(t) && P.segmentos[seg]);
    return m ? m[1] : null;
  }
  RT.segmentoDoCnae = segmentoDoCnae;
  // nome, UF, regime e segmento da empresa pelo cadastro público do CNPJ
  async function completarCadastro(cnpj) {
    let r; try { r = await CN.consultar(cnpj, { completo: true }); } catch (e) { return; }
    if (!r || !r.ok) return;
    const F = S.form, e = S.empresas.find(x => x.cnpj === cnpj);
    const avisos = [];
    if (e) { if (/^Empresa \d/.test(e.nome) && r.nome) e.nome = r.nome; if (r.uf && !e.ufConfirmada) { e.uf = r.uf; e.ufConfirmada = true; } e.cnae = r.cnae || ''; e.cnaeCod = r.cnaeCod || ''; e.cnaesSec = r.cnaesSec || []; }
    if (r.uf && F.uf !== r.uf) { F.uf = r.uf; avisos.push('UF ' + r.uf); }
    const seg = segmentoDoCnae(r.cnae);
    const segPadrao = !F.segmento || F.segmento === 'Outro / Loja em geral';
    if (seg && segPadrao) { aplicarSegmento(seg, true); if (e && !e.segmento) e.segmento = seg; avisos.push('segmento ' + seg + ' (CNAE: ' + r.cnae + ')'); }
    if (r.simples || r.mei) { if (!/^simples/.test(F.regimeAtual)) { F.regimeAtual = 'simplesUnificado'; avisos.push('regime atual Simples Nacional'); } }
    else if (/^simples/.test(F.regimeAtual)) { F.regimeAtual = 'lucroPresumido'; avisos.push('regime atual: não optante pelo Simples — marcado Lucro Presumido, confira se é Real'); }
    if (e) e.regimeAtual = F.regimeAtual;
    const res = S.importacao && S.importacao.res;
    if (res && res.cnpjEmpresa === cnpj) { const m = montarAtividades(res, false); if (m) avisos.push('atividade principal ' + m); }
    else if (!F.ativManual && F.atividades.length === 1 && F.atividades[0].tipoId === 'comercio') { const t = tipoDoCnae(r.cnaeCod, r.cnae); if (t && t !== 'comercio' && aplicarTipo(F.atividades[0], t, 0)) avisos.push('atividade principal ' + F.atividades[0].nome); }
    salvar(); if (S.tela === 'form') renderForm();
    if (avisos.length) toast('Pelo cadastro do CNPJ: ' + avisos.join(' · ') + '.', 7000);
  }
  // ---- atividades a partir do CNAE (cadastro) e do CFOP das notas de venda
  const fmtCnae = c => { c = String(c || '').replace(/\D/g, ''); return c.length === 7 ? c.slice(0, 4) + '-' + c[4] + '/' + c.slice(5) : c; };
  function tipoDoCnae(cod, desc) {
    const c = String(cod || '').replace(/\D/g, ''), d2 = +c.slice(0, 2), d4 = c.slice(0, 4);
    if (!c) { const t = String(desc || '').toLowerCase(); if (!t) return null; if (/restaurante|lanchonete|bares/.test(t)) return 'restaurante'; if (/combust/.test(t) && /com[ée]rcio/.test(t)) return 'combustivel'; if (/fabrica[çc][aã]o|confec[çc][aã]o/.test(t)) return 'industria'; if (/com[ée]rcio/.test(t)) return 'comercio'; return null; }
    if (d2 === 56) return 'restaurante';
    if (d4 === '4731' || d4 === '4732' || d4 === '4681') return 'combustivel';
    if (d2 >= 45 && d2 <= 47) return 'comercio';
    if (d2 >= 5 && d2 <= 33) return 'industria';
    if (d4 === '4110') return 'serv_imobiliaria';
    if (d2 >= 41 && d2 <= 43) return 'serv_construcao';
    if (d4 === '4921' || d4 === '4922') return 'serv_transp';
    if (d4 === '4930' || d4 === '4911' || d2 === 50 || d2 === 51 || d2 === 53) return 'serv_cargas';
    if (d2 === 61) return 'serv_comunicacao';
    if (d2 === 62 || d2 === 63) return 'serv_ti';
    if (d2 === 64) return 'serv_financeiro';
    if (d4 === '6810') return 'serv_locacao';
    if (d4 === '6911') return 'serv_advocacia';
    if (d2 === 55 || d4 === '9321') return 'serv_hotel';
    if (d4 === '7911' || d4 === '7912') return 'serv_turismo';
    if (d4 === '6920' || d4 === '7111' || d4 === '7112' || d4 === '7119' || d4 === '7120' || d2 === 75) return 'serv_regul';
    if (d2 === 78) return 'serv_maodeobra';
    if (d2 === 85) return 'serv_educ';
    if (d2 === 86) return 'serv_saude';
    if (d2 === 90 || d2 === 91 || d4 === '5911' || d4 === '5912' || d4 === '5913' || d4 === '5914' || d4 === '5920') return 'serv_cultura';
    return 'serv_geral';
  }
  RT.tipoDoCnae = tipoDoCnae;
  // CFOP de saída (sem o 1º dígito): produção própria, revenda, serviço
  const CFOP_PROD = new Set('101 103 105 107 109 111 113 116 118 122 124 125 401 402 651 654'.split(' '));
  const CFOP_REV = new Set('102 104 106 108 110 112 114 115 117 119 120 123 403 405 652 653 655 656 667'.split(' '));
  const CFOP_SERV = new Set(['933', '932']);
  const CFOP_COM = new Set('301 302 303 304 305 306 307'.split(' ')), CFOP_TRANSP = new Set('351 352 353 354 355 356 357 359 360'.split(' '));
  function receitaPorTipo(res) {
    const o = { revenda: 0, producao: 0, servico: 0, transporte: 0, comunicacao: 0, outros: 0, semCfop: 0, total: 0 };
    for (const x of Object.values((res.acc && res.acc.porCfop) || {})) {
      if (!['venda', 'venda_exp', 'servico'].includes(x.classe)) continue;
      const c = String(x.cfop || '').replace(/\D/g, ''), r = c.slice(1);
      o.total += x.valor;
      if (c.length !== 4) o.semCfop += x.valor;
      else if (CFOP_PROD.has(r)) o.producao += x.valor;
      else if (CFOP_REV.has(r)) o.revenda += x.valor;
      else if (CFOP_TRANSP.has(r)) o.transporte += x.valor;
      else if (CFOP_COM.has(r)) o.comunicacao += x.valor;
      else if (CFOP_SERV.has(r) || x.classe === 'servico') o.servico += x.valor;
      else o.outros += x.valor;
    }
    return o;
  }
  RT.receitaPorTipo = receitaPorTipo;
  // monta as atividades do formulário; devolve o nome da principal (ou null se nada mudou)
  function montarAtividades(res, forcar) {
    const F = S.form; if (F.ativManual && !forcar) return null;
    const e = S.empresas.find(x => x.cnpj === res.cnpjEmpresa) || {};
    const cad = e.cnaeCod || e.cnae ? e : (CN.doCache(res.cnpjEmpresa) || {});
    const tPri = tipoDoCnae(cad.cnaeCod, cad.cnae);
    const tServ = (tPri && /^serv_/.test(tPri)) ? tPri : 'serv_geral';
    const rt = receitaPorTipo(res), conhecida = rt.revenda + rt.producao + rt.servico + rt.transporte + rt.comunicacao;
    let partes;
    if (conhecida > 0 && conhecida >= 0.5 * rt.total) {
      const sg = P.segmentos[F.segmento] || {}, tSeg = tipoDoSegmento(F.segmento);
      const tRev = tPri === 'restaurante' || tPri === 'combustivel' ? tPri : (tSeg && !sg.industria ? tSeg : 'comercio');
      const tProd = tPri === 'restaurante' ? 'restaurante' : (tSeg && sg.industria ? tSeg : 'industria');
      const m = {};
      [[tRev, rt.revenda], [tProd, rt.producao], [tServ, rt.servico], ['serv_cargas', rt.transporte], ['serv_comunicacao', rt.comunicacao]].forEach(([t, v]) => { if (v / conhecida >= 0.005) m[t] = (m[t] || 0) + v; });
      const soma = Object.values(m).reduce((s, v) => s + v, 0) || 1;
      partes = Object.entries(m).map(([t, v]) => [t, v / soma * 100]).sort((a, b) => b[1] - a[1]);
    } else if (tPri) partes = [[(tPri === 'comercio' || tPri === 'industria') && tipoDoSegmento(F.segmento) ? tipoDoSegmento(F.segmento) : tPri, 100]];
    else return null;
    const antes = F.atividades.map(a => a.tipoId + ':' + Math.round(a.pct * 100)).join('|');
    const velhas = F.atividades;
    F.atividades = partes.map(([t, pct], i) => {
      const v = velhas.find(a => a.tipoId === t);
      const a = v ? Object.assign({}, v) : { uid: uid(), margemPct: 0, presIrpjPct: null, presCsllPct: null, reducaoPct: null };
      if (!v) aplicarTipo(a, t, i);
      a.pct = Math.round(pct * 100) / 100;
      return a;
    });
    fecharPct();
    F.ativManual = false;
    const depois = F.atividades.map(a => a.tipoId + ':' + Math.round(a.pct * 100)).join('|');
    return antes !== depois ? F.atividades[0].nome : null;
  }
  function ativInfoHtml(F) {
    const e = S.empresas.find(x => x.id === F.empresaId) || {};
    const res = S.importacao && S.importacao.res;
    const lin = [];
    if (e.cnae) lin.push(`<b>CNAE principal (cadastro do CNPJ):</b> <span class="mono">${h(fmtCnae(e.cnaeCod))}</span> ${h(e.cnae)}${(e.cnaesSec || []).length ? `<br><b>Secundárias:</b> ${e.cnaesSec.slice(0, 8).map(x => `<span class="mono">${h(fmtCnae(x.cod))}</span> ${h(x.desc)}`).join(' · ')}${e.cnaesSec.length > 8 ? ' · …' : ''}` : ''}`);
    if (res && res.cnpjEmpresa === e.cnpj) {
      const rt = receitaPorTipo(res);
      if (rt.total > 0) { const p = v => fmtP(v / rt.total * 100, 2); lin.push(`<b>Receita pelas notas (CFOP):</b> revenda ${p(rt.revenda)} · produção própria ${p(rt.producao)} · serviços ${p(rt.servico)}${rt.transporte ? ' · transporte ' + p(rt.transporte) : ''}${rt.comunicacao ? ' · comunicação ' + p(rt.comunicacao) : ''}${rt.outros + rt.semCfop > 0 ? ' · outros/sem CFOP ' + p(rt.outros + rt.semCfop) : ''}. Notas de serviço municipais (NFS-e) não vêm nestas planilhas.`); }
    }
    return lin.length ? `<p class="pequeno" style="margin:0 0 10px">${lin.join('<br>')}</p>` : '';
  }
  // preenche o formulário com o que foi apurado nas planilhas (só = true: apenas fornecedores e clientes)
  function aplicarImportacao(silencioso, so) {
    const res = S.importacao && S.importacao.res; if (!res) return;
    const F = S.form, sg = res.sugestao;
    if (so) {
      F.fornecedorNormalPct = sg.fornecedorNormalPct; F.vendasPjNormalPct = sg.vendasPjNormalPct; F.vendasPjSimplesPct = sg.vendasPjSimplesPct;
      salvar(); if (S.tela === 'form') renderForm(); return;
    }
    F.modo = 'detalhado';
    F.faturamentoMensal = sg.faturamentoMensal; F.rbt12 = sg.rbt12;
    F.devolucoesPct = sg.devolucoesPct; F.exportacaoPct = sg.exportacaoPct;
    const temCompras = (res.totais.compras || 0) > 0;
    if (temCompras) { F.comprasPct = sg.comprasPct; F.outrasDespesasPct = sg.outrasDespesasPct; F.fornecedorNormalPct = sg.fornecedorNormalPct; }
    else if (!res._avisoSemCompras) { res._avisoSemCompras = true; toast('Os arquivos não têm notas de compra (entradas) deste CNPJ: compras, fornecedores e créditos ficaram pela média do setor. Suba também os XMLs ou a planilha de entradas.', 9000); }
    F.vendasPjNormalPct = sg.vendasPjNormalPct; F.vendasPjSimplesPct = sg.vendasPjSimplesPct;
    if (temCompras) recalcAntec(F);
    // Imposto Seletivo: só produção própria de produto sujeito (quem revende não recolhe)
    if (sg.receitaIsMensal > 0) { F.receitaIs = Math.round(sg.receitaIsMensal * 100) / 100; F.aliquotaIsPct = Math.round(sg.aliquotaIsPct * 100) / 100; }
    const temItens = res.arquivos.some(a => a.tipo === 'itens' || a.tipo === 'xml');
    if (temItens) aplicarComposicaoNcm();
    montarAtividades(res, !silencioso || !res._ativLida); res._ativLida = true;
    // empresa
    if (!F.empresaId && res.cnpjEmpresa) {
      let e = S.empresas.find(x => x.cnpj === res.cnpjEmpresa);
      if (!e) { e = { id: uid(), nome: 'Empresa ' + fmtCnpj(res.cnpjEmpresa), cnpj: res.cnpjEmpresa, uf: F.uf, regimeAtual: F.regimeAtual, segmento: '' }; S.empresas.push(e); if (!silencioso) toast('Empresa criada a partir do CNPJ das planilhas — edite o nome em Simulações.'); }
      F.empresaId = e.id;
    }
    if (res.cnpjEmpresa && !res._cadastroLido) { res._cadastroLido = true; completarCadastro(res.cnpjEmpresa); }
    salvar(); renderForm(); if (!silencioso) toast('Dados das planilhas aplicados. Revise folha e margem (não vêm nas notas).', 5000);
  }

  // ---------------- tela: resultado ----------------
  function renderResultado() {
    const r = S.resultado, F = S.form;
    if (!r) { $('app').innerHTML = `<div class="card"><div class="corpo vazio">Sem resultado. Preencha a <a href="#" onclick="RT.ir('form');return false">simulação</a> (ao menos o faturamento).</div></div>`; return; }
    const emp = S.empresas.find(e => e.id === F.empresaId) || {};
    $('app').innerHTML = G.RTReport.resultadoHtml(r, F, emp, { ano: S.anoSel, aberto: S.detAberto, imp: S.importacao && (S.importacao.res ? resumoImportacao(S.importacao.res) : S.importacao.resumoSalvo) });
  }
  RT.renderResultado = renderResultado;
  RT.setAno = a => { S.anoSel = a; renderResultado(); };
  RT.toggleDet = a => { S.detAberto[a] = !S.detAberto[a]; renderResultado(); };
  RT.aplicarOtimizado = () => {
    const r = S.resultado; if (!r || !r.cenarioOtimizado) return;
    const F = clone(S.form); F.id = null; F.nomeCenario = (S.form.nomeCenario || 'Cenário') + ' — otimizado';
    const e = r.cenarioOtimizado.entrada;
    if (e.reducaoMediaPct !== undefined && e.reducaoMediaPct !== null) { const atual = composicaoFinal(F); const t = atual.reduce((s, x) => s + x.pctReceita, 0) || 1; const rAt = atual.reduce((s, x) => s + x.pctReceita * x.reducaoPct, 0) / t; F.composicaoModo = 'manual'; F.composicao = [{ uid: uid(), descricao: 'Mix otimizado (meta)', pctReceita: 100, reducaoPct: e.reducaoMediaPct }]; F.atividades.forEach(a => { if (a.servico) a.reducaoPct = e.reducaoMediaPct; }); toast(`Mix: de ${fmtP(rAt, 1)} para ${fmtP(e.reducaoMediaPct, 1)} de redução média.`); }
    if (e.fornecedorNormalPct !== undefined) F.fornecedorNormalPct = e.fornecedorNormalPct;
    S.form = F; salvar(); ir('resultado');
  };
  RT.gatilho = i => {
    const g = S.resultado.gatilhos[i]; const F = clone(S.form); F.id = null; F.nomeCenario = (S.form.nomeCenario || '') + ' — ' + g.titulo;
    if (g.tipo === 'mixReducao') { F.composicaoModo = 'manual'; F.composicao = [{ uid: uid(), descricao: 'Mix com meta de redução', pctReceita: 100, reducaoPct: g.valorAlvo * 100 }]; }
    if (g.tipo === 'fornecedores') F.fornecedorNormalPct = g.valorAlvo * 100;
    if (g.tipo === 'fatorR') F.folhaPct = g.folhaAlvoPct;
    S.form = F; salvar(); ir('resultado'); toast('Cenário criado: ' + g.titulo + ' (não salvo).');
  };
  RT.gerarLaudo = detalhado => {
    const r = calcular(); if (!r) { toast('Calcule a simulação primeiro.'); return; }
    const emp = S.empresas.find(e => e.id === S.form.empresaId) || {};
    const imp = S.importacao && (S.importacao.res ? resumoImportacao(S.importacao.res) : S.importacao.resumoSalvo);
    const html = G.RTReport.laudoHtml(r, S.form, emp, { detalhado, config: S.config, imp });
    const w = window.open('', '_blank');
    if (!w) { toast('Permita pop-ups para abrir o laudo.'); return; }
    w.document.open(); w.document.write(html); w.document.close();
  };
  RT.exportarXlsx = () => {
    const r = calcular(); if (!r) return;
    const emp = S.empresas.find(e => e.id === S.form.empresaId) || {};
    const imp = S.importacao && S.importacao.res;
    const blob = G.RTReport.detalhamentoXlsx(r, S.form, emp, imp);
    baixar(blob, `detalhamento-${(emp.nome || 'empresa').replace(/[^\w]+/g, '_').slice(0, 40)}-${(S.form.nomeCenario || '').replace(/[^\w]+/g, '_')}.xlsx`);
  };
  function baixar(blob, nome) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }
  RT.baixar = baixar;
  RT.exportarCarteira = () => {
    const linhas = [[{ v: 'Planejamento Tributário para a Reforma — carteira', s: 'titulo' }], [], ['Empresa', 'CNPJ', 'Cenário', 'Data', 'Faturamento', 'Anexo/UF', 'Melhor 2027', 'Recomendado', 'Nível', 'Economia %', 'SU média 30-33', 'SH média 30-33', 'LP média 30-33', 'LR média 30-33'].map(v => ({ v, s: 'cab' }))];
    S.simulacoes.forEach(s => { const e = S.empresas.find(x => x.id === s.empresaId) || {}; const r = s.resumo || {}; const m = r.media3033 || {}; linhas.push([e.nome || '', fmtCnpj(e.cnpj), s.nome, new Date(s.criadaEm).toLocaleDateString('pt-BR'), { v: +s.form.faturamentoMensal || 0, s: 'moeda' }, s.form.atividades.map(a => a.anexo).join('+') + ' / ' + s.form.uf, REGN[r.melhor2027] || '', REGN[r.recomendado] || '', r.nivel || '', { v: r.economia || 0, s: 'pct' }].concat(E.REG.map(k => m[k] && m[k].elegivel ? { v: m[k].media3033, s: 'moeda' } : 'inelegível'))); });
    baixar(G.RTXlsxWriter.gerar([{ nome: 'Carteira', linhas, larguras: [40, 20, 24, 12, 16, 12, 18, 18, 10, 12, 16, 16, 16, 16] }]), 'carteira-planejamento-reforma.xlsx');
  };
  RT.backup = () => baixar(new Blob([JSON.stringify({ empresas: S.empresas, simulacoes: S.simulacoes, atividades: S.atividades, ncmManual: S.ncmManual, config: S.config }, null, 1)], { type: 'application/json' }), 'backup-simulador-reforma.json');
  RT.restaurar = async f => { if (!f) return; try { const d = JSON.parse(await f.text()); if (!confirm('Substituir os dados atuais pelo backup?')) return; Object.assign(S, { empresas: d.empresas || [], simulacoes: d.simulacoes || [], atividades: d.atividades || [], ncmManual: d.ncmManual || {}, config: d.config || S.config }); salvar(); renderLista(); toast('Backup restaurado.'); } catch (e) { toast('Arquivo inválido.'); } };
  RT.compararSims = () => {
    const ops = S.simulacoes.map(s => `<option value="${s.id}">${h((S.empresas.find(e => e.id === s.empresaId) || {}).nome || '')} — ${h(s.nome)}</option>`).join('');
    RT.abrirModal(`<h2>Comparar cenários</h2><div class="grid g2" style="margin:12px 0"><select id="cmpA">${ops}</select><select id="cmpB">${ops}</select></div><button class="btn pri" onclick="RT.fazerComparacao()">Comparar</button><div id="cmpRes" style="margin-top:12px"></div>`);
    if (S.simulacoes[1]) $('cmpB').value = S.simulacoes[1].id;
  };
  RT.fazerComparacao = () => {
    const a = S.simulacoes.find(s => s.id === $('cmpA').value), b = S.simulacoes.find(s => s.id === $('cmpB').value);
    const ra = E.simular(paraEngine(a.form)), rb = E.simular(paraEngine(b.form));
    $('cmpRes').innerHTML = `<table><tr><th>Ano</th>${E.REG.map(k => `<th class="n">${REGN[k]} A</th><th class="n">${REGN[k]} B</th>`).join('')}</tr>${P.anos.map(y => `<tr><td>${y}</td>${E.REG.map(k => `<td class="n">${ra.anos[y][k].elegivel ? fmtR(ra.anos[y][k].total) : '—'}</td><td class="n">${rb.anos[y][k].elegivel ? fmtR(rb.anos[y][k].total) : '—'}</td>`).join('')}</tr>`).join('')}</table>
      <p>A: ${h(a.nome)} → melhor ${REGN[ra.recomendacao.melhorCalculado]} (economia ${fmtP(ra.recomendacao.economiaTotalPercentual * 100, 1)}) · B: ${h(b.nome)} → melhor ${REGN[rb.recomendacao.melhorCalculado]} (economia ${fmtP(rb.recomendacao.economiaTotalPercentual * 100, 1)})</p>`;
  };

  // ---------------- tela: parâmetros e atividades ----------------
  // versões das tabelas (geradas por tools/atualizar_tabelas.py — semanal no GitHub Actions)
  function idadeDias(d) { return d ? Math.floor((Date.now() - new Date(d + 'T12:00:00').getTime()) / 864e5) : null; }
  function tabelasHtml() {
    const V = G.RTVersoes || {}, A = G.RTAnvisaBase, B = G.RTCClassBase;
    const lin = [
      ['Classificação tributária IBS/CBS (CST, cClassTrib, anexos NCM/NBS)', 'Portal DF-e / SVRS', (V.cclass || {}).atualizadoEm || (B && B.versao), B ? Object.keys(B.classes).length + ' cClassTrib · ' + Object.keys(B.ncm).length.toLocaleString('pt-BR') + ' NCMs · ' + Object.keys(B.nbs || {}).length + ' NBS' : ''],
      ['Medicamentos — lista de preços CMED (EAN, princípio ativo, classe terapêutica, tarja)', 'CMED / Anvisa', (V.anvisa || {}).atualizadoEm || (A && A.versao), A ? Object.keys(A.ean).length.toLocaleString('pt-BR') + ' EANs · ' + A.subst.length.toLocaleString('pt-BR') + ' princípios ativos' : 'não carregada'],
      ['Simples Nacional (anexos, partilha 2027–2033), presunções, alíquotas de referência', 'LC 123/2006 e LC 214/2025 (redação LC 227/2026)', 'no código', '']
    ];
    const velho = lin.slice(0, 2).some(l => { const d = idadeDias(l[2]); return d !== null && d > 14; });
    return `<table><tr><th>Tabela</th><th>Fonte</th><th>Atualizada em</th><th>Conteúdo</th></tr>${lin.map(l => { const d = idadeDias(l[2]); return `<tr><td>${h(l[0])}</td><td>${h(l[1])}</td><td>${h(l[2] || '—')}${d !== null && !isNaN(d) ? ` <span class="tag ${d > 14 ? 'lar' : 'cinza'}">${d} dia(s)</span>` : ''}</td><td class="pequeno">${h(l[3])}</td></tr>`; }).join('')}</table>
      ${V.erros && V.erros.length ? `<p class="pequeno"><span class="tag verm">falha na última atualização</span> ${h(V.erros.join(' · '))}</p>` : ''}
      <p class="pequeno muted">${velho ? '<b>Há tabela com mais de 14 dias.</b> ' : ''}As tabelas são baixadas das fontes oficiais toda segunda-feira pelo GitHub Actions do repositório (tools/atualizar_tabelas.py), que grava a nova versão no próprio repositório. Para receber aqui, atualize a pasta do sistema (git pull) ou rode <span class="mono">python tools/atualizar_tabelas.py</span>. Última verificação: ${h((V.verificadoEm || '').replace('T', ' ') || '—')}. A lista oficial de medicamentos com alíquota zero (art. 146, ato conjunto MF/CGIBS) entra na base assim que for publicada.</p>`;
  }
  RT.versoesTexto = () => { const V = G.RTVersoes || {}; return 'Tabelas: cClassTrib ' + ((V.cclass || {}).atualizadoEm || (G.RTCClassBase || {}).versao || '—') + ' · CMED/Anvisa ' + ((V.anvisa || {}).atualizadoEm || (G.RTAnvisaBase || {}).versao || '—'); };
  function renderParametros() {
    const ats = S.atividades;
    $('app').innerHTML = `<h1>Parâmetros e atividades</h1><p class="sub">Tabelas usadas no cálculo. As atividades que você criar aparecem na lista de atividades da simulação.</p>
    <div class="card"><div class="cab"><h2>Minhas atividades</h2><button class="btn peq pri" onclick="RT.editAtividade()">＋ Adicionar atividade</button></div><div class="corpo">
    ${ats.length ? `<table><tr><th>Atividade</th><th>Anexo</th><th>Presunção</th><th class="n">Redução IBS/CBS</th><th class="n">Folha</th><th class="n">Margem</th><th class="n">ICMS</th><th></th></tr>${ats.map(a => `<tr><td>${h(a.nome)}${a.servico ? ' <span class="tag">serviço</span>' : ''}${a.vedada ? ' <span class="tag verm">vedada SN</span>' : ''}</td><td>${h(a.anexo)}</td><td>${h((P.presuncoes[a.presKey] || {}).nome || a.presKey)}</td><td class="n">${a.red === null || a.red === undefined ? '—' : fmtP(a.red, 1)}</td><td class="n">${fmtP(a.folha, 1)}</td><td class="n">${fmtP(a.margem, 1)}</td><td class="n">${fmtP(a.icms, 2)}</td><td class="n"><button class="btn peq" onclick="RT.editAtividade('${a.id}')">Editar</button> <button class="btn peq perigo" onclick="RT.remAtividade('${a.id}')">×</button></td></tr>`).join('')}</table>` : '<p class="muted">Nenhuma atividade própria. Use para atividades que não estão na lista (ex.: "Clínica veterinária — Anexo III, redução 30%, folha 28%").</p>'}
    </div></div>
    <div class="card"><div class="cab"><h2>Tabelas oficiais e atualização</h2></div><div class="corpo">${tabelasHtml()}</div></div>
    <div class="card"><div class="cab"><h2>Escritório (laudo)</h2></div><div class="corpo"><div class="grid g3">
      <label class="campo"><span class="rot">Nome do escritório</span><input type="text" value="${h(S.config.escritorio || '')}" onchange="RT.setCfg('escritorio',this.value)"></label>
      <label class="campo"><span class="rot">Responsável técnico</span><input type="text" value="${h(S.config.responsavel || '')}" onchange="RT.setCfg('responsavel',this.value)"></label>
      <label class="campo"><span class="rot">Registro (CRC)</span><input type="text" value="${h(S.config.registro || '')}" onchange="RT.setCfg('registro',this.value)"></label>
      <label class="campo"><span class="rot">Cidade</span><input type="text" value="${h(S.config.cidade || '')}" onchange="RT.setCfg('cidade',this.value)"></label>
    </div></div></div>
    <div class="card"><div class="cab"><h2>Médias por setor (arquétipos)</h2></div><div class="corpo"><div class="scroll"><table><tr><th>Setor</th><th class="n">Folha</th><th class="n">Margem</th><th class="n">ICMS efetivo</th></tr>${Object.entries(P.arquetipos).map(([k, a]) => `<tr><td>${h(a.nome)}</td><td class="n">${fmtP(a.folha * 100, 1)}</td><td class="n">${fmtP(a.margem * 100, 1)}</td><td class="n">${fmtP(a.icms * 100, 2)}</td></tr>`).join('')}</table></div></div></div>
    <div class="card"><div class="cab"><h2>Segmentos — composição típica da receita</h2></div><div class="corpo"><div class="scroll"><table><tr><th>Segmento</th>${P.categoriasProduto.map(c => `<th class="n" title="${h(c.nome)}">${h(c.id)} (${fmtP(c.red * 100, 0)})</th>`).join('')}<th class="n">Redução média</th></tr>${Object.entries(P.segmentos).map(([n, s]) => { const t = Object.values(s.comp).reduce((a, b) => a + b, 0); const r = Object.entries(s.comp).reduce((a, [k, v]) => a + v * P.categoriasProduto.find(c => c.id === k).red, 0) / t * 100; return `<tr><td>${h(n)}</td>${P.categoriasProduto.map(c => `<td class="n">${s.comp[c.id] ? s.comp[c.id] + '%' : ''}</td>`).join('')}<td class="n"><b>${fmtP(r, 1)}</b></td></tr>`; }).join('')}</table></div></div></div>
    <div class="card"><div class="cab"><h2>Simples Nacional — tabelas e partilha (LC 123 + LC 214)</h2></div><div class="corpo">${Object.entries(P.simples).map(([k, t]) => `<h3>Anexo ${k} — ${h(t.nome)}</h3><table><tr><th>Faixa</th><th class="n">RBT12 até</th><th class="n">Alíquota</th><th class="n">Dedução</th><th>Partilha (2026)</th><th>2027–28: CBS / IBS</th></tr>${t.faixas.map((f, i) => `<tr><td>${i + 1}ª</td><td class="n">${fmtR(f[0])}</td><td class="n">${fmtP(f[1] * 100, 2)}</td><td class="n">${fmtR(f[2])}</td><td class="pequeno">${Object.entries(t.partilha[i]).map(([kk, v]) => kk.toUpperCase() + ' ' + fmtN(v, 2) + '%').join(' · ')}</td><td class="pequeno">${fmtN(t.cbs2027 ? t.cbs2027[i] : t.partilha[i].pis + t.partilha[i].cofins - t.ibs2027[i], 2)}% / ${fmtN(t.ibs2027[i], 2)}%</td></tr>`).join('')}</table>`).join('')}</div></div>
    <div class="card"><div class="cab"><h2>Ajustes manuais de NCM (${Object.keys(S.ncmManual).length})</h2><button class="btn peq perigo" onclick="RT.limparNcm()">Limpar</button></div><div class="corpo">${Object.keys(S.ncmManual).length ? `<table><tr><th>NCM</th><th class="n">Redução</th></tr>${Object.entries(S.ncmManual).map(([k, v]) => `<tr><td>${h(k)}</td><td class="n">${fmtP(v, 0)}</td></tr>`).join('')}</table>` : '<p class="muted">As reduções que você editar NCM a NCM ficam salvas aqui e valem para as próximas importações.</p>'}</div></div>
    <div class="card"><div class="cab"><h2>Cache de consultas de CNPJ</h2><button class="btn peq perigo" onclick="RT.limparCnpj()">Limpar cache</button></div><div class="corpo pequeno muted">Fontes: BrasilAPI (Receita Federal), CNPJ.ws público e CNPJá aberto — gratuitas, sem chave. Os resultados ficam guardados neste navegador.</div></div>`;
  }
  RT.setCfg = (k, v) => { S.config[k] = v; salvar(); };
  RT.limparNcm = () => { if (confirm('Apagar os ajustes manuais de NCM?')) { S.ncmManual = {}; salvar(); renderParametros(); } };
  RT.limparCnpj = () => { CN.limparCache(); toast('Cache limpo.'); };
  RT.editAtividade = id => {
    const a = id ? S.atividades.find(x => x.id === id) : { nome: '', anexo: 'III', presKey: 'servicos', red: 0, folha: 30, margem: 16, icms: 0, servico: true, fatorR: false, vedada: false };
    RT.abrirModal(`<h2>${id ? 'Editar' : 'Nova'} atividade</h2><div class="grid g3" style="margin-top:12px">
      <label class="campo" style="grid-column:span 3"><span class="rot">Nome</span><input type="text" id="ma_nome" value="${h(a.nome)}"></label>
      <label class="campo"><span class="rot">Anexo do Simples</span><select id="ma_anexo">${['I', 'II', 'III', 'IV', 'V'].map(x => `<option ${x === a.anexo ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
      <label class="campo"><span class="rot">Presunção IRPJ/CSLL</span><select id="ma_pres">${Object.entries(P.presuncoes).filter(([k]) => k !== 'personalizada').map(([k, p]) => `<option value="${k}" ${k === a.presKey ? 'selected' : ''}>${h(p.nome)} — ${fmtN(p.irpj * 100, 1)}%/${fmtN(p.csll * 100, 1)}%</option>`).join('')}</select></label>
      <label class="campo"><span class="rot">Redução de IBS/CBS (%)</span><input type="text" id="ma_red" value="${h(fmtN(a.red, 2))}"></label>
      <label class="campo"><span class="rot">Folha média (% receita)</span><input type="text" id="ma_folha" value="${h(fmtN(a.folha, 2))}"></label>
      <label class="campo"><span class="rot">Margem média (%)</span><input type="text" id="ma_margem" value="${h(fmtN(a.margem, 2))}"></label>
      <label class="campo"><span class="rot">ICMS efetivo (%)</span><input type="text" id="ma_icms" value="${h(fmtN(a.icms, 2))}"></label>
      <label class="pequeno"><input type="checkbox" id="ma_serv" ${a.servico ? 'checked' : ''}> É serviço (ISS)</label>
      <label class="pequeno"><input type="checkbox" id="ma_fr" ${a.fatorR ? 'checked' : ''}> Sujeita ao Fator R</label>
      <label class="pequeno"><input type="checkbox" id="ma_ved" ${a.vedada ? 'checked' : ''}> Vedada ao Simples</label>
    </div><div class="linha" style="margin-top:14px"><button class="btn pri" onclick="RT.salvarAtividade('${id || ''}')">Salvar</button><button class="btn" onclick="RT.fecharModal()">Cancelar</button></div>`);
  };
  RT.salvarAtividade = id => {
    const d = { nome: $('ma_nome').value.trim(), anexo: $('ma_anexo').value, presKey: $('ma_pres').value, red: num($('ma_red').value) ?? 0, folha: num($('ma_folha').value) ?? 0, margem: num($('ma_margem').value) ?? 0, icms: num($('ma_icms').value) ?? 0, servico: $('ma_serv').checked, fatorR: $('ma_fr').checked, vedada: $('ma_ved').checked };
    if (!d.nome) { toast('Dê um nome à atividade.'); return; }
    if (id) Object.assign(S.atividades.find(x => x.id === id), d); else S.atividades.push(Object.assign({ id: 'cust_' + uid() }, d));
    salvar(); RT.fecharModal(); renderParametros(); toast('Atividade salva — já aparece na lista da simulação.');
  };
  RT.remAtividade = id => { S.atividades = S.atividades.filter(a => a.id !== id); salvar(); renderParametros(); };

  // ---------------- tela: ajuda ----------------
  function renderAjuda() {
    $('app').innerHTML = `<h1>Como funciona</h1><div class="card"><div class="corpo" style="line-height:1.6">
    <h3>1. Cliente e arquivos</h3><p>Comece pelo <b>CNPJ do cliente</b>: é por ele que o sistema separa vendas (emitidas pelo cliente) de compras (recebidas), e pelo cadastro público vêm nome, UF, regime, CNAE, segmento e atividade principal. Depois suba, na mesma leva, as planilhas DFe ("Itens das notas", de preferência, e/ou "Notas"), a planilha padrão do sistema ou os <b>XMLs de NF-e/NFC-e</b> soltos ou em .zip (inclusive zip dentro de zip). O sistema remove canceladas, denegadas e notas repetidas entre arquivos (a mesma nota em XML e em planilha conta uma vez), classifica cada item pelo CFOP, soma faturamento por mês, RBT12 (média de todos os meses), compras, devoluções e exportações, identifica fornecedores e clientes do Simples (pela nota ou pela base pública de CNPJ) e classifica o mix de NCM com a redução da LC 214 — pela tabela oficial de cClassTrib, com a evidência da descrição do produto e as atividades do segmento. Se os arquivos só tiverem vendas, compras e fornecedores ficam pela média do setor.</p>
    <h3>ICMS e antecipação</h3><p>O ICMS do regime normal é estimado item a item: na UF, pela alíquota efetiva que os fornecedores do regime normal praticam no NCM (ST e isenção também pelas compras); para outra UF, 12%, 7% ou 4% (importados) para contribuinte e alíquota interna do destino com DIFAL (base dupla) para não contribuinte; crédito pelo ICMS destacado nas compras. A antecipação nas compras de outras UFs entra como custo só no Simples e segue a regra de cada UF (escopo, base por dentro ou por fora, dispensas), editável na simulação.</p>
    <h3>2. Regimes</h3><p><b>Simples Unificado</b>: DAS pela tabela do anexo e faixa do RBT12; a partilha de PIS/COFINS vira CBS em 2027 (e uma fatia de 0,1/9,1 vira IBS); ICMS/ISS do DAS caem 10% ao ano de 2029 a 2032 e viram IBS; em 2033 só IBS. A parcela de ICMS pode ser limitada ao ICMS efetivo (ST). <b>Simples Híbrido</b>: DAS sem as fatias de CBS/IBS + IBS/CBS por fora (débito − crédito). <b>Lucro Presumido</b>: IRPJ/CSLL por presunção + IBS/CBS por fora + ICMS/ISS/IPI na transição + CPP sobre a folha. <b>Lucro Real</b>: IRPJ/CSLL sobre margem + 5% de adições.</p>
    <h3>3. IBS/CBS por fora</h3><p>Débito = (receita líquida − exportações − ICMS/ISS que ainda existe no ano) × alíquota de referência × (1 − redução média do mix) + IS × alíquota. Crédito = compras × fornecedores fora do Simples × alíquota × (1 − 0,8 × redução do mix) + outras despesas × alíquota (integral) + compras do Simples × 8% × alíquota. Compras + despesas limitadas a 98% da receita. Crédito excedente é mostrado mas não abatido (ressarcimento).</p>
    <h3>4. Recomendação</h3><p>Compara o custo total (tributos + honorários) na média de 2030–2033 (regime pleno). Economia ≥ 5% = migrar; 1–5% = avaliar; &lt; 1% = empate técnico. Quando há clientes PJ fora do Simples, o sistema verifica se o crédito que eles ganham compensa a carga maior por fora do DAS.</p>
    <h3>5. Validação</h3><p>O motor é validado contra 94 simulações de referência (5 anexos, 6 faixas, cada premissa isolada e casos reais): 97,8% dos totais regime × ano dentro de 0,1%; o restante são casos de borda documentados (6ª faixa no Híbrido, indústria ZFM, exportação no Híbrido). A classificação NCM → redução é validada contra 16.303 itens classificados por referência (97,5% iguais); as divergências restantes seguem o texto oficial da LC 214 (fraldas, luvas de procedimento, GLP, coco ralado). Dentro do DAS (Simples Unificado) as reduções da LC 214 não se aplicam — só no Simples Híbrido e nos regimes regulares.</p>
    </div></div>`;
  }

  // ---------------- início ----------------
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('#nav button').forEach(b => b.onclick = () => ir(b.dataset.tela));
    $('modal').addEventListener('click', e => { if (e.target.id === 'modal') RT.fecharModal(); });
    if (S.form && !S.form.premissas) S.form = null;
    ir(S.simulacoes.length || S.empresas.length ? 'lista' : 'form');
    carregarDoHost();
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);

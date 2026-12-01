/* Tabelas e parâmetros do simulador (legislação + médias setoriais).
 * LC 123/2006 (anexos), LC 214/2025 (transição IBS/CBS), Lei 9.249/95 (presunções).
 * Tudo aqui é editável pela tela "Parâmetros" do sistema. */
(function (G) {
  'use strict';
  const P = {};
  P.versao = '2026.11.30-eng';
  P.anos = [2027, 2028, 2029, 2030, 2031, 2032, 2033];

  // Alíquotas de referência. CBS: 11,3% calculada pelo TCU (out/2026) — o Senado fixa por resolução.
  // Em 2027 e 2028 a CBS é a referência menos 0,1 p.p. e o IBS é 0,1% (0,05% estadual + 0,05% municipal) — EC 132/2023, art. 127.
  // IBS pleno de 2033 (18,5%) é estimativa até a fixação das alíquotas de referência. Tudo editável nas premissas da simulação.
  P.aliquotasPadrao = {
    2027: { cbs: 0.112, ibs: 0.001 }, 2028: { cbs: 0.112, ibs: 0.001 },
    2029: { cbs: 0.113, ibs: 0.0185 }, 2030: { cbs: 0.113, ibs: 0.037 },
    2031: { cbs: 0.113, ibs: 0.0555 }, 2032: { cbs: 0.113, ibs: 0.074 },
    2033: { cbs: 0.113, ibs: 0.185 }
  };
  // Fração do ICMS/ISS/IPI que ainda existe em cada ano (LC 214: −10%/ano de 2029 a 2032, extinto em 2033)
  P.fatorTransicao = { 2026: 1, 2027: 1, 2028: 1, 2029: 0.9, 2030: 0.8, 2031: 0.7, 2032: 0.6, 2033: 0 };

  // ---------------- Simples Nacional ----------------
  // faixas: [limite RBT12, alíquota nominal, parcela a deduzir]
  // partilha: percentuais por tributo (somam 100)
  P.simples = {
    I: {
      nome: 'Anexo I — Comércio', tributoLocal: 'icms',
      faixas: [[180000, 0.04, 0], [360000, 0.073, 5940], [720000, 0.095, 13860], [1800000, 0.107, 22500], [3600000, 0.143, 87300], [4800000, 0.19, 378000]],
      partilha: [
        { irpj: 5.5, csll: 3.5, cofins: 12.74, pis: 2.76, cpp: 41.5, icms: 34 },
        { irpj: 5.5, csll: 3.5, cofins: 12.74, pis: 2.76, cpp: 41.5, icms: 34 },
        { irpj: 5.5, csll: 3.5, cofins: 12.74, pis: 2.76, cpp: 42, icms: 33.5 },
        { irpj: 5.5, csll: 3.5, cofins: 12.74, pis: 2.76, cpp: 42, icms: 33.5 },
        { irpj: 5.5, csll: 3.5, cofins: 12.74, pis: 2.76, cpp: 42, icms: 33.5 },
        { irpj: 13.5, csll: 10, cofins: 28.27, pis: 6.13, cpp: 42.1, icms: 0 }
      ],
      ibs2027: [0.17, 0.17, 0.17, 0.17, 0.17, 0.38]
    },
    II: {
      nome: 'Anexo II — Indústria', tributoLocal: 'icms',
      faixas: [[180000, 0.045, 0], [360000, 0.078, 5940], [720000, 0.10, 13860], [1800000, 0.112, 22500], [3600000, 0.147, 85500], [4800000, 0.30, 720000]],
      partilha: [
        { irpj: 5.5, csll: 3.5, cofins: 11.51, pis: 2.49, cpp: 37.5, ipi: 7.5, icms: 32 },
        { irpj: 5.5, csll: 3.5, cofins: 11.51, pis: 2.49, cpp: 37.5, ipi: 7.5, icms: 32 },
        { irpj: 5.5, csll: 3.5, cofins: 11.51, pis: 2.49, cpp: 37.5, ipi: 7.5, icms: 32 },
        { irpj: 5.5, csll: 3.5, cofins: 11.51, pis: 2.49, cpp: 37.5, ipi: 7.5, icms: 32 },
        { irpj: 5.5, csll: 3.5, cofins: 11.51, pis: 2.49, cpp: 37.5, ipi: 7.5, icms: 32 },
        { irpj: 8.5, csll: 7.5, cofins: 20.96, pis: 4.54, cpp: 23.5, ipi: 35, icms: 0 }
      ],
      ibs2027: [0.15, 0.15, 0.15, 0.15, 0.15, 0.28]
    },
    III: {
      nome: 'Anexo III — Serviços', tributoLocal: 'iss',
      faixas: [[180000, 0.06, 0], [360000, 0.112, 9360], [720000, 0.135, 17640], [1800000, 0.16, 35640], [3600000, 0.21, 125640], [4800000, 0.33, 648000]],
      partilha: [
        { irpj: 4, csll: 3.5, cofins: 12.82, pis: 2.78, cpp: 43.4, iss: 33.5 },
        { irpj: 4, csll: 3.5, cofins: 14.05, pis: 3.05, cpp: 43.4, iss: 32 },
        { irpj: 4, csll: 3.5, cofins: 13.64, pis: 2.96, cpp: 43.4, iss: 32.5 },
        { irpj: 4, csll: 3.5, cofins: 13.64, pis: 2.96, cpp: 43.4, iss: 32.5 },
        { irpj: 4, csll: 3.5, cofins: 12.82, pis: 2.78, cpp: 43.4, iss: 33.5 },
        { irpj: 35, csll: 15, cofins: 16.03, pis: 3.47, cpp: 30.5, iss: 0 }
      ],
      ibs2027: [0.17, 0.19, 0.19, 0.19, 0.17, 0.21],
      cbs2027: [15.43, 16.91, 16.42, 16.42, 15.43, 19.29] // faixas 3–4 somam 100,01% na tabela de 2027
    },
    IV: {
      nome: 'Anexo IV — Serviços (CPP fora do DAS)', tributoLocal: 'iss', cppFora: true,
      faixas: [[180000, 0.045, 0], [360000, 0.09, 8100], [720000, 0.102, 12420], [1800000, 0.14, 39780], [3600000, 0.22, 183780], [4800000, 0.33, 828000]],
      partilha: [
        { irpj: 18.8, csll: 15.2, cofins: 17.67, pis: 3.83, iss: 44.5 },
        { irpj: 19.8, csll: 15.2, cofins: 20.55, pis: 4.45, iss: 40 },
        { irpj: 20.8, csll: 15.2, cofins: 19.73, pis: 4.27, iss: 40 },
        { irpj: 17.8, csll: 19.2, cofins: 18.9, pis: 4.1, iss: 40 },
        { irpj: 18.8, csll: 19.2, cofins: 18.08, pis: 3.92, iss: 40 },
        { irpj: 53.5, csll: 21.5, cofins: 20.55, pis: 4.45, iss: 0 }
      ],
      ibs2027: [0.24, 0.27, 0.26, 0.25, 0.24, 0.30]
    },
    V: {
      nome: 'Anexo V — Serviços (Fator R < 28%)', tributoLocal: 'iss',
      faixas: [[180000, 0.155, 0], [360000, 0.18, 4500], [720000, 0.195, 9900], [1800000, 0.205, 17100], [3600000, 0.23, 62100], [4800000, 0.305, 540000]],
      partilha: [
        { irpj: 25, csll: 15, cofins: 14.1, pis: 3.05, cpp: 28.85, iss: 14 },
        { irpj: 23, csll: 15, cofins: 14.1, pis: 3.05, cpp: 27.85, iss: 17 },
        { irpj: 24, csll: 15, cofins: 14.92, pis: 3.23, cpp: 23.85, iss: 19 },
        { irpj: 21, csll: 15, cofins: 15.74, pis: 3.41, cpp: 23.85, iss: 21 },
        { irpj: 23, csll: 12.5, cofins: 14.1, pis: 3.05, cpp: 23.85, iss: 23.5 },
        { irpj: 35, csll: 15.5, cofins: 16.44, pis: 3.56, cpp: 29.5, iss: 0 }
      ],
      ibs2027: [0.19, 0.19, 0.20, 0.21, 0.19, 0.22]
    }
  };
  P.limiteSimples = 4800000;
  P.sublimiteIcmsIss = 3600000;
  P.tetoIssSimples = 0.05;      // ISS efetivo máximo dentro do DAS (LC 123 art. 18 §5º-I…)
  P.fatorRMinimo = 0.28;
  P.cppAnexoIVFora = 0.20;      // CPP por fora no Anexo IV (sem terceiros)

  // ---------------- Lucro Presumido ----------------
  P.presuncoes = {
    comercio: { nome: 'Revenda de mercadorias', irpj: 0.08, csll: 0.12 },
    industria: { nome: 'Indústria', irpj: 0.08, csll: 0.12 },
    imoveis: { nome: 'Venda de imóveis / incorporação', irpj: 0.08, csll: 0.12 },
    constrMaterial: { nome: 'Construção com material', irpj: 0.08, csll: 0.12 },
    constrMaoObra: { nome: 'Empreitada só mão de obra', irpj: 0.32, csll: 0.32 },
    transpCarga: { nome: 'Transporte de cargas', irpj: 0.08, csll: 0.12 },
    transpPass: { nome: 'Transporte de passageiros', irpj: 0.16, csll: 0.12 },
    hospitalar: { nome: 'Serviços hospitalares', irpj: 0.08, csll: 0.12 },
    combustivel: { nome: 'Revenda de combustíveis', irpj: 0.016, csll: 0.12 },
    servicos: { nome: 'Serviços em geral', irpj: 0.32, csll: 0.32, reduzida: { limite: 120000, irpj: 0.16 } },
    regulamentada: { nome: 'Profissão regulamentada', irpj: 0.32, csll: 0.32 },
    servicosPeq: { nome: 'Serviços até R$ 120 mil/ano', irpj: 0.16, csll: 0.32 },
    personalizada: { nome: 'Personalizada', irpj: 0.08, csll: 0.12 }
  };
  P.irpj = { aliquota: 0.15, adicional: 0.10, limiteAdicionalAno: 240000 };
  P.csll = 0.09;
  P.adicoesLucroReal = 0.05;
  P.pisCofinsCumulativo = 0.0365;
  P.pisCofinsNaoCumulativo = 0.0925;

  // ---------------- Premissas gerais ----------------
  P.cppPadrao = 0.258;              // 20% INSS + 5,8% RAT/terceiros (média)
  P.issPadrao = 0.05;               // teto LC 116/2003
  P.dasFornecedorSimples = 0.08;    // alíquota representativa do DAS do fornecedor do Simples
  P.fatorCreditoMixIndustria = 0.6; // indústria: insumos com menos redução que o produto final
  P.fatorCreditoMix = 0.8;          // crédito das compras = 1 − 0,8 × redução média do mix de vendas
  P.tetoComprasMaisDespesas = 0.98; // compras + outras despesas creditáveis ≤ 98% da receita
  P.custoCapitalAa = 0.15;
  P.prazoRecebimentoDias = 30;
  P.metaMixReducao = 0.8;
  P.metaFornecedores = 0.85;

  // ---------------- Categorias de redução (LC 214) ----------------
  P.categoriasProduto = [
    { id: 'cesta', nome: 'Cesta básica (arroz, feijão, carnes, leite, café, óleo, pão…)', red: 1 },
    { id: 'horti', nome: 'Hortifrúti in natura', red: 1 },
    { id: 'alim', nome: 'Demais alimentos / bebidas não alcoólicas', red: 0.6 },
    { id: 'higiene', nome: 'Higiene pessoal e limpeza básica', red: 0.6 },
    { id: 'medic', nome: 'Medicamentos e dispositivos médicos', red: 0.6 },
    { id: 'agro', nome: 'Insumos agropecuários', red: 0.6 },
    { id: 'geral', nome: 'Demais produtos — alíquota cheia', red: 0 }
  ];
  P.faixasReducao = [
    { id: 'fz', nome: 'Alíquota zero (−100%)', red: 1 }, { id: 'f80', nome: 'Redução 80%', red: 0.8 },
    { id: 'f70', nome: 'Redução 70%', red: 0.7 }, { id: 'f60', nome: 'Redução 60%', red: 0.6 },
    { id: 'f50', nome: 'Redução 50%', red: 0.5 }, { id: 'f40', nome: 'Redução 40%', red: 0.4 },
    { id: 'f30', nome: 'Redução 30%', red: 0.3 }, { id: 'fis', nome: 'Isenção', red: 1 },
    { id: 'fc', nome: 'Alíquota cheia', red: 0 }
  ];
  P.categoriasServico = [
    { id: 'saude', nome: 'Saúde (clínicas, médico, odonto, lab, fisio, psicologia)', red: 0.6, fatorR: true, arq: 'saude', pres: 'regulamentada' },
    { id: 'educ', nome: 'Educação (escolas, faculdades, cursos)', red: 0.6, arq: 'educacao', pres: 'servicos' },
    { id: 'cultura', nome: 'Produção cultural/artística, eventos, audiovisual', red: 0.6, arq: 'servicosGerais', pres: 'servicos' },
    { id: 'transp', nome: 'Transporte coletivo urbano de passageiros', red: 1, arq: 'transpPass', pres: 'transpPass' },
    { id: 'cargas', nome: 'Transporte de cargas / frete', red: 0, arq: 'transpCarga', pres: 'transpCarga', icms: true },
    { id: 'restaurante', nome: 'Bar, restaurante ou lanchonete', red: 0.4, anexo: 'I', arq: 'restaurante', pres: 'comercio' },
    { id: 'regul', nome: 'Profissão regulamentada (contabilidade, engenharia…)', red: 0.3, fatorR: true, arq: 'profissao', pres: 'regulamentada' },
    { id: 'advocacia', nome: 'Advocacia (serviços jurídicos — Anexo IV)', red: 0.3, anexo: 'IV', arq: 'profissao', pres: 'regulamentada' },
    { id: 'construcao', nome: 'Construção civil / empreitada (obra para terceiros — Anexo IV)', red: 0.5, anexo: 'IV', arq: 'construcaoCivil', pres: 'constrMaoObra' },
    { id: 'comunicacao', nome: 'Serviços de comunicação (telecom, SCM, TV por assinatura)', red: 0, anexo: 'III', arq: 'comunicacao', pres: 'servicos', icms: true },
    { id: 'ti', nome: 'Tecnologia da informação / software', red: 0, fatorR: true, arq: 'ti', pres: 'servicos' },
    { id: 'hotel', nome: 'Hotelaria, parques de diversão e parques temáticos (regime específico — redução de 40%)', red: 0.4, arq: 'servicosGerais', pres: 'servicos' },
    { id: 'turismo', nome: 'Agência de turismo — intermediação (regime específico — redução de 40%)', red: 0.4, arq: 'servicosGerais', pres: 'servicos' },
    { id: 'geral', nome: 'Demais serviços (beleza, manutenção, marketing…)', red: 0, arq: 'servicosGerais', pres: 'servicos' },
    { id: 'financeiro', nome: '⛔ Serviços financeiros / factoring (vedado ao Simples)', red: 0, vedaSN: true, arq: 'profissao', pres: 'servicos' },
    { id: 'maodeobra', nome: '⛔ Cessão / locação de mão de obra (vedado ao Simples)', red: 0, vedaSN: true, arq: 'servicosGerais', pres: 'servicos' },
    { id: 'locacao', nome: '⛔ Locação de imóveis próprios (vedado ao Simples)', red: 0.7, vedaSN: true, arq: 'locacaoImov', pres: 'servicos' },
    { id: 'imobiliaria', nome: '⛔ Loteamento / incorporação imobiliária (vedado ao Simples)', red: 0.5, vedaSN: true, arq: 'incorp', pres: 'imoveis' }
  ];

  // Arquétipos setoriais (médias de folha, margem e ICMS) — médias de mercado
  P.arquetipos = {
    super: { nome: 'Supermercado / Hipermercado', folha: 0.08, margem: 0.03, icms: 0.04 },
    espAlim: { nome: 'Açougue / Padaria / Hortifrúti', folha: 0.14, margem: 0.07, icms: 0.05 },
    atacado: { nome: 'Atacado / Distribuição', folha: 0.04, margem: 0.02, icms: 0.05 },
    farma: { nome: 'Farmácia / Drogaria', folha: 0.12, margem: 0.05, icms: 0.02 },
    agro: { nome: 'Agropecuária / Pet Shop', folha: 0.12, margem: 0.10, icms: 0.04 },
    vestuario: { nome: 'Vestuário / Moda / Calçados', folha: 0.18, margem: 0.10, icms: 0.08 },
    construcao: { nome: 'Material de Construção', folha: 0.09, margem: 0.09, icms: 0.02 },
    moveis: { nome: 'Móveis / Eletrônicos', folha: 0.13, margem: 0.09, icms: 0.06 },
    autopecas: { nome: 'Autopeças / Acessórios', folha: 0.09, margem: 0.09, icms: 0.02 },
    varejoGeral: { nome: 'Varejo não-alimentar geral', folha: 0.12, margem: 0.09, icms: 0.07 },
    indAlim: { nome: 'Indústria de alimentos e bebidas', folha: 0.09, margem: 0.09, icms: 0.07 },
    indFarma: { nome: 'Indústria farmacêutica', folha: 0.17, margem: 0.19, icms: 0.05 },
    indCosm: { nome: 'Indústria de cosméticos/higiene', folha: 0.10, margem: 0.14, icms: 0.09 },
    indGeral: { nome: 'Indústria geral / química', folha: 0.08, margem: 0.13, icms: 0.10 },
    saude: { nome: 'Serviços de saúde', folha: 0.30, margem: 0.18, icms: 0 },
    educacao: { nome: 'Serviços de educação', folha: 0.40, margem: 0.14, icms: 0 },
    restaurante: { nome: 'Bares e restaurantes', folha: 0.26, margem: 0.10, icms: 0.035 },
    profissao: { nome: 'Profissões regulamentadas', folha: 0.30, margem: 0.20, icms: 0 },
    ti: { nome: 'Serviços de TI / tecnologia', folha: 0.30, margem: 0.22, icms: 0 },
    servicosGerais: { nome: 'Serviços gerais (beleza/manutenção/marketing)', folha: 0.30, margem: 0.16, icms: 0 },
    transpCarga: { nome: 'Transporte de cargas / frete', folha: 0.22, margem: 0.05, icms: 0.08 },
    transpPass: { nome: 'Transporte coletivo urbano de passageiros', folha: 0.40, margem: 0.04, icms: 0 },
    construcaoCivil: { nome: 'Construção civil / empreitada', folha: 0.25, margem: 0.05, icms: 0 },
    incorp: { nome: 'Loteamento / incorporação imobiliária', folha: 0.06, margem: 0.12, icms: 0 },
    locacaoImov: { nome: 'Locação de imóveis próprios', folha: 0.04, margem: 0.50, icms: 0 },
    comunicacao: { nome: 'Serviços de comunicação', folha: 0.14, margem: 0.15, icms: 0.05 }
  };

  // Segmentos de comércio/indústria: composição típica da receita por categoria (%) e arquétipo
  P.segmentos = {
    'Supermercado / Hipermercado': { arq: 'super', comp: { cesta: 38, horti: 9, alim: 26, higiene: 11, medic: 1, geral: 15 } },
    'Mercado de vizinhança / Mercearia': { arq: 'espAlim', comp: { cesta: 44, horti: 7, alim: 27, higiene: 12, geral: 10 } },
    'Atacarejo / Atacado (cash & carry)': { arq: 'atacado', comp: { cesta: 40, horti: 5, alim: 30, higiene: 14, geral: 11 } },
    'Loja de conveniência': { arq: 'espAlim', comp: { cesta: 6, horti: 1, alim: 34, higiene: 6, medic: 2, agro: 1, geral: 50 }, isPct: 15 },
    'Açougue / Casa de carnes': { arq: 'espAlim', comp: { cesta: 82, alim: 4, geral: 14 } },
    'Peixaria': { arq: 'espAlim', comp: { cesta: 88, horti: 1, alim: 4, geral: 7 } },
    'Hortifrúti / Sacolão / Quitanda': { arq: 'espAlim', comp: { cesta: 6, horti: 78, alim: 8, higiene: 1, agro: 1, geral: 6 } },
    'Padaria / Confeitaria': { arq: 'espAlim', comp: { cesta: 22, horti: 1, alim: 58, higiene: 2, geral: 17 } },
    'Distribuidora / Atacado de alimentos': { arq: 'atacado', comp: { cesta: 34, horti: 1, alim: 33, higiene: 18, medic: 2, geral: 12 } },
    'Produtos naturais / Empório': { arq: 'espAlim', comp: { cesta: 22, horti: 10, alim: 34, higiene: 14, medic: 8, geral: 12 } },
    'Farmácia / Drogaria': { arq: 'farma', comp: { alim: 2, higiene: 20, medic: 66, geral: 12 } },
    'Farmácia de manipulação': { arq: 'farma', comp: { alim: 8, higiene: 7, medic: 70, geral: 15 } },
    'Produtos médico-hospitalares': { arq: 'varejoGeral', comp: { higiene: 5, medic: 80, geral: 15 } },
    'Agropecuária / Casa agropecuária': { arq: 'agro', comp: { alim: 3, higiene: 2, agro: 78, geral: 17 } },
    'Pet shop': { arq: 'agro', comp: { higiene: 8, agro: 58, geral: 34 } },
    'Indústria de alimentos': { arq: 'indAlim', comp: { cesta: 42, horti: 2, alim: 41, geral: 15 }, industria: true },
    'Indústria farmacêutica': { arq: 'indFarma', comp: { higiene: 4, medic: 90, geral: 6 }, industria: true },
    'Indústria de bebidas': { arq: 'indAlim', comp: { alim: 62, geral: 38 }, industria: true, isPct: 70 },
    'Indústria de cosméticos / higiene': { arq: 'indCosm', comp: { higiene: 38, geral: 62 }, industria: true },
    'Indústria em geral (sem redução)': { arq: 'indGeral', comp: { geral: 100 }, industria: true },
    'Vestuário / Moda / Calçados': { arq: 'vestuario', comp: { geral: 100 } },
    'Material de construção': { arq: 'construcao', comp: { geral: 100 } },
    'Autopeças / Acessórios': { arq: 'autopecas', comp: { geral: 100 } },
    'Móveis / Decoração': { arq: 'moveis', comp: { geral: 100 } },
    'Eletrônicos / Informática': { arq: 'moveis', comp: { geral: 100 } },
    'Papelaria': { arq: 'varejoGeral', comp: { geral: 100 } },
    'Bebidas / Adega / Tabacaria': { arq: 'varejoGeral', comp: { geral: 100 }, isPct: 100 },
    'Cosméticos / Perfumaria': { arq: 'varejoGeral', comp: { higiene: 10, geral: 90 } },
    'Ótica': { arq: 'varejoGeral', comp: { geral: 100 } },
    'Joalheria / Relojoaria': { arq: 'varejoGeral', comp: { geral: 100 } },
    'Floricultura': { arq: 'varejoGeral', comp: { geral: 100 } },
    'Outro / Loja em geral': { arq: 'varejoGeral', comp: { geral: 100 } },
    'Bar / Restaurante / Lanchonete': { arq: 'restaurante', comp: { alim: 67, geral: 33 }, restaurante: true }
  };

  // ICMS por regime especial de alimentação (RDA) por UF — % sobre a receita
  P.rdaPorUf = { SP: 0.04, RJ: 0.03, MG: 0.03, ES: 0.032, RS: 0.035, PR: 0.032, SC: 0.032, BA: 0.04, PE: 0.0212, CE: 0.037, GO: 0.07, DF: 0.02, MT: 0.07, MS: 0.07, RN: 0.04, AL: 0.04, SE: 0.06, PI: 0.05, TO: 0.06, RO: 0.035, AC: 0.035, RR: 0.04, PA: 0.04, PB: 0.04, AM: 0.04, MA: 0.04, AP: 0.04 };
  // Antecipação de ICMS do Simples nas compras de outras UFs para revenda (LC 123, art. 13, § 1º, XIII, "g"; STF, Tema 517).
  // escopo: 'todas' | 'importados' (só as de 4%) | 'nao'; base: 'fora' (valor da operação × diferença) | 'dentro' (base dupla:
  // valor sem o ICMS de origem ÷ (1 − alíquota interna)); dispensaFornSN: não cobra quando o fornecedor é do Simples;
  // difMin: dispensa quando a diferença de alíquotas é igual ou menor que este valor. UFs sem regra conferida usam a regra geral.
  P.antecipacaoPadrao = { escopo: 'todas', base: 'fora', dispensaFornSN: false, difMin: 0, conferir: true, fonte: 'Regra geral (LC 123, art. 13, § 1º, XIII, "g"). Regra desta UF ainda não conferida — veja o RICMS do estado.' };
  P.antecipacaoUf = {
    SC: { escopo: 'importados', base: 'fora', dispensaFornSN: true, difMin: 0, fonte: 'RICMS/SC, art. 60, § 37 (Lei 10.297/96, art. 36, § 6º): só nas entradas interestaduais a 4%, base = valor da operação; não se aplica quando o remetente é do Simples (Consulta COPAT 41/2022).' },
    PR: { escopo: 'importados', base: 'fora', dispensaFornSN: true, difMin: 0, fonte: 'RICMS/PR: só nas aquisições interestaduais a 4%, fora da ST e de remetente do Simples; diferença carga interna − 4% (Consultas SEFA 124/2016 e 94/2022).' },
    RS: { escopo: 'todas', base: 'fora', dispensaFornSN: false, difMin: 0.06, fonte: 'RICMS/RS, Livro I, art. 46, § 4º: dispensa quando a diferença entre a alíquota interna e a interestadual é de até 6%, inclusive para o Simples. Confira a base aplicável.' },
    MG: { escopo: 'todas', base: 'dentro', dispensaFornSN: false, difMin: 0, fonte: 'RICMS/MG, art. 42, § 14 (Decreto 47.013/2016): todas as entradas interestaduais para comercialização, industrialização ou prestação de serviço, com cálculo por dentro e redução de base da operação interna (Consultas 119/2016 e 140/2018).' },
    SP: { escopo: 'nao', base: 'fora', dispensaFornSN: false, difMin: 0, fonte: 'SP não exige antecipação nas compras para revenda do Simples (o diferencial é só em uso, consumo e ativo; Respostas à Consulta 25982/2022 e 29508/2024).' },
    BA: { escopo: 'todas', base: 'fora', dispensaFornSN: false, difMin: 0, fonte: 'RICMS/BA, art. 332 (antecipação parcial): diferença entre a alíquota interna e a interestadual, sem agregar valor; a redução de base da operação interna vale. Há redução de 60% para ME comercial em compras direto da indústria — não aplicada aqui (SEFAZ-BA, Perguntas e respostas do Simples).' },
    MS: { escopo: 'todas', base: 'fora', dispensaFornSN: false, difMin: 0, fonte: 'Lei 1.810/97 (MS): antecipação da diferença entre a alíquota de MS e a de origem, sobre o valor da compra, sem margem de agregação.' },
    PE: { escopo: 'todas', base: 'fora', dispensaFornSN: false, difMin: 0, conferir: true, fonte: 'Decreto 44.650/2017 (PE), arts. 334 a 340: antecipação nas aquisições de outra UF, inclusive do Simples e MEI. Confira a base aplicável ao CNAE.' },
    ES: { escopo: 'todas', base: 'fora', dispensaFornSN: false, difMin: 0, conferir: true, fonte: 'Lei 11.181/2020 (ES), antecipação parcial: valor da operação × alíquota interna − ICMS destacado, para todos os regimes, nas mercadorias listadas em regulamento — confira se o produto está na lista.' },
    GO: { escopo: 'todas', base: 'fora', dispensaFornSN: false, difMin: 0, conferir: true, fonte: 'Decreto 9.104/2017 (GO): diferencial de alíquotas do Simples nas compras interestaduais, fora das com ST; usa coeficiente próprio sobre o valor da operação — confira o coeficiente.' },
    CE: { escopo: 'todas', base: 'fora', dispensaFornSN: false, difMin: 0, conferir: true, fonte: 'CE: antecipação nas compras de outra UF sem ST, recolhida antes da entrada (IN Sefaz-CE 88/2022, segundo fontes secundárias) — confira.' },
    MT: { escopo: 'todas', base: 'fora', dispensaFornSN: false, difMin: 0, conferir: true, fonte: 'MT: o diferencial de alíquotas e a antecipação ficam fora do Simples e seguem a Lei 7.098/98 e o RICMS/MT (Respostas à Consulta Sefaz-MT) — confira a regra do produto.' },
    RJ: { escopo: 'nao', base: 'fora', dispensaFornSN: false, difMin: 0, conferir: true, fonte: 'RJ: não há regra geral de antecipação nas compras para revenda do Simples; a cobrança na entrada é por ST de produtos específicos — confira o produto.' },
    AC: { escopo: 'todas', base: 'fora', dispensaFornSN: false, difMin: 0, conferir: true, fonte: 'AC: antecipação nas compras de outra UF, com dispensa para o Simples com receita de até R$ 120 mil/ano (fontes secundárias) — confira.' },
    AP: { escopo: 'todas', base: 'fora', dispensaFornSN: false, difMin: 0, conferir: true, fonte: 'AP: antecipação total ou parcial pela lista de produtos do estado — confira se o produto está na lista.' }
  };
  // Imposto Seletivo — alíquotas ad valorem de 2027 (MP 1.399/2026; LC 214, arts. 409 e seguintes). Incide uma vez, na
  // fabricação/importação (quem só revende não recolhe). Prefixo de NCM → alíquota. Cigarros têm parcela específica
  // (R$ por vintena sobre valor de referência) e não entram no cálculo automático — informe à mão.
  P.isAliquotas2027 = [
    ['22021000', 0.026, 'bebidas açucaradas'],
    ['2203', 0.042, 'cervejas'],
    ['2204', 0.08, 'vinhos'], ['2205', 0.08, 'vermutes'], ['2206', 0.08, 'outras bebidas fermentadas'],
    ['2208', 0.16, 'bebidas destiladas (conferir a faixa da MP: de 16% a 24%)']
  ];
  P.ufs = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'];
  P.aliquotaInternaIcms = { AC: 0.19, AL: 0.19, AP: 0.18, AM: 0.20, BA: 0.205, CE: 0.20, DF: 0.20, ES: 0.17, GO: 0.19, MA: 0.23, MT: 0.17, MS: 0.17, MG: 0.18, PA: 0.19, PB: 0.20, PR: 0.195, PE: 0.205, PI: 0.225, RJ: 0.22, RN: 0.20, RS: 0.17, RO: 0.195, RR: 0.20, SC: 0.17, SP: 0.18, SE: 0.20, TO: 0.20 };

  P.regimes = [
    { chave: 'simplesUnificado', label: 'Simples Nacional — dentro do DAS', curto: 'Simples Unificado', cor: '#16a34a' },
    { chave: 'simplesHibrido', label: 'Simples Nacional — fora do DAS', curto: 'Simples Híbrido', cor: '#0ea5e9' },
    { chave: 'lucroPresumido', label: 'Lucro Presumido', curto: 'Lucro Presumido', cor: '#7c3aed' },
    { chave: 'lucroReal', label: 'Lucro Real', curto: 'Lucro Real', cor: '#f59e0b' }
  ];

  G.RTParams = P;
  if (typeof module !== 'undefined' && module.exports) module.exports = P;
})(typeof globalThis !== 'undefined' ? globalThis : this);

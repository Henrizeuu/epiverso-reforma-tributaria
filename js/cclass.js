/* Consulta de cClassTrib por NCM/NBS + descrição + atividades da empresa.
 * Bases: tabela oficial de cClassTrib (js/cclass_base.js) e medicamentos CMED/Anvisa (js/anvisa_base.js).
 * Regras:
 *  - com atividades marcadas: valem só as possibilidades das atividades marcadas; se nenhuma se aplica ao NCM,
 *    tributação integral (000001);
 *  - sem atividades marcadas: só há benefício com EVIDÊNCIA (descrição do produto aderente ao item do anexo,
 *    item do anexo definido pelo próprio código NCM, ou medicamento identificado na base da CMED).
 *    Sem evidência = 000001, marcado "conferir". */
(function (G) {
  'use strict';
  const B = () => G.RTCClassBase;
  const AV = () => G.RTAnvisaBase;
  const tx = i => (i === undefined || i === null || i < 0) ? '' : B().textos[i];
  const STOP = new Set('de da do das dos e em para com sem a o as os por ou no na nos nas ao aos um uma que se ncm sh codigo codigos classificado classificados classificada classificadas posicao subposicao exceto inclusive outros outras tipo uso qualquer materia demais conforme requisitos legislacao especifica'.split(' '));
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/([a-z])(\d)|(\d)([a-z])/g, '$1$3 $2$4').replace(/[^a-z0-9 ]+/g, ' ');
  const stem = w => w.replace(/(oes|aes|ais|eis|is|es|s)$/, '').slice(0, 6);
  const tokens = s => norm(s).split(/\s+/).filter(w => w.length > 2 && !STOP.has(w) && !/^\d+$/.test(w)).map(stem).filter(w => w.length > 2 && !STOP.has(w));
  const cacheTok = new Map();
  const tokTexto = i => { if (!cacheTok.has(i)) cacheTok.set(i, new Set(tokens(tx(i)))); return cacheTok.get(i); };
  const NORMU = s => String(s || '').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Z0-9 +]/g, ' ').replace(/\s+/g, ' ').trim();

  /* Atividades da empresa → cClassTrib que dependem de quem vende / para quem vende.
   * restrita: só vale com a atividade marcada (no modo sem atividades fica como possibilidade "só com atividade"). */
  const ATIVIDADES = {
    cesta: { nome: 'Alimentação — cesta básica nacional (Anexo I, alíquota zero)', grupo: 'Alimentação', cods: ['200003'] },
    alimentos: { nome: 'Alimentação — alimentos para consumo humano (Anexo VII, redução de 60%)', grupo: 'Alimentação', cods: ['200034'] },
    hortifruti: { nome: 'Hortícolas, frutas e ovos (Anexo XV, alíquota zero)', grupo: 'Alimentação', cods: ['200014'] },
    inNatura: { nome: 'Produtos agropecuários, aquícolas, pesqueiros e extrativistas in natura', grupo: 'Alimentação', cods: ['200036'] },
    restaurante: { nome: 'Bares, restaurantes e lanchonetes (regime específico, redução de 40%)', grupo: 'Alimentação', cods: ['200047'], restrita: true },
    farmaceutico: { nome: 'Farmacêutico — medicamentos (drogarias, manipulação, distribuidoras, indústria)', grupo: 'Saúde', cods: ['200032', '200009', '200053'] },
    higieneLimpeza: { nome: 'Higiene pessoal e limpeza (Anexo VIII)', grupo: 'Saúde', cods: ['200035'] },
    higieneSaude: { nome: 'Higiene e saúde menstrual — absorventes e tampões (alíquota zero)', grupo: 'Saúde', cods: ['200013'] },
    disp: { nome: 'Dispositivos médicos — vendas gerais (Anexo IV, redução de 60%)', grupo: 'Saúde', cods: ['200030'] },
    equipMed: { nome: 'Dispositivos médicos do Anexo XII (alíquota zero)', grupo: 'Saúde', cods: ['200004'] },
    nutricao: { nome: 'Nutrição enteral e parenteral (Anexo VI)', grupo: 'Saúde', cods: ['200033'] },
    acessibilidade: { nome: 'Acessibilidade — pessoas com deficiência (Anexo V, redução de 60%)', grupo: 'Saúde', cods: ['200031'] },
    acessibilidadeZero: { nome: 'Acessibilidade — dispositivos do Anexo XIII (alíquota zero)', grupo: 'Saúde', cods: ['200007'] },
    emergencia: { nome: 'Situação de emergência de saúde pública reconhecida', grupo: 'Saúde', cods: ['200006', '200012'], restrita: true },
    publicoDisp: { nome: 'Vendas à administração pública — dispositivos médicos', grupo: 'Administração pública', cods: ['200005'], restrita: true },
    publicoMed: { nome: 'Vendas à administração pública — medicamentos', grupo: 'Administração pública', cods: ['200010'], restrita: true },
    publicoAcess: { nome: 'Vendas à administração pública — acessibilidade', grupo: 'Administração pública', cods: ['200008'], restrita: true },
    publicoNutri: { nome: 'Vendas à administração pública — nutrição enteral/parenteral', grupo: 'Administração pública', cods: ['200011'], restrita: true },
    defesa: { nome: 'Defesa e soberania nacional — fornecimento à administração pública (Anexo XI)', grupo: 'Administração pública', cods: ['200043'], restrita: true },
    ciber: { nome: 'Segurança da informação e cibernética (Anexo XI)', grupo: 'Serviços', cods: ['200044'], restrita: true },
    agro: { nome: 'Agronegócio — insumos agropecuários e aquícolas (Anexo IX)', grupo: 'Agro', cods: ['200038'], restrita: true },
    agroDif: { nome: 'Insumos agropecuários com diferimento (venda a produtor contribuinte)', grupo: 'Agro', cods: ['515001'], restrita: true },
    produtorRural: { nome: 'Fornecimento a produtor rural não contribuinte / cooperativa a associado', grupo: 'Agro', cods: ['200002', '200054'], restrita: true },
    combustDist: { nome: 'Combustíveis — distribuição e revenda (monofásico, cobrado anteriormente)', grupo: 'Combustíveis', cods: ['620006', '620003'], restrita: true },
    combustProd: { nome: 'Combustíveis — produção e importação (monofásico)', grupo: 'Combustíveis', cods: ['620001', '620002', '620004', '620005'], restrita: true },
    automotivo: { nome: 'Automóveis — venda a taxistas e pessoas com deficiência', grupo: 'Comércio', cods: ['200015'], restrita: true },
    editorial: { nome: 'Editorial — livros, jornais, periódicos e papel para impressão (imunidade)', grupo: 'Cultura', cods: ['410008'] },
    musica: { nome: 'Fonogramas e videofonogramas musicais nacionais (imunidade)', grupo: 'Cultura', cods: ['410009'], restrita: true },
    cultura: { nome: 'Produções artísticas, culturais, de eventos e audiovisuais (Anexo X)', grupo: 'Cultura', cods: ['200039'], restrita: true },
    educacao: { nome: 'Serviços de educação (Anexo II)', grupo: 'Serviços', cods: ['200028'] },
    saudeServ: { nome: 'Serviços de saúde humana (Anexo III)', grupo: 'Serviços', cods: ['200029'] },
    bensCapital: { nome: 'Aquisição de bens de capital (desoneração)', grupo: 'Regimes especiais', cods: ['550018'], restrita: true },
    reporto: { nome: 'Reporto — estrutura portuária e ferroviária', grupo: 'Regimes especiais', cods: ['550015'], restrita: true }
  };
  const ATIV_DO_COD = {}; Object.entries(ATIVIDADES).forEach(([k, a]) => a.cods.forEach(c => { (ATIV_DO_COD[c] = ATIV_DO_COD[c] || []).push(k); }));
  const RESTRITO = new Set(Object.values(ATIVIDADES).filter(a => a.restrita).flatMap(a => a.cods));

  // ---------- medicamentos (CMED/Anvisa) ----------
  function medicamento(ean, descricao) {
    const A = AV(); if (!A) return null;
    let reg = null, via = null;
    const e = String(ean || '').replace(/\D/g, '');
    if (e.length >= 8 && A.ean[e]) { reg = A.ean[e]; via = 'EAN ' + e; }
    if (!reg && descricao) {
      const w = NORMU(descricao).split(' ');
      for (const t of w.slice(0, 2)) if (t.length > 3 && A.nomes[t]) { const [s, c] = A.nomes[t]; reg = [s, c, t, '', '']; via = 'nome comercial'; break; }
      for (let n = 3; n >= 1 && !reg; n--) { const cand = w.slice(0, n).join(' '); const i = cand.length > 4 ? A.subst.indexOf(cand) : -1; if (i >= 0) { reg = [i, -1, cand, '', '']; via = 'princípio ativo'; } }
    }
    if (!reg) return null;
    const subst = A.subst[reg[0]], classe = reg[1] >= 0 ? A.classes[reg[1]] : '';
    const grupoZero = reg[1] >= 0 ? (A.gruposZero[String(reg[1])] || null) : null;
    const anexo = subst ? A.anexoXIVOriginal.some(x => x.length > 4 && (subst === x || subst.split(' + ').includes(x))) : false;
    return { substancia: subst, classe, produto: reg[2], tarja: reg[3], tipo: reg[4], via, grupoZero, anexoXIVOriginal: anexo };
  }

  // regras sem lista de NCM na tabela oficial (dependem de registro, cadastro ou da atividade)
  function regrasExtras(ncm, descricao, o) {
    const out = [];
    const ehMed = /^300[34]/.test(ncm) || /^30066/.test(ncm);
    if (ehMed) {
      const med = medicamento(o.ean, descricao);
      out.push({ cod: '200032', item: 'Medicamentos registrados na Anvisa ou produzidos por farmácias de manipulação (LC 214, art. 133)' + (med ? ` — ${med.substancia}${med.classe ? ' · ' + med.classe : ''} (${med.via})` : ''), cond: 'Produto com registro na Anvisa', score: med ? 0.8 : 0.6, med });
      const motivos = med ? [med.grupoZero ? 'classe terapêutica de ' + med.grupoZero : '', med.anexoXIVOriginal ? 'princípio ativo do Anexo XIV original' : ''].filter(Boolean) : [];
      out.push({ cod: '200009', item: 'Medicamentos com alíquota zero (art. 146 da LC 214, redação da LC 227/2026)' + (motivos.length ? ' — candidato: ' + motivos.join('; ') : ''), cond: 'Somente os medicamentos da lista oficial (ato conjunto MF/CGIBS, atualizada a cada 120 dias)', score: motivos.length ? (o.zeroCandidatos ? 0.95 : 0.4) : 0.05, med, candidatoZero: motivos.length > 0 });
    }
    if (/^3002/.test(ncm) && /vacin|soro|imunoglob|antiveneno|antiofid/i.test(descricao || '')) out.push({ cod: '200053', item: 'Soros e vacinas registrados na Anvisa', cond: 'Somente soros e vacinas', score: 0.8 });
    if (/^(0[1-9]|1\d|2[0-2])/.test(ncm)) out.push({ cod: '200047', item: 'Alimentos e bebidas fornecidos por bares e restaurantes (regime específico)', cond: 'Somente no fornecimento de alimentação por bares, restaurantes e similares', score: 0.5 });
    if (/^271012|^27101911|^27101921|^27101922|^2711|^22071010|^22072011|^3826/.test(ncm)) {
      ['620006', '620003', '620001', '620002'].forEach(c => out.push({ cod: c, item: 'Combustível sujeito à tributação monofásica (LC 214, art. 172)', cond: 'Conforme a posição na cadeia (produtor/importador, distribuidor, revendedor)', score: 0.5 }));
    }
    if (/^8703/.test(ncm)) out.push({ cod: '200015', item: 'Automóvel de passageiros de fabricação nacional', cond: 'Adquirido por taxista ou pessoa com deficiência/autismo', score: 0.5 });
    if (/^490[1-3]|^4801/.test(ncm)) out.push({ cod: '410008', item: 'Livros, jornais, periódicos e papel destinado à sua impressão (imunidade)', cond: '', score: 0.7 });
    if (/^8523/.test(ncm)) out.push({ cod: '410009', item: 'Fonogramas e videofonogramas musicais produzidos no Brasil', cond: 'Obras de autores/intérpretes brasileiros', score: 0.4 });
    return out;
  }

  const vigente = (ini, fim, data) => !data || ((!ini || ini <= data) && (!fim || fim >= data));
  // item do anexo definido pelo próprio código (ex.: "do código 1006.40.00") → o NCM já é a evidência
  function citaNcm(item, ncm) {
    const cods = (item.match(/\d{4}(\.\d{1,2}){0,2}/g) || []).map(c => c.replace(/\./g, '')).filter(c => c.length >= 4);
    // se o item junta códigos de posições diferentes (ex.: "bebidas lácteas" de 0403 e 2202), é a descrição que qualifica, não o NCM
    if (!cods.length || new Set(cods.map(c => c.slice(0, 4))).size > 1) return false;
    return cods.some(c => ncm.startsWith(c));
  }

  // a descrição do produto contradiz o texto do item do anexo (o NCM é o mesmo, mas o produto não é o descrito na lei)
  const sem = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  function contradiz(item, descricao, ncm) {
    const it = sem(item), d = sem(descricao);
    if (!d.trim()) return false;
    if (/pao (comumente )?denominado pao frances|pao frances/.test(it) && (!/\bpa(o|es)\b|cacetinho|bisnaguinha/.test(d) || /pizza|bolo|torta|biscoit|\bbisc\b|mistura|torrad|sonho|wafer|panetone|chocotone|rosca/.test(d))) return true;
    if (/frescas? ou refrigerad/.test(it) && /\bpassas?\b|\bsecas?\b|desidrat|cristaliz|\bcalda\b|conserva|doce de|geleia|compota/.test(d)) return true;
    if (/sem adicao de acucar/.test(it) && /\bcalda\b|xarope|adocad|acucarad|cristaliz|\bdoces?\b|geleia|compota/.test(d)) return true;
    if (/sementes e frutos oleaginosos/.test(it) && /^12/.test(ncm) && !/^120[1-7]/.test(ncm)) return true;
    return false;
  }

  /* possibilidades(ncm, descricao, {atividades:[...], data, ean, nbs, zeroCandidatos}) */
  function possibilidades(ncm, descricao, o = {}) {
    const base = B(); const n = String(ncm || '').replace(/\D/g, '');
    const ats = new Set(o.atividades || []);
    const tp = new Set(tokens(descricao));
    const regs = (o.nbs ? base.nbs[n] : base.ncm[n]) || [];
    const lista = [], vedados = new Set();
    for (const r of regs) {
      const [cod, perm, iItem, iCond, iExc, iObs, ini, fim] = r;
      const cl = base.classes[cod]; if (!cl) continue;
      if (!perm) { vedados.add(cod); continue; }
      const tItem = tokTexto(iItem);
      let inter = 0; tp.forEach(w => { if (tItem.has(w)) inter++; });
      const prim = tItem.size ? [...tItem][0] : null;
      let score = tp.size && tItem.size ? Math.max(inter / Math.min(tp.size, tItem.size), prim && tp.has(prim) ? 0.5 : 0) : 0;
      const item = tx(iItem), peloNcm = citaNcm(item, n);
      if (peloNcm) score = Math.max(score, 0.45);
      lista.push({ cod, cst: cl.cst, nome: cl.nome, redIbs: +cl.redIbs, redCbs: +cl.redCbs, tipoAliq: cl.tipoAliq, item, cond: tx(iCond), exc: tx(iExc), obs: tx(iObs), score, peloNcm, vigente: vigente(ini || cl.ini, fim || cl.fim, o.data), fonte: 'tabela' });
    }
    for (const e of regrasExtras(n, descricao, o)) {
      const cl = base.classes[e.cod]; if (!cl) continue;
      lista.push({ cod: e.cod, cst: cl.cst, nome: cl.nome, redIbs: +cl.redIbs, redCbs: +cl.redCbs, tipoAliq: cl.tipoAliq, item: e.item, cond: e.cond, exc: '', obs: '', score: e.score, peloNcm: false, vigente: vigente(cl.ini, cl.fim, o.data), fonte: 'regra', med: e.med, candidatoZero: e.candidatoZero });
    }
    const porCod = new Map();
    for (const p of lista) { const x = porCod.get(p.cod); if (!x || p.score > x.score) porCod.set(p.cod, Object.assign({}, p, { itens: (x ? x.itens : 0) + 1 })); else x.itens++; }
    const out = [...porCod.values()].filter(p => !vedados.has(p.cod) || p.fonte === 'regra');
    out.forEach(p => {
      p.atividades = ATIV_DO_COD[p.cod] || [];
      p.restrito = p.atividades.map(a => ATIVIDADES[a].nome);
      p.aplicavel = ats.size ? p.atividades.some(a => ats.has(a)) : !RESTRITO.has(p.cod);
      if (p.fonte !== 'regra' && contradiz(p.item, descricao, n)) { p.aplicavel = false; p.contradiz = true; }
    });
    out.sort((a, b) => (b.aplicavel - a.aplicavel) || (b.score - a.score) || (b.redIbs - a.redIbs));
    return out;
  }

  function integral() {
    const cl = B().classes['000001'];
    return { cod: '000001', cst: '000', nome: cl.nome, redIbs: 0, redCbs: 0, tipoAliq: cl.tipoAliq, item: 'Tributação integral', cond: '', exc: '', obs: '', score: 0, aplicavel: true, vigente: true, fonte: 'padrao', atividades: [], restrito: [] };
  }

  /* sugestão:
   *  - com atividades: a possibilidade das atividades marcadas (havendo várias, a de maior aderência à descrição);
   *  - sem atividades: só com evidência (aderência ≥ 34%, item definido pelo código NCM ou medicamento);
   *  - nada → 000001. Alíquota zero de medicamento só com a opção "zeroCandidatos" (a lista oficial ainda não saiu). */
  function sugerir(ncm, descricao, o = {}) {
    const ps = possibilidades(ncm, descricao, o);
    const ap = ps.filter(p => p.aplicavel && p.vigente && !(p.cod === '200009' && !(o.zeroCandidatos && p.candidatoZero)));
    const comAtiv = (o.atividades || []).length > 0;
    let s = null, confianca = ps.length ? 'conferir' : 'sem benefício';
    if (comAtiv) {
      if (ap.length) { s = ap[0]; confianca = (ap.length === 1 || s.score >= 0.34 || s.peloNcm) ? 'alta' : 'média'; }
      else if (!ps.some(p => p.vigente)) confianca = 'sem benefício';
      else confianca = 'sem benefício';
    } else {
      const ev = ap.filter(p => p.score >= 0.34 || p.peloNcm || (p.fonte === 'regra' && p.score >= 0.5));
      if (ev.length) { s = ev[0]; confianca = s.score >= 0.6 ? 'alta' : 'média'; }
    }
    if (!s) s = integral();
    const med = (ps.find(p => p.med) || {}).med || null;
    return { sugestao: s, possibilidades: ps, confianca, med, candidatoZero: ps.some(p => p.candidatoZero) };
  }

  const reducaoMedia = p => p ? (p.redIbs + p.redCbs) / 2 : 0;
  const classe = cod => B().classes[cod];
  const cst = c => (B().csts || []).find(x => x.cst === c);
  // atividades de cada segmento do simulador (tabela fixa: cada segmento marca as atividades em que o ramo atua;
  // sem atividade com benefício = alíquota padrão). Segmento fora da tabela: deduz pela composição típica.
  const ATIV_SEGMENTO = {
    'Supermercado / Hipermercado': ['cesta', 'alimentos', 'higieneLimpeza', 'higieneSaude', 'hortifruti'],
    'Mercado de vizinhança / Mercearia': ['cesta', 'alimentos', 'higieneLimpeza', 'higieneSaude'],
    'Atacarejo / Atacado (cash & carry)': ['cesta', 'alimentos', 'higieneLimpeza', 'higieneSaude'],
    'Loja de conveniência': ['cesta', 'alimentos'],
    'Açougue / Casa de carnes': ['cesta', 'alimentos'],
    'Peixaria': ['cesta', 'alimentos'],
    'Hortifrúti / Sacolão / Quitanda': ['hortifruti', 'cesta'],
    'Padaria / Confeitaria': ['cesta', 'alimentos', 'restaurante'],
    'Distribuidora / Atacado de alimentos': ['alimentos', 'cesta'],
    'Produtos naturais / Empório': ['cesta', 'alimentos'],
    'Farmácia / Drogaria': ['farmaceutico', 'higieneLimpeza', 'higieneSaude'],
    'Farmácia de manipulação': ['farmaceutico'],
    'Produtos médico-hospitalares': ['disp', 'equipMed', 'acessibilidade'],
    'Agropecuária / Casa agropecuária': ['agro', 'agroDif'],
    'Pet shop': [],
    'Indústria de alimentos': ['cesta', 'alimentos'],
    'Indústria farmacêutica': ['farmaceutico'],
    'Indústria de bebidas': ['alimentos'],
    'Indústria de cosméticos / higiene': ['higieneLimpeza', 'higieneSaude'],
    'Indústria em geral (sem redução)': [],
    'Vestuário / Moda / Calçados': [], 'Material de construção': [], 'Autopeças / Acessórios': [], 'Móveis / Decoração': [],
    'Eletrônicos / Informática': [], 'Papelaria': ['editorial'], 'Bebidas / Adega / Tabacaria': [],
    'Cosméticos / Perfumaria': ['higieneLimpeza', 'higieneSaude'], 'Ótica': [], 'Joalheria / Relojoaria': [], 'Floricultura': [],
    'Outro / Loja em geral': [], 'Bar / Restaurante / Lanchonete': ['restaurante']
  };
  function atividadesDoSegmento(seg) {
    if (ATIV_SEGMENTO[seg]) return ATIV_SEGMENTO[seg].slice();
    const s = G.RTParams && G.RTParams.segmentos && G.RTParams.segmentos[seg]; if (!s) return [];
    const out = new Set();
    const porComp = { cesta: ['cesta'], horti: ['hortifruti'], alim: ['alimentos'], higiene: ['higieneLimpeza', 'higieneSaude'], medic: ['farmaceutico', 'disp'], agro: ['agro'] };
    Object.keys(s.comp || {}).forEach(k => (porComp[k] || []).forEach(a => out.add(a)));
    if (s.restaurante) out.add('restaurante');
    return [...out];
  }

  G.RTCClass = { possibilidades, sugerir, reducaoMedia, classe, cst, ATIVIDADES, tokens, medicamento, atividadesDoSegmento };
})(typeof globalThis !== 'undefined' ? globalThis : this);

/* Classificação NCM → redução de IBS/CBS para o simulador.
 * Prioridade: 1) ajuste manual; 2) tabela oficial de cClassTrib (confiança alta/média);
 * 3) cClassTrib destacado nas notas de compra do mesmo NCM; 4) tabela oficial (confiança baixa/conferir);
 * 5) tributação integral. */
(function (G) {
  'use strict';
  function reducaoCClass(cc, pRed) {
    if (pRed !== undefined && pRed !== null && pRed !== '' && !isNaN(+pRed)) return +pRed;
    if (!cc) return null;
    const c = String(cc).padStart(6, '0');
    const cl = G.RTCClass && G.RTCClass.classe(c);
    if (cl) return (+cl.redIbs + +cl.redCbs) / 2;
    if (c.startsWith('000')) return 0;
    if (c.startsWith('410')) return 100;
    return null;
  }

  function classificar(ncm, ctx, descricao) {
    const n = String(ncm || '').replace(/\D/g, '');
    ctx = ctx || {};
    if (ctx.manual && ctx.manual[n] !== undefined) return { red: +ctx.manual[n], fonte: 'manual', rotulo: 'Ajuste manual' };
    // combustíveis e GLP (monofásico, LC 214, art. 172 e seguintes): IBS/CBS cobrados uma vez na produção/importação;
    // na revenda não há débito (e a compra não gera crédito). Só o produtor/importador tem débito.
    if (/^(271012|27101911|27101921|27101922|2711|22071010|22072011|3826)/.test(n) && !(ctx.atividades || []).includes('combustProd'))
      return { red: 100, fonte: 'oficial', rotulo: 'Combustível/GLP monofásico — IBS/CBS já cobrados na produção ou importação (LC 214, art. 172); revenda sem débito', cClassTrib: '620006', cst: '620', confianca: 'alta' };
    let of = null;
    if (G.RTCClass) {
      const r = G.RTCClass.sugerir(n, descricao || '', { atividades: ctx.atividades || [], ean: ctx.ean, zeroCandidatos: ctx.zeroCandidatos });
      const s = r.sugestao;
      of = { red: G.RTCClass.reducaoMedia(s), fonte: 'oficial', rotulo: `cClassTrib ${s.cod} — ${s.nome}${r.confianca !== 'alta' && r.confianca !== 'média' ? ' (conferir)' : ''}`, cClassTrib: s.cod, cst: s.cst, confianca: r.confianca, nPoss: r.possibilidades.length };
      if (r.confianca === 'alta' || r.confianca === 'média') return of;
    }
    if (ctx.compras && ctx.compras[n] && ctx.compras[n].n > 0) {
      const c = ctx.compras[n];
      const top = Object.entries(c.porCod || {}).sort((a, b) => b[1] - a[1])[0];
      const red = top ? reducaoCClass(top[0]) : null;
      if (red !== null) return { red, fonte: 'notas', rotulo: `cClassTrib ${top[0]} destacado nas notas de compra (${c.n} itens)`, cClassTrib: top[0] };
    }
    if (of) return of;
    return { red: 0, fonte: 'padrao', rotulo: 'Tributação integral (sem redução identificada)' };
  }

  G.RTNcm = { classificar, reducaoCClass };
})(typeof globalThis !== 'undefined' ? globalThis : this);

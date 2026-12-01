/* Consulta de regime tributário por CNPJ (Simples Nacional / MEI / regime normal).
 * APIs gratuitas e públicas, com fallback e cache local (localStorage):
 *  1) BrasilAPI (dados da Receita Federal)   https://brasilapi.com.br/api/cnpj/v1/{cnpj}
 *  2) CNPJ.ws público                          https://publica.cnpj.ws/cnpj/{cnpj}
 *  3) CNPJá aberto                             https://open.cnpja.com/office/{cnpj}
 * Os CNPJs consultados são os de fornecedores e clientes das planilhas carregadas. */
(function (G) {
  'use strict';
  const KEY = 'rt_cnpj_cache_v1';
  let cache = {};
  try { cache = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { cache = {}; }
  const salvar = () => { try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch (e) { } };
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  async function fetchJson(url, ms = 12000) {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
    try {
      const r = await fetch(url, { signal: ctl.signal, headers: { Accept: 'application/json' } });
      if (r.status === 429) return { erro: 429 };
      if (!r.ok) return { erro: r.status };
      return { dados: await r.json() };
    } catch (e) { return { erro: 'rede' }; } finally { clearTimeout(t); }
  }

  async function viaBrasilApi(c) {
    const r = await fetchJson('https://brasilapi.com.br/api/cnpj/v1/' + c);
    if (!r.dados) return r;
    const d = r.dados;
    return { ok: true, fonte: 'BrasilAPI', nome: d.razao_social, uf: d.uf, simples: d.opcao_pelo_simples === true, mei: d.opcao_pelo_mei === true, cnae: d.cnae_fiscal_descricao, cnaeCod: d.cnae_fiscal ? String(d.cnae_fiscal).padStart(7, '0') : '', cnaesSec: (d.cnaes_secundarios || []).filter(x => x && +x.codigo).map(x => ({ cod: String(x.codigo).padStart(7, '0'), desc: x.descricao })), situacao: d.descricao_situacao_cadastral };
  }
  async function viaCnpjWs(c) {
    const r = await fetchJson('https://publica.cnpj.ws/cnpj/' + c);
    if (!r.dados) return r;
    const d = r.dados, s = d.simples || {};
    return { ok: true, fonte: 'CNPJ.ws', nome: d.razao_social, uf: d.estabelecimento && d.estabelecimento.estado && d.estabelecimento.estado.sigla, simples: s.simples === 'Sim', mei: s.mei === 'Sim', cnae: d.estabelecimento && d.estabelecimento.atividade_principal && d.estabelecimento.atividade_principal.descricao, cnaeCod: String((d.estabelecimento && d.estabelecimento.atividade_principal && d.estabelecimento.atividade_principal.id) || '').replace(/\D/g, ''), cnaesSec: ((d.estabelecimento && d.estabelecimento.atividades_secundarias) || []).map(x => ({ cod: String(x.id || '').replace(/\D/g, ''), desc: x.descricao })) };
  }
  async function viaCnpja(c) {
    const r = await fetchJson('https://open.cnpja.com/office/' + c);
    if (!r.dados) return r;
    const d = r.dados, co = d.company || {};
    return { ok: true, fonte: 'CNPJá', nome: co.name, uf: d.address && d.address.state, simples: !!(co.simples && co.simples.optant), mei: !!(co.simei && co.simei.optant), cnae: d.mainActivity && d.mainActivity.text, cnaeCod: d.mainActivity && d.mainActivity.id ? String(d.mainActivity.id).padStart(7, '0') : '', cnaesSec: (d.sideActivities || []).map(x => ({ cod: String(x.id).padStart(7, '0'), desc: x.text })) };
  }

  async function consultar(cnpj, { forcar, completo } = {}) {
    const c = String(cnpj || '').replace(/\D/g, '').padStart(14, '0');
    if (c.length !== 14) return { ok: false, erro: 'CNPJ inválido' };
    if (!forcar && cache[c] && !(completo && cache[c].cnaeCod === undefined)) return cache[c];
    for (const f of [viaBrasilApi, viaCnpjWs, viaCnpja]) {
      for (let tent = 0; tent < 2; tent++) {
        const r = await f(c);
        if (r.ok) { r.em = Date.now(); cache[c] = r; salvar(); return r; }
        if (r.erro === 404) break;
        if (r.erro === 429) { await sleep(1500 * (tent + 1)); continue; }
        break;
      }
    }
    return { ok: false, erro: 'Não foi possível consultar' };
  }

  /* consulta uma lista com concorrência limitada; onProgress(feitos, total, cnpj, res) */
  async function consultarLote(lista, { concorrencia = 3, onProgress } = {}) {
    const uniq = [...new Set(lista.map(c => String(c).replace(/\D/g, '')).filter(c => c.length === 14))];
    const res = {}; let i = 0, feitos = 0;
    const worker = async () => {
      while (i < uniq.length) {
        const c = uniq[i++];
        const emCache = !!cache[c];
        res[c] = await consultar(c);
        feitos++; if (onProgress) onProgress(feitos, uniq.length, c, res[c]);
        if (!emCache) await sleep(350);
      }
    };
    await Promise.all(Array.from({ length: Math.min(concorrencia, uniq.length) }, worker));
    return res;
  }
  const doCache = c => cache[String(c).replace(/\D/g, '')];
  const limparCache = () => { cache = {}; salvar(); };

  G.RTCnpj = { consultar, consultarLote, doCache, limparCache };
})(typeof globalThis !== 'undefined' ? globalThis : this);

/* Leitor de XLSX/CSV em streaming, sem bibliotecas (usa DecompressionStream nativo do navegador).
 * Aguenta planilhas grandes (ex.: 200 MB de XML) lendo linha a linha e mantendo só as colunas pedidas. */
(function (G) {
  'use strict';
  const dec = s => s.indexOf('&') < 0 ? s : s.replace(/&(lt|gt|amp|quot|apos|#\d+|#x[0-9a-fA-F]+);/g, (m, e) => {
    if (e === 'lt') return '<'; if (e === 'gt') return '>'; if (e === 'amp') return '&'; if (e === 'quot') return '"'; if (e === 'apos') return "'";
    if (e[1] === 'x' || e[1] === 'X') return String.fromCharCode(parseInt(e.slice(2), 16));
    return String.fromCharCode(parseInt(e.slice(1), 10));
  });

  function lerZip(buf) {
    const dv = new DataView(buf), u8 = new Uint8Array(buf);
    let eocd = -1;
    for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 70000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) return lerZipLocal(buf); // zip incompleto (download interrompido): recupera pelas entradas locais
    const n = dv.getUint16(eocd + 10, true); let off = dv.getUint32(eocd + 16, true);
    const td = new TextDecoder('utf-8'); const ents = {};
    for (let k = 0; k < n; k++) {
      if (dv.getUint32(off, true) !== 0x02014b50) break;
      const metodo = dv.getUint16(off + 10, true), csize = dv.getUint32(off + 20, true), usize = dv.getUint32(off + 24, true);
      const nl = dv.getUint16(off + 28, true), el = dv.getUint16(off + 30, true), cl = dv.getUint16(off + 32, true), lho = dv.getUint32(off + 42, true);
      const nome = td.decode(u8.subarray(off + 46, off + 46 + nl));
      const lnl = dv.getUint16(lho + 26, true), lel = dv.getUint16(lho + 28, true);
      const ini = lho + 30 + lnl + lel;
      ents[nome] = { metodo, csize, usize, ini };
      off += 46 + nl + el + cl;
    }
    return ents;
  }
  function lerZipLocal(buf) {
    const dv = new DataView(buf), u8 = new Uint8Array(buf), td = new TextDecoder('utf-8'), ents = {};
    let off = 0, n = 0;
    while (off + 30 <= buf.byteLength && dv.getUint32(off, true) === 0x04034b50) {
      const flags = dv.getUint16(off + 6, true), metodo = dv.getUint16(off + 8, true);
      let csize = dv.getUint32(off + 18, true);
      const nl = dv.getUint16(off + 26, true), el = dv.getUint16(off + 28, true);
      const nome = td.decode(u8.subarray(off + 30, off + 30 + nl)), ini = off + 30 + nl + el;
      if ((flags & 8) && !csize) { // tamanho só no descritor: procura a próxima assinatura
        let j = ini; while (j + 4 <= buf.byteLength && !(u8[j] === 0x50 && u8[j + 1] === 0x4b && ((u8[j + 2] === 7 && u8[j + 3] === 8) || (u8[j + 2] === 3 && u8[j + 3] === 4)))) j++;
        csize = j - ini; if (u8[j + 2] === 7) j += 16; off = j;
      } else off = ini + csize + ((flags & 8) ? (dv.getUint32(ini + csize, true) === 0x08074b50 ? 16 : 12) : 0);
      if (ini + csize > buf.byteLength) break; // última entrada cortada
      ents[nome] = { metodo, csize, usize: 0, ini }; n++;
    }
    if (!n) throw new Error('Arquivo ZIP inválido ou corrompido.');
    Object.defineProperty(ents, '_incompleto', { value: true });
    return ents;
  }
  function streamEntrada(buf, e) {
    const blob = new Blob([new Uint8Array(buf, e.ini, e.csize)]);
    if (e.metodo === 0) return blob.stream();
    if (e.metodo === 8) return blob.stream().pipeThrough(new DecompressionStream('deflate-raw'));
    throw new Error('Compressão ZIP não suportada: ' + e.metodo);
  }
  async function textoEntrada(buf, e) {
    return await new Response(streamEntrada(buf, e)).text();
  }
  function colIndex(L) { let n = 0; for (let i = 0; i < L.length; i++) n = n * 26 + (L.charCodeAt(i) - 64); return n - 1; }

  /* lê a primeira planilha. onHeader(headers) → retorna lista de nomes de colunas a manter (ou null = todas).
   * onRow(obj) para cada linha (objeto {coluna: valor-string}). onProgress(frac). */
  async function lerXlsx(file, { onHeader, onRow, onProgress }) {
    const buf = await file.arrayBuffer();
    const ents = lerZip(buf);
    let sharedStrings = [];
    const ssName = Object.keys(ents).find(k => /xl\/sharedStrings\.xml$/i.test(k));
    if (ssName) {
      const xml = await textoEntrada(buf, ents[ssName]);
      const re = /<si>([\s\S]*?)<\/si>/g; let m;
      const reT = /<t[^>]*>([\s\S]*?)<\/t>/g;
      while ((m = re.exec(xml))) {
        let s = '', t; reT.lastIndex = 0;
        while ((t = reT.exec(m[1]))) s += t[1];
        sharedStrings.push(dec(s));
      }
    }
    // primeira planilha (pela ordem do workbook)
    let sheet = Object.keys(ents).filter(k => /xl\/worksheets\/sheet\d+\.xml$/i.test(k)).sort()[0];
    try {
      const wb = await textoEntrada(buf, ents['xl/workbook.xml']);
      const rels = await textoEntrada(buf, ents['xl/_rels/workbook.xml.rels']);
      const rid = (wb.match(/<sheet [^>]*r:id="([^"]+)"/) || [])[1];
      const tgt = rid && (rels.match(new RegExp('Id="' + rid + '"[^>]*Target="([^"]+)"')) || rels.match(new RegExp('Target="([^"]+)"[^>]*Id="' + rid + '"')) || [])[1];
      if (tgt) { const p = tgt.startsWith('/') ? tgt.slice(1) : 'xl/' + tgt.replace(/^\.\//, ''); if (ents[p]) sheet = p; }
    } catch (e) { /* usa sheet1 */ }
    if (!sheet) throw new Error('Planilha sem abas.');
    const e = ents[sheet];
    const reader = streamEntrada(buf, e).pipeThrough(new TextDecoderStream('utf-8')).getReader();
    let resto = '', headers = null, keepIdx = null, lidos = 0, total = e.usize || 1;
    const reCell = /<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
    const reV = /<v>([\s\S]*?)<\/v>/, reIs = /<t[^>]*>([\s\S]*?)<\/t>/g;
    const procRow = (rowXml) => {
      const vals = [];
      let m; reCell.lastIndex = 0;
      while ((m = reCell.exec(rowXml))) {
        const ci = colIndex(m[1]);
        if (keepIdx && !keepIdx.has(ci)) continue;
        const attrs = m[2], inner = m[3];
        if (inner === undefined) continue;
        const tt = (attrs.match(/t="(\w+)"/) || [])[1];
        let v;
        if (tt === 'inlineStr') { let s = '', t; reIs.lastIndex = 0; while ((t = reIs.exec(inner))) s += t[1]; v = dec(s); }
        else {
          const mv = reV.exec(inner); if (!mv) continue;
          v = mv[1];
          if (tt === 's') v = sharedStrings[+v];
          else if (tt === 'str') v = dec(v);
          else if (tt === 'b') v = v === '1' ? 'TRUE' : 'FALSE';
        }
        vals[ci] = v;
      }
      if (!headers) {
        headers = vals.map(x => (x || '').trim());
        const keep = onHeader ? onHeader(headers.slice()) : null;
        if (keep) { keepIdx = new Set(); headers.forEach((h, i) => { if (keep.includes(h)) keepIdx.add(i); }); }
        return;
      }
      const o = {};
      if (keepIdx) keepIdx.forEach(i => { if (vals[i] !== undefined) o[headers[i]] = vals[i]; });
      else headers.forEach((h, i) => { if (vals[i] !== undefined) o[h] = vals[i]; });
      onRow(o);
    };
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      lidos += value.length;
      let s = resto + value, pos = 0;
      for (;;) {
        const a = s.indexOf('<row', pos); if (a < 0) { pos = Math.max(pos, s.length - 5); break; }
        const tagEnd = s.indexOf('>', a); if (tagEnd < 0) { pos = a; break; }
        if (s[tagEnd - 1] === '/') { pos = tagEnd + 1; continue; } // <row/> vazia
        const b = s.indexOf('</row>', a);
        if (b < 0) { pos = a; break; }
        // linha vazia auto-fechada <row .../>
        procRow(s.slice(a, b));
        pos = b + 6;
      }
      resto = s.slice(pos);
      if (onProgress) onProgress(Math.min(0.99, lidos / total));
      if (resto.length > 50e6) throw new Error('Linha muito grande na planilha.');
    }
    if (onProgress) onProgress(1);
    return { headers };
  }

  async function lerCsv(file, { onHeader, onRow, onProgress }) {
    const txt = await file.text();
    const lines = txt.split(/\r?\n/);
    const sep = (lines[0].match(/;/g) || []).length > (lines[0].match(/,/g) || []).length ? ';' : ',';
    const split = l => { const out = []; let cur = '', q = false; for (let i = 0; i < l.length; i++) { const ch = l[i]; if (ch === '"') { if (q && l[i + 1] === '"') { cur += '"'; i++; } else q = !q; } else if (ch === sep && !q) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out; };
    const headers = split(lines[0]).map(h => h.trim());
    const keep = onHeader ? onHeader(headers.slice()) : null;
    for (let i = 1; i < lines.length; i++) {
      if (!lines[i]) continue;
      const v = split(lines[i]); const o = {};
      headers.forEach((h, k) => { if ((!keep || keep.includes(h)) && v[k] !== undefined && v[k] !== '') o[h] = v[k]; });
      onRow(o);
      if (onProgress && i % 5000 === 0) onProgress(i / lines.length);
    }
    if (onProgress) onProgress(1);
    return { headers };
  }

  async function lerPlanilha(file, cb) {
    if (/\.csv$|\.txt$/i.test(file.name)) return lerCsv(file, cb);
    return lerXlsx(file, cb);
  }

  // arquivos .zip (ex.: lote de XMLs): devolve [{ nome, texto() }] das entradas, abrindo zips dentro de zips
  async function abrirZip(file, filtro = /\.xml$/i) {
    const out = [];
    const abrir = async (buf, prefixo) => {
      const ents = lerZip(buf); if (ents._incompleto) out.incompleto = true;
      for (const [nome, e] of Object.entries(ents)) {
        if (/\/$/.test(nome)) continue;
        if (/\.zip$/i.test(nome)) { const b2 = await new Response(streamEntrada(buf, e)).arrayBuffer(); await abrir(b2, prefixo + nome + '/'); }
        else if (filtro.test(nome)) out.push({ nome: prefixo + nome, texto: () => textoEntrada(buf, e) });
      }
    };
    await abrir(await file.arrayBuffer(), '');
    return out;
  }
  G.RTXlsx = { lerPlanilha, lerXlsx, lerCsv, abrirZip, dec };
})(typeof globalThis !== 'undefined' ? globalThis : this);

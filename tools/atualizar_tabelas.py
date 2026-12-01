"""Atualiza TODAS as tabelas do sistema a partir das fontes oficiais.

  python tools/atualizar_tabelas.py            -> baixa tudo e regenera js/*_base.js e versoes.json
  python tools/atualizar_tabelas.py --offline  -> só reprocessa arquivos já baixados em tools/cache/

Fontes:
  1. Tabela de Classificação Tributária do IBS/CBS (cClassTrib, CST, anexos NCM/NBS) — Portal DF-e / SVRS
  2. Lista de preços de medicamentos (PMC) — CMED / Anvisa (EAN, substância, classe terapêutica, tarja)
  3. Referência: Anexo XIV original da LC 214/2025 (revogado pela LC 227/2026) — tools/dados/
Roda semanalmente pelo GitHub Actions (.github/workflows/atualizar-tabelas.yml).
"""
import json, os, re, sys, datetime, hashlib, urllib.request, unicodedata

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
CACHE = os.path.join(AQUI, 'cache'); os.makedirs(CACHE, exist_ok=True)
JS = os.path.join(RAIZ, 'js')
UA = {'User-Agent': 'Mozilla/5.0 (atualizador de tabelas fiscais)'}
OFFLINE = '--offline' in sys.argv
HOJE = datetime.date.today().isoformat()

def baixar(url, destino):
    if OFFLINE and os.path.exists(destino):
        return destino
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=180) as r, open(destino, 'wb') as f:
        f.write(r.read())
    return destino

def sha(path):
    return hashlib.sha256(open(path, 'rb').read()).hexdigest()[:16]

def norm(s):
    s = unicodedata.normalize('NFD', str(s or '').upper())
    return re.sub(r'\s+', ' ', re.sub(r'[^A-Z0-9 +]', ' ', ''.join(c for c in s if unicodedata.category(c) != 'Mn'))).strip()

DATA_RE = re.compile(r'\d{4}-\d{2}-\d{2}')

def preservar_se_igual(caminho, antigo, chave):
    """Se o arquivo regenerado só difere do anterior nas datas, mantém o anterior (sem commit à toa)."""
    if antigo is None:
        versoes.setdefault(chave, {})['mudou'] = True
        return True
    novo = open(caminho, encoding='utf-8').read()
    if DATA_RE.sub('', novo) == DATA_RE.sub('', antigo):
        open(caminho, 'w', encoding='utf-8').write(antigo)
        return False
    return True

def ler(caminho):
    return open(caminho, encoding='utf-8').read() if os.path.exists(caminho) else None

versoes = {}
vpath = os.path.join(RAIZ, 'versoes.json')
if os.path.exists(vpath):
    versoes = json.load(open(vpath, encoding='utf-8'))

# ---------------- 1) cClassTrib (SVRS) ----------------
def atualizar_cclass():
    url = 'https://dfe-portal.svrs.rs.gov.br/DFE/ClassificacaoTributaria'
    arq = baixar(url, os.path.join(CACHE, 'svrs_classificacao.html'))
    destino = os.path.join(JS, 'cclass_base.js'); antigo = ler(destino)
    sys.argv_bak = sys.argv
    import importlib.util
    spec = importlib.util.spec_from_file_location('build_cclass', os.path.join(AQUI, 'build_cclass.py'))
    sys.argv = ['build_cclass.py', arq]
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
    sys.argv = sys.argv_bak
    if preservar_se_igual(destino, antigo, 'cclass') or 'cclass' not in versoes:
        versoes['cclass'] = {'fonte': url, 'atualizadoEm': HOJE, 'hash': sha(destino)}
        print('cClassTrib: tabela NOVA gravada')
    else:
        print('cClassTrib: sem mudança na fonte oficial')

# ---------------- 2) CMED / Anvisa ----------------
ZERO_CLASSES = {  # art. 146 LC 214 (redação LC 227/2026): destinação terapêutica com alíquota zero
    'A10': 'diabetes', 'C1': 'cardiovascular', 'C2': 'cardiovascular', 'C3': 'cardiovascular', 'C4': 'cardiovascular',
    'C6': 'cardiovascular', 'C7': 'cardiovascular', 'C8': 'cardiovascular', 'C9': 'cardiovascular', 'C10': 'cardiovascular', 'C11': 'cardiovascular',
    'L1': 'oncologia', 'L01': 'oncologia', 'L2': 'oncologia', 'J5C': 'HIV/aids e IST'}

def grupo_zero(classe):
    c = str(classe or '').strip().upper()
    for k in sorted(ZERO_CLASSES, key=len, reverse=True):
        if c.startswith(k):
            return ZERO_CLASSES[k]
    return None

def atualizar_cmed():
    import openpyxl
    pagina = 'https://www.gov.br/anvisa/pt-br/assuntos/medicamentos/cmed/precos'
    html = baixar(pagina, os.path.join(CACHE, 'cmed_precos.html'))
    links = re.findall(r'href="([^"]*lista_pmc_[^"]*\.xlsx[^"]*)"', open(html, encoding='utf-8', errors='ignore').read())
    if not links:
        raise RuntimeError('Link da lista PMC não encontrado na página da CMED')
    url = links[0] if links[0].startswith('http') else 'https://www.gov.br' + links[0]
    arq = baixar(url, os.path.join(CACHE, 'cmed_pmc.xlsx'))
    wb = openpyxl.load_workbook(arq, read_only=True)
    ws = wb['Lista PMC'] if 'Lista PMC' in wb.sheetnames else wb.worksheets[-1]
    ws.reset_dimensions()
    linhas = ws.iter_rows(values_only=True)
    h = [str(x or '').strip() for x in next(linhas)]
    col = lambda nome: next(i for i, x in enumerate(h) if norm(x).startswith(norm(nome)))
    iS, iP, iA, iC, iT, iR, iTarja, iLista = col('SUBST'), col('PRODUTO'), col('APRESENTA'), col('CLASSE TERAP'), col('TIPO DE PRODUTO'), col('REGISTRO'), col('TARJA'), col('LISTA DE CONCESS')
    iEans = [i for i, x in enumerate(h) if norm(x).startswith('EAN')]
    subst, sidx, classes, cidx = [], {}, [], {}
    def S(v):
        v = norm(v)
        if v not in sidx: sidx[v] = len(subst); subst.append(v)
        return sidx[v]
    def C(v):
        v = str(v or '').strip()
        if v not in cidx: cidx[v] = len(classes); classes.append(v)
        return cidx[v]
    ean, nomes = {}, {}
    n = 0
    for r in linhas:
        if not r or not r[iS]:
            continue
        n += 1
        reg = [S(r[iS]), C(r[iC]), norm(r[iP])[:40], str(r[iTarja] or '').replace('Tarja ', '')[:20], str(r[iT] or '')[:12]]
        for i in iEans:
            e = re.sub(r'\D', '', str(r[i] or ''))
            if len(e) >= 8 and e not in ean:
                ean[e] = reg
        p = norm(r[iP]).split(' ')[0] if r[iP] else ''
        if p and len(p) > 3:
            nomes.setdefault(p, set()).add((reg[0], reg[1]))
    # nomes de produto ambíguos (mais de uma substância) ficam fora do índice por nome
    nomes_ok = {k: list(v)[0] for k, v in nomes.items() if len({x[0] for x in v}) == 1}
    zero = {i: grupo_zero(c) for i, c in enumerate(classes) if grupo_zero(c)}
    # referência: Anexo XIV original (revogado) — substâncias
    txt = open(os.path.join(AQUI, 'dados', 'anexo_xiv_lc214_original.txt'), encoding='utf-8').read()
    corpo = txt.split('NCM/SH', 1)[1]
    itens = re.findall(r'\d+ ([^\d][^0-9]*?) (\d{4}\.\d{2}\.\d{2})', corpo)
    anexo14 = sorted({norm(d) for d, _ in itens})
    base = {'versao': HOJE, 'fonte': 'CMED/Anvisa — Lista de Preços de Medicamentos (PMC): ' + url.split('/')[-3 if url.endswith('/file') else -1],
            'subst': subst, 'classes': classes, 'gruposZero': {str(k): v for k, v in zero.items()}, 'ean': ean, 'nomes': nomes_ok,
            'anexoXIVOriginal': anexo14,
            'nota': 'Alíquota zero (art. 146 LC 214, redação da LC 227/2026): lista oficial por ato conjunto MF/CGIBS a cada 120 dias. Enquanto não publicada, o sistema indica candidatos pela classe terapêutica da CMED e pelo Anexo XIV original (revogado).'}
    out = os.path.join(JS, 'anvisa_base.js'); antigo = ler(out)
    with open(out, 'w', encoding='utf-8') as fh:
        fh.write('/* Base de medicamentos (CMED/Anvisa) — gerada por tools/atualizar_tabelas.py em ' + HOJE + ' */\n')
        fh.write('(function(G){G.RTAnvisaBase=' + json.dumps(base, ensure_ascii=False, separators=(',', ':')) + ';})(typeof globalThis!=="undefined"?globalThis:this);\n')
    if not preservar_se_igual(out, antigo, 'anvisa') and 'anvisa' in versoes:
        print('CMED/Anvisa: sem mudança na fonte oficial')
        return
    versoes['anvisa'] = {'fonte': url, 'atualizadoEm': HOJE, 'hash': sha(arq), 'apresentacoes': n, 'eans': len(ean), 'substancias': len(subst), 'anexoXIVOriginal': len(anexo14)}
    print('CMED:', n, 'apresentações,', len(ean), 'EANs,', len(subst), 'substâncias; Anexo XIV original:', len(anexo14), 'itens')

erros = []
for nome, f in [('cClassTrib', atualizar_cclass), ('CMED/Anvisa', atualizar_cmed)]:
    try:
        f()
    except Exception as e:
        erros.append(f'{nome}: {e}')
        print('ERRO', nome, e)
versoes['verificadoEm'] = datetime.datetime.now().isoformat(timespec='seconds')
versoes['erros'] = erros
json.dump(versoes, open(vpath, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
with open(os.path.join(JS, 'versoes.js'), 'w', encoding='utf-8') as fh:
    fh.write('(function(G){G.RTVersoes=' + json.dumps(versoes, ensure_ascii=False) + ';})(typeof globalThis!=="undefined"?globalThis:this);\n')
print('versoes.json atualizado', 'com erros' if erros else 'sem erros')
sys.exit(1 if len(erros) == 2 else 0)

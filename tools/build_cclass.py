"""Gera js/cclass_base.js a partir da Tabela de Classificação Tributária oficial
(Portal DF-e / SVRS — https://dfe-portal.svrs.rs.gov.br/DFE/ClassificacaoTributaria).

Uso: python tools/build_cclass.py page.html   (HTML salvo da página oficial)
     python tools/build_cclass.py cclass.json (JSON já extraído)
"""
import json, sys, os, datetime

src = sys.argv[1]
if src.endswith('.html'):
    s = open(src, encoding='utf-8').read()
    ini = s.index('[', s.index('dadosOriginais'))
    data, _ = json.JSONDecoder().raw_decode(s[ini:])
else:
    data = json.load(open(src, encoding='utf-8'))

textos, tidx = [], {}
def T(v):
    if v is None or v == '':
        return -1
    v = ' '.join(str(v).split())
    if v not in tidx:
        tidx[v] = len(textos); textos.append(v)
    return tidx[v]

dia = lambda d: (d or '')[:10] or None
csts, classes, ncm, nbs = [], {}, {}, {}
for c in data:
    csts.append({'cst': c['Cst'], 'nome': c['NomeCst'], 'exigeTrib': c.get('IndExigeTrib'), 'redBc': c.get('IndReducaoBc'),
                 'redAliq': c.get('IndReducaoAliq'), 'transfCred': c.get('IndTransferenciaCred'), 'diferimento': c.get('IndDiferimento'),
                 'monofasica': c.get('IndMonofasica'), 'credPresZfm': c.get('IndCredPresIbsZfm'), 'ajusteCompet': c.get('IndAjusteCompet')})
    for f in c.get('ClassificacoesTributarias') or []:
        cod = f['CodClassTrib']
        classes[cod] = {
            'cst': f['Cst'], 'nome': ' '.join((f.get('NomeReduzido') or '').split()), 'desc': ' '.join((f.get('NomeClassTrib') or '').split()),
            'redIbs': f.get('PercRedIbs') or 0, 'redCbs': f.get('PercRedCbs') or 0, 'tipoAliq': f.get('TipoAliq'),
            'tribRegular': f.get('IndTribRegular'), 'credPres': f.get('IndPermiteCredPres'), 'estornoCred': f.get('IndEstornoCred'),
            'nfe': f.get('IndNfe'), 'nfce': f.get('IndNfce'), 'nfse': f.get('IndNfse'), 'cte': f.get('IndCte'),
            'mono': bool(f.get('IndMonoVal') or f.get('IndMonoRetem') or f.get('IndMonoRet') or f.get('IndMonoDif')),
            'anexo': f.get('NroAnexo'), 'ini': dia(f.get('DthIniVig')), 'fim': dia(f.get('DthFimVig')),
            'url': f.get('TexUrlLegislacao'), 'regCbs': T(f.get('TexRegCbs')), 'regIbs': T(f.get('TexRegIbs')),
            'tpRbSn': f.get('TipoRbSn'), 'tpDoacao': f.get('TipoDoacao')
        }
        for a in f.get('Anexos') or []:
            cod_nm = (a.get('CodNcmNbs') or '').strip()
            if not cod_nm:
                continue
            reg = [cod, 0 if a.get('TipoPermissao') == 'VEDADO' else 1, T(a.get('DescItemAnexo')), T(a.get('DescCondicao')), T(a.get('DescExcecao')), T(a.get('Observacao')), dia(a.get('DthIniVig')), dia(a.get('DthFimVig'))]
            (ncm if a.get('TipoCodigo') == 'NCM' else nbs).setdefault(cod_nm, []).append(reg)

base = {'versao': datetime.date.today().isoformat(), 'fonte': 'Tabela de Classificação Tributária do IBS e da CBS — Portal DF-e (SVRS) / Informe Técnico 2025.002',
        'tiposAliquota': {'1': 'Fixa', '2': 'Padrão', '3': 'Sem alíquota', '4': 'Uniforme nacional', '5': 'Uniforme setorial'},
        'csts': csts, 'classes': classes, 'ncm': ncm, 'nbs': nbs, 'textos': textos}
out = os.path.join(os.path.dirname(__file__), '..', 'js', 'cclass_base.js')
with open(out, 'w', encoding='utf-8') as fh:
    fh.write('/* Base oficial de cClassTrib (CST, reduções, indicadores e listas de NCM/NBS dos anexos da LC 214/2025).\n'
             ' * Fonte: ' + base['fonte'] + '. Gerado por tools/build_cclass.py em ' + base['versao'] + '. */\n')
    fh.write('(function(G){G.RTCClassBase=' + json.dumps(base, ensure_ascii=False, separators=(',', ':')) + ';})(typeof globalThis!=="undefined"?globalThis:this);\n')
print('classes', len(classes), 'ncm', len(ncm), 'nbs', len(nbs), 'textos', len(textos), 'bytes', os.path.getsize(out))

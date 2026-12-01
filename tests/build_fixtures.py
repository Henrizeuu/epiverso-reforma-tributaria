"""Gera tests/fixtures.json a partir das simulações de referência
(entrada + resultado esperado por regime/ano/linha).
Remove nomes de empresa, CNPJ e ids."""
import json, glob, os, sys

src = sys.argv[1]
out = []
for f in sorted(glob.glob(os.path.join(src, 'sim_*.json')) + glob.glob(os.path.join(src, 'exp_*.json'))):
    d = json.load(open(f, encoding='utf-8'))
    if 'result' in d:
        d = d['result']
    if not isinstance(d, dict) or 'projecaoPorRegime' not in d:
        continue
    inp = dict(d['inputs'])
    for k in ('empresaId', 'nomeCenario', 'dadosDetalhado', 'procedencia', 'observacaoComposicao'):
        inp.pop(k, None)
    esperado = {}
    for reg, anos in d['projecaoPorRegime'].items():
        esperado[reg] = {}
        for y in anos:
            esperado[reg][str(y['ano'])] = {
                'total': y['valorMensal'], 'elegivel': y['elegivel'],
                'linhas': {it['codigo']: it['valor'] for it in (y['detalhe'] or [])}
            }
    out.append({
        'nome': os.path.basename(f).replace('.json', ''),
        'modo': d.get('modo') or inp.get('modo'),
        'inputs': inp,
        'aliquotasReferencia': d.get('aliquotasReferencia'),
        'esperado': esperado,
        'melhoresPorAno': d.get('melhoresPorAno'),
        'recomendacao': d.get('recomendacaoMigracao'),
        'cargaHoje': d.get('cargaHoje'),
        'gatilhos': d.get('gatilhos'),
        'cenarioOtimizado': d.get('cenarioOtimizado'),
    })
json.dump(out, open(sys.argv[2], 'w', encoding='utf-8'), ensure_ascii=False)
print(len(out), 'fixtures')

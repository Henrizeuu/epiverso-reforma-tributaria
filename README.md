# Epiverso — Planejamento da Reforma Tributária

Sistema web (roda 100% no navegador, sem servidor e sem instalação) para:

1. **Simulador de regimes 2027–2033** — compara Simples Nacional dentro do DAS, Simples Nacional fora do DAS (híbrido), Lucro Presumido e Lucro Real ano a ano na transição da LC 214/2025 (CBS, IBS, IS, extinção gradual de ICMS/ISS), com recomendação, oportunidades de otimização, split payment, memória de cálculo e laudo.
2. **Consulta cClassTrib em lote** — para cada produto (NCM + descrição) lista todas as possibilidades de CST/cClassTrib da tabela oficial, sugere a classificação para o contexto da operação, calcula as alíquotas efetivas e confere o cClassTrib informado nas notas.

## Como usar

Abra `index.html` no Chrome/Edge, ou sirva a pasta:

```
python -m http.server 8777
```
e acesse `http://localhost:8777/index.html`.

### Simulador
- **Rápido:** escolha o segmento e preencha (ou não) as premissas — tudo aceita qualquer valor, em % ou em R$.
- **Detalhado:** suba as planilhas de documentos fiscais (DFe "Itens das notas" e/ou "Notas", NF-e e NFC-e, vendas e compras juntas). O sistema remove canceladas, identifica o CNPJ da empresa, classifica cada item por CFOP (venda, devolução, transferência, remessa, bonificação, compra…), monta faturamento por mês, RBT12, compras, fornecedores do Simples, clientes PJ e o mix de NCM com a redução da LC 214.
- **Planilha padrão:** para estados que não exportam nesse formato, baixe o modelo no modo detalhado, preencha uma linha por item de nota e suba. O botão "Exportar estes dados na planilha padrão" converte qualquer importação para o modelo.
- **Relatórios:** laudo resumido e relatório detalhado (imprimir/PDF ou .doc) e detalhamento em Excel (.xlsx).

### Consulta cClassTrib
Upload (planilha de itens, planilhas DFe, planilha padrão ou XMLs de NF-e/NFC-e) → Empresa → Atividades (como a empresa atua: farmacêutico, higiene e limpeza, cesta básica, alimentos, dispositivos médicos, agro, combustíveis, editorial, vendas ao governo etc.) → Resultado → exportação em Excel.

- **Com atividades marcadas:** cada NCM recebe só as possibilidades das atividades da empresa; nenhuma se aplica = tributação integral (000001).
- **Sem atividades:** benefício só com evidência (descrição aderente ao item do anexo, item definido pelo próprio NCM ou medicamento identificado); sem evidência = 000001, marcado para conferir.
- **Medicamentos:** NCM 3003, 3004 e 3006.60 → 200032 (60%). O produto é identificado na base CMED/Anvisa pelo EAN ou pelo nome comercial/princípio ativo; candidatos à alíquota zero do art. 146 (classe terapêutica ou Anexo XIV original) ficam sinalizados e só viram 200009 se a opção for marcada, até a publicação da lista oficial.

## Arquivos aceitos na simulação
Informe primeiro o CNPJ do cliente: é por ele que o sistema separa vendas (emitidas pelo cliente) de compras (recebidas). Depois suba, na mesma leva: planilhas DFe "Itens das notas" e "Notas" (.xlsx/.csv), a planilha padrão do sistema ou XMLs de NF-e/NFC-e soltos ou em .zip (inclusive zip dentro de zip). Canceladas (protocolo ou evento 110111) e notas repetidas entre arquivos são removidas; zips incompletos são recuperados até onde dá. Se os arquivos só tiverem vendas, compras e fornecedores ficam pela média do setor.

## Fontes de dados e atualização automática
- **cClassTrib/CST:** tabela oficial de Classificação Tributária do IBS e da CBS (Portal DF-e / SVRS), com as listas de NCM/NBS dos anexos da LC 214/2025.
- **Medicamentos:** lista de preços da CMED/Anvisa (EAN, princípio ativo, classe terapêutica, tarja, tipo) e o Anexo XIV original da LC 214 como referência (`tools/dados/`).
- **Atualização:** `python tools/atualizar_tabelas.py` baixa as fontes oficiais e regenera `js/cclass_base.js`, `js/anvisa_base.js`, `js/versoes.js` e `versoes.json` (só grava se a fonte mudou). O GitHub Actions (`.github/workflows/atualizar-tabelas.yml`) roda isso toda segunda-feira e faz commit quando há tabela nova; também dá para rodar manualmente em Actions → "Atualizar tabelas oficiais" → Run workflow. As versões aparecem em Parâmetros e atividades.
- **Simples Nacional:** anexos I a V da LC 123/2006 e partilha 2027–2033 da LC 214/2025.
- **Regime de fornecedores/clientes:** campo "SN/SNA do emitente" das planilhas; quando não existe, consulta pública gratuita de CNPJ (BrasilAPI → CNPJ.ws → CNPJá), com cache local.

## Validação e limites
- `node tests/validate.js` compara o motor com as simulações de referência (71 sintéticas + 23 de casos reais mantidas só localmente): **97,8%** dos totais regime × ano ficam dentro de 0,1%. As diferenças restantes estão todas no Simples fora do DAS (híbrido), em casos de borda:
  - **Exportação no híbrido:** a referência reduz o débito como se a exportação saísse da parte sem redução do mix, mas não faz isso no Presumido nem no Real. Mantivemos o mesmo critério nos três regimes.
  - **Indústria incentivada da Zona Franca de Manaus:** o ICMS excluído da base do IBS/CBS no híbrido difere (até 0,6%; 1,4% na 6ª faixa).
  - **Anexo I na 6ª faixa (híbrido, 2027–2032):** débito de IBS/CBS diferente (até 2,1%).
  - **Uma simulação de versão antiga da referência**, que aplicava o redutor do mix também ao crédito de fornecedores do Simples. As versões mais novas não aplicam.
- O sistema é ferramenta de **projeção para planejamento**. Laudo, resultado, planilha e consulta trazem o aviso de limitações e responsabilidade: a regulamentação ainda está em curso, as alíquotas de 2027–2033 são de referência, a classificação deve ser confirmada item a item e o parecer é do profissional responsável.

## Imposto Seletivo
Alíquotas ad valorem de 2027 da MP 1.399/2026 em `P.isAliquotas2027` (bebidas açucaradas 2,6%, cervejas 4,2%, vinhos e fermentadas 8%, destilados 16% a conferir). O importador soma só as vendas de produção própria (CFOP x101, x401…) desses NCMs — quem revende não recolhe IS. Cigarros (parcela específica por vintena) ficam para preenchimento manual. O IS entra na base do IBS/CBS.

## ICMS pelas planilhas
- **Vendas na UF:** alíquota efetiva que os fornecedores do regime normal da mesma UF praticam para o NCM (com redução de base). ST e isenção também são reconhecidas pelas compras do NCM. Sem compra do NCM, usa a alíquota padrão da UF (`P.aliquotaInternaIcms`, tabela mantida à mão).
- **Vendas para outra UF:** destinatário com CNPJ paga a interestadual (12%; 7% do Sul/Sudeste, exceto ES, para N/NE/CO e ES; 4% para importados de origem 1, 2, 3 e 8 — Res. Senado 22/1989 e 13/2012). Destinatário com CPF: alíquota interna do destino (interestadual + DIFAL, EC 87/2015).
- **Crédito:** ICMS destacado nas compras sem ST, mais o crédito do Simples (CSOSN 101).
- **Antecipação (só nos regimes do Simples):** compras de outra UF para revenda, sem ST. Vira custo no Simples (LC 123, art. 13, § 1º, XIII, "g"; STF, Tema 517). A regra de cada UF fica em `P.antecipacaoUf` (`js/params.js`): escopo (todas as compras, só importados a 4% ou não cobra), base por fora (valor × diferença) ou por dentro (base dupla), dispensa para fornecedor do Simples e dispensa por diferença mínima. Conferidas na legislação: SC e PR (só 4%, sem fornecedor do Simples), RS (dispensa até 6%), MG (todas, por dentro), SP (não cobra na revenda), BA e MS (todas, por fora). Com regra registrada mas marcada "conferir" (fontes secundárias ou lista de produtos): PE, ES, GO, CE, MT, RJ (sem regra geral), AC e AP. As demais (AL, AM, DF, MA, PA, PB, PI, RN, RO, RR, SE, TO) usam a regra geral, também marcada "conferir". Tudo pode ser ajustado na simulação.
- **Simples Unificado (dentro do DAS):** as reduções e alíquotas zero de IBS/CBS da LC 214 não se aplicam — a LC 123 não prevê segregação de IBS/CBS no DAS (art. 18, § 4º-A), e o benefício de cesta básica do art. 18, § 20-B alcança só PIS, COFINS e ICMS. A redução só existe no Simples Híbrido (IBS/CBS pelo regime regular, LC 214, art. 41, § 3º). A exportação é imune (LC 214, art. 79).
- **Venda a não contribuinte em outra UF:** interestadual + DIFAL com base dupla (LC 87, art. 13, § 1º, com a LC 190/2022).
- Limites: não conhece benefícios estaduais (crédito presumido, TTD), contribuinte com CNPJ sem inscrição estadual nem FCP.

## Validação da classificação (NCM → redução)
`node tests/validate_cclass.js --detalhe` compara a classificação com classificações de referência guardadas em `tests/cclass_privado.json` (fora do git, porque vem de produtos de clientes). Hoje: 16.060 produtos de farmácia e 243 NCMs de mercearia, com 97,5% de concordância na redução. As divergências restantes são casos em que seguimos o texto oficial: fraldas (9619.00.00, 60% — Anexo VIII), luvas de procedimento (dispositivo médico, 60%), GLP (monofásico, revenda sem débito) e coco ralado (0801.1, alíquota zero).
As atividades de cada segmento seguem a tabela `ATIV_SEGMENTO` em `js/cclass.js`.

## Integração com o Epiverso
`js/bridge.js` (carregado antes de tudo) é o ponto de integração. Se ele definir `window.EPIVERSO_BRIDGE`, os clientes vêm do cadastro do Epiverso e as simulações são salvas lá: `listarClientes`, `criarCliente`, `listarSimulacoes`, `salvarSimulacao`, `excluirSimulacao`, `dadosEscritorio`. O navegador guarda só o rascunho e as preferências. XML e planilhas nunca são gravados. O roteiro completo para a IA do Epiverso está em `PROMPT_EPIVERSO.md`.

## Estrutura
| Arquivo | Conteúdo |
|---|---|
| `js/params.js` | tabelas do Simples, presunções, alíquotas de referência, médias setoriais |
| `js/engine.js` | motor de cálculo dos 4 regimes |
| `js/cclass_base.js` / `js/cclass.js` | base oficial de cClassTrib e motor da consulta (atividades, evidência, medicamentos) |
| `js/anvisa_base.js` / `js/versoes.js` | base CMED/Anvisa e versões das tabelas (geradas) |
| `tools/atualizar_tabelas.py` | atualizador das tabelas oficiais |
| `js/xlsx.js` | leitor de XLSX/CSV em streaming (sem bibliotecas) |
| `js/importer.js` | análise das planilhas fiscais |
| `js/app.js`, `js/consulta.js`, `js/report.js` | telas, relatórios e exportações |
| `tests/validate.js` | valida o motor contra as simulações de referência (`node tests/validate.js`; 71 casos sintéticos no repositório — casos de clientes reais ficam só em `tests/fixtures_privadas.json`, fora do git) |
| `tests/test_import.js` | testa o importador com uma pasta de planilhas |

Os dados (empresas, simulações, ajustes) ficam no `localStorage` do navegador; use "Backup (.json)" para guardar.

Ao publicar uma alteração, troque o `?v=` dos `<script>` e do CSS no `index.html` (ex.: `?v=20261201c` → `?v=20261202a`). Assim o navegador baixa os arquivos novos em vez de usar os guardados em cache.

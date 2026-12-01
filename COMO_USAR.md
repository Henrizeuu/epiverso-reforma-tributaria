# Epiverso — Planejamento da Reforma Tributária · Como usar

Sistema web (HTML + JavaScript, sem instalação) com dois módulos:
1. **Simulador da Reforma**: compara Simples Unificado, Simples Híbrido, Lucro Presumido e Lucro Real de 2027 a 2033 e recomenda o regime.
2. **Consulta cClassTrib em lote**: classifica os produtos (NCM) pela tabela oficial da LC 214 e exporta a planilha.

## Como colocar no ar
- **Uso local:** abra o `index.html` no Chrome ou no Edge atualizados.
- **Site:** publique a pasta em qualquer hospedagem estática (GitHub Pages, Netlify, servidor próprio). Não precisa de servidor de aplicação nem de banco de dados.
- **Dados:** os dados ficam **no navegador de quem usa** (localStorage). Em "Simulações", use **Backup (.json)** para guardar e levar para outro computador.

## O que fica salvo
- **XML e planilhas nunca são gravados:** são lidos na memória do navegador e descartados ao sair da página.
- **Salvar uma simulação guarda só dados:** as premissas (faturamento, compras, atividades, composição por NCM), o resultado resumido e um resumo da importação (períodos, totais e quantidade de notas). Cada simulação ocupa de 3 a 60 KB.
- **Sozinho:** o sistema guarda clientes e simulações no navegador.
- **Integrado ao Epiverso:** clientes e simulações ficam no Epiverso (`js/bridge.js` e `PROMPT_EPIVERSO.md`).

## Simulação passo a passo
1. **Nova simulação → CNPJ do cliente.** Nome, UF, regime, CNAE, segmento e atividade principal vêm do cadastro público.
2. **Método "Detalhado".** Suba juntos:
   - planilhas DFe ("Itens das notas", de preferência, e/ou "Notas", de vendas e de compras), ou a planilha padrão do sistema (botão "Baixar planilha padrão");
   - ou XMLs de NF-e/NFC-e, soltos ou em .zip.
3. **O que se preenche sozinho:**
   - faturamento, RBT12, devoluções, exportação e compras;
   - fornecedores e clientes PJ fora ou dentro do Simples;
   - atividades (revenda, produção própria e serviço, pelo CFOP);
   - composição da receita por NCM;
   - ICMS estimado (débito × crédito);
   - antecipação de ICMS (regra da UF);
   - Imposto Seletivo (só para quem produz).
4. **Revise o que as notas não trazem:** folha, margem e ICMS efetivo real (apuração/SPED). Também confira as regras marcadas "conferir".
5. **Resultado → Laudo / Relatório detalhado / Exportar (.xlsx).**

## Regras importantes já embutidas
- **Simples Unificado (DAS):** as reduções e alíquotas zero de IBS/CBS não se aplicam dentro do DAS (LC 123, art. 18, § 4º-A; LC 214, art. 41). Elas só existem no Simples Híbrido e nos regimes regulares.
- **Alíquotas:**
  - CBS de referência de 11,3% (cálculo do TCU); em 2027 e 2028 a CBS é a referência menos 0,1 ponto e o IBS é 0,1% (EC 132, art. 127);
  - IBS pleno de 2033 é estimativa;
  - todas são editáveis nas premissas.
- **Combustíveis e GLP:** são monofásicos, então a revenda não tem débito de IBS/CBS.
- **Bar, restaurante, hotelaria, parques e agência de turismo:** regimes específicos com redução de 40%.
- **Medicamentos:** base CMED/Anvisa atualizada semanalmente (EAN e princípio ativo); 60% de redução; alíquota zero só para a lista oficial.
- **Imposto Seletivo (MP 1.399/2026):** incide uma vez, na fabricação ou importação, e entra na base do IBS/CBS. Cigarros têm parcela específica: informe à mão.
- **ICMS:** alíquota por NCM pelas compras; interestadual de 4%, 7% ou 12%; DIFAL com base dupla para não contribuinte.
- **Antecipação:** regra de cada UF, conferida para SC, PR, RS, MG, SP, BA e MS; editável na simulação.

## Confiabilidade
- **Motor de cálculo:** validado contra 94 simulações de referência, com 97,8% dos totais dentro de 0,1%.
- **Classificação de produtos:** 97,5% de concordância em 16.303 itens; as divergências restantes seguem o texto oficial.
- **Atualização das tabelas oficiais:** cClassTrib (SVRS) e CMED/Anvisa são atualizadas por `tools/atualizar_tabelas.py`, que roda toda semana no GitHub Actions.

## Responsabilidade
O sistema é uma ferramenta de apoio ao planejamento. Resultados dependem das premissas e dos dados informados e devem ser revisados por profissional habilitado. As regras estaduais (antecipação, benefícios, regimes especiais) mudam com frequência; confira a legislação da UF do cliente.

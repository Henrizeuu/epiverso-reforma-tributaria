# Prompt — integrar o módulo "Reforma Tributária" no Epiverso

> Cole este texto na IA que trabalha no código do Epiverso, junto com o zip deste módulo.

---

Você vai integrar ao Epiverso o módulo **Planejamento da Reforma Tributária**, que está neste zip. Ele tem o simulador de regimes 2027–2033 e a Consulta cClassTrib em lote. O módulo é HTML + JavaScript puro (sem build, sem framework) e já está pronto e validado. **Não reescreva o módulo e não altere o motor de cálculo.** O trabalho é só integrar.

## Objetivo
1. O módulo abre dentro do Epiverso, como um item de menu (ex.: "Reforma Tributária"), para o usuário logado.
2. Os **clientes vêm do cadastro de clientes que o Epiverso já tem**.
3. As **simulações ficam salvas no banco do Epiverso**, por escritório/usuário. Salvam só os dados da simulação.
4. **Nunca salvar XML, planilha ou qualquer arquivo enviado.** O módulo lê os arquivos na memória do navegador e os descarta. Não crie endpoint de upload nem armazenamento de arquivos para ele.

## Como embutir
- Sirva a pasta do módulo como estática **no mesmo domínio do Epiverso** (ex.: `/reforma/`). Abra em rota própria ou em `<iframe src="/reforma/index.html">`. No mesmo domínio, os `fetch` com cookie de sessão funcionam sem CORS.
- O módulo carrega `js/bridge.js` antes de todos os outros scripts. **Este é o único arquivo que você implementa.** Nele, defina `window.EPIVERSO_BRIDGE` chamando a API do Epiverso. O contrato está comentado no próprio arquivo:
  - `listarClientes()` → `[{ id, cnpj, nome, uf, regimeAtual, segmento?, cnae?, cnaeCod? }]`
    - `regimeAtual` aceita o texto do Epiverso ("Simples Nacional", "MEI", "Lucro Presumido", "Lucro Real"). O módulo converte.
    - `cnpj` pode vir com ou sem máscara.
  - `criarCliente({ cnpj, nome, uf, regimeAtual })` → `{ id }`: o usuário digitou um CNPJ que não está no cadastro. Crie o cliente no Epiverso, respeitando as regras do cadastro.
  - `listarSimulacoes()` → lista de registros do escritório do usuário.
  - `salvarSimulacao(registro)` → `{ id }`: cria ou atualiza pelo `registro.id` (upsert).
  - `excluirSimulacao(id)`
  - `dadosEscritorio()` → `{ escritorio, responsavel, registro, cidade }`: aparece no laudo; use os dados do escritório/contador logado.
- Com a ponte definida, o módulo **deixa de guardar clientes e simulações no navegador**. Ele mantém só o rascunho da tela e as preferências no localStorage (poucos KB), além de um cache de consultas públicas de CNPJ.

## Banco de dados (sugestão)
Tabela `reforma_simulacoes`:

| coluna | tipo | observação |
|---|---|---|
| id | texto (PK) | vem do módulo (`registro.id`) |
| escritorio_id / tenant_id | FK | isolamento multiempresa: **sempre filtrar pelo escritório do usuário logado** |
| cliente_id | FK → clientes | `registro.empresaId` (id do cliente do Epiverso) |
| cnpj | texto | `registro.cnpj`, só dígitos |
| nome | texto | nome do cenário |
| form | JSON | premissas da simulação: faturamento, compras, atividades, composição por NCM etc. |
| resumo | JSON | regime recomendado, economia, médias 2030–2033 |
| importacao_resumo | JSON | resumo do que foi lido das notas: períodos, totais, contagens (não é o arquivo) |
| criada_em / atualizada_em | data-hora | |

- Um registro costuma ter de 3 a 60 KB (a composição por NCM é a maior parte). Limite o corpo em ~1 MB.
- Valide no servidor que o `cliente_id` pertence ao escritório do usuário.

## Endpoints (sugestão)
- `GET /api/clientes` (já existe?) → mapear para o formato acima.
- `POST /api/clientes` → para `criarCliente`.
- `GET /api/reforma/simulacoes`
- `PUT /api/reforma/simulacoes/:id`
- `DELETE /api/reforma/simulacoes/:id`
- `GET /api/escritorio`
- Todos autenticados pela sessão do Epiverso e filtrados por escritório.

## Rede e segurança
- O navegador consulta APIs públicas de CNPJ (`brasilapi.com.br`, `publica.cnpj.ws`, `open.cnpja.com`). Se o Epiverso tiver Content-Security-Policy, libere esses domínios em `connect-src`. Também libere `fonts.googleapis.com` e `fonts.gstatic.com`.
- Não há chave de API nem segredo no módulo.

## Regras para não quebrar
- Não edite `js/engine.js`, `js/params.js`, `js/cclass.js`, `js/ncm.js` nem `js/importer.js`. Se precisar, rode `node tests/validate.js` antes e depois (hoje: 97,5% com os casos do repositório).
- `js/cclass_base.js`, `js/anvisa_base.js` e `js/versoes.js` são gerados por `tools/atualizar_tabelas.py`. Mantenha a atualização semanal (GitHub Actions ou cron) e não edite à mão.
- Ao publicar uma versão nova do módulo, troque o `?v=` dos `<script>` e do CSS no `index.html` (cache do navegador).
- Interface em português do Brasil; estética Epiverso (preto e branco). O CSS do módulo é `css/app.css`.
- Não cite nomes de fornecedores ou concorrentes no código nem na interface.

## Pronto quando
- O item de menu abre o módulo logado.
- A lista de empresas mostra os clientes do Epiverso.
- Salvar uma simulação grava uma linha em `reforma_simulacoes`, e ela reaparece ao recarregar a página ou trocar de computador.
- Excluir apaga do banco.
- Subir XML ou planilha **não** cria nenhum arquivo no servidor nem no storage.
- O laudo sai com os dados do escritório.

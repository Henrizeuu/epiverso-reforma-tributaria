/* Ponte com o sistema hospedeiro (Epiverso).
 * Sozinho (sem esta ponte), o simulador guarda clientes e simulações no navegador (localStorage).
 * Integrado, defina window.EPIVERSO_BRIDGE aqui: clientes vêm do cadastro do Epiverso e as simulações são salvas lá.
 * XML e planilhas NUNCA são gravados — são lidos na memória do navegador e descartados.
 *
 * Contrato (todas opcionais; podem devolver Promise):
 *   listarClientes()          → [{ id, cnpj, nome, uf, regimeAtual: 'Simples Nacional'|'Lucro Presumido'|'Lucro Real', segmento?, cnae?, cnaeCod? }]
 *   listarSimulacoes()        → [registro]
 *   salvarSimulacao(registro) → { id? }   (registro: { id, empresaId, cnpj, nome, criadaEm, atualizadaEm?, form, resumo, importacaoResumo })
 *   excluirSimulacao(id)
 *   criarCliente({ cnpj, nome, uf, regimeAtual }) → { id }   (CNPJ digitado que ainda não está no cadastro)
 *   dadosEscritorio()         → { escritorio, responsavel, registro, cidade }   (usado no laudo)
 *
 * Exemplo (API do Epiverso no mesmo domínio, sessão por cookie):
 *
 * window.EPIVERSO_BRIDGE = {
 *   listarClientes: () => fetch('/api/clientes', { credentials: 'include' }).then(r => r.json()),
 *   listarSimulacoes: () => fetch('/api/reforma/simulacoes', { credentials: 'include' }).then(r => r.json()),
 *   salvarSimulacao: reg => fetch('/api/reforma/simulacoes/' + encodeURIComponent(reg.id), { method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(reg) }).then(r => r.json()),
 *   excluirSimulacao: id => fetch('/api/reforma/simulacoes/' + encodeURIComponent(id), { method: 'DELETE', credentials: 'include' }),
 *   dadosEscritorio: () => fetch('/api/escritorio', { credentials: 'include' }).then(r => r.json())
 * };
 */

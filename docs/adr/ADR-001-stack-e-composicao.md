# ADR-001 · Stack e composição do módulo do Grupo 3

- **Status:** aceito pelo grupo, aguardando validação do professor
- **Data:** 04/12/2026
- **Grupo:** 3 · Robô UR3e e Montagem (Bancada 3)

## Contexto

Os três documentos da disciplina indicam frameworks diferentes para o Grupo 3:

| Documento | Indicação |
|---|---|
| Runbook Sprint 1 (seção 3) | React + TypeScript + Vite como stack comum, Node 20, monorepo, Single-SPA com Import Map |
| Sprint 2 (quadro 1) | Vue.js 3 / Svelte sugerido para o Grupo 3 |
| Sprint 3 (atividade 6.1) | Código de referência em React com TypeScript (`useState`, `useRef`, `useEffect`, arquivo `usePosicaoRobo.ts`) |

Os frameworks vistos em aula são Bootstrap e React.

## Decisão

1. **React 19 + TypeScript + Vite 6** para o módulo `frontend/robo`. É a stack comum do Runbook, a do código de referência da Sprint 3 e um dos frameworks da aula. O hook `usePosicaoRobo.ts` segue a referência linha a linha.
2. **Bootstrap 5.3** para grid, navegação, tabelas e botões, com o `theme.css` compartilhado por cima para as cores industriais.
3. **Three.js 0.169** para o gêmeo 3D da bancada, aproveitado da versão anterior do projeto.
4. **Composição:** Single-SPA com Import Map. O build gera `robo-spa.js` com `bootstrap`, `mount` e `unmount`. Fallback: o mesmo build também gera o `index.html` isolado na porta 8082.
5. **Dados:** o módulo não abre conexão. Ele escuta `smart40:telemetria` e `smart40:conexao`, que o App Shell publica.
6. **Somente leitura:** a Sprint 3 proíbe tags de escrita. O módulo não tem nenhum comando.

## Consequências

- Se o professor exigir Vue/Svelte, a troca fica só na camada de componentes. Continuam valendo contrato, store do barramento, regras (`lib/posicao.ts`, `config/*`), simulador e 3D, que não dependem do React.
- O Bootstrap injetado pelo `robo-spa.js` é global. Se o App Shell já carregar o Bootstrap, ele passa `incluirBootstrap: false` no `mount`.

# Smart 4.0 · Planta N2 · Grupo 3 · Módulo do Braço Robótico UR3e

Módulo micro-frontend do **Teach Pendant web do UR3e** da Bancada 3 (Montagem), com gêmeo 3D da bancada. Segue as três Sprints da disciplina Frameworks Front-End:

- Runbook da Sprint 1: contrato, mocks, nenhum comando físico.
- Sprint 2: micro-frontends, WebSocket com token, theme.css, Codespaces, CI e Vercel.
- Sprint 3: conectividade com a Planta N2 e honestidade de dados.

A documentação completa está em `docs/Documentacao-Grupo3-Sprints.pdf`.

| | |
|---|---|
| Stack | React 19 + TypeScript + Vite 6 · Bootstrap 5.3 · Three.js 0.169 ([ADR-001](docs/adr/ADR-001-stack-e-composicao.md)) |
| Porta | 8082 (módulo) · 8080 (mock WebSocket) |
| Integração | `remoteEntry.js` (Module Federation, `name: "smart40"`, expose `"."`) carregado pelo App Shell do [estacao-smart](https://github.com/ffe-senai/estacao-smart) na pasta `cobot-ur/` · legado: `robo-spa.js` (Single-SPA) |
| Dados | Escuta `smart40:telemetria` e `smart40:conexao` publicados pelo App Shell. Não abre conexão própria |
| Comandos | **Nenhum.** Somente leitura (Sprint 3) |
| Token do simulador | `unidade1-grupo3` |

## Como rodar

```bash
npm ci
npm run mock          # simulador WebSocket :8080 (perfil completo, 20 % de velocidade)
npm run dev           # módulo :8082 → http://localhost:8082
npm run check         # lint + tipos (contrato do CI do estacao-smart)
npm run build         # gera dist/remoteEntry.js na raiz
npm run ci            # lint + tipos + testes + build
```

- `npm run mock:bancada` simula o programa padrão: só rotina, execução e garra.
- Teclas no terminal do mock: `f` fora de faixa · `t` temperatura > 50 °C · `e` emergência · `c` congelar telemetria · `r` ruído · `j` sem juntas · `s` status.
- Sem o mock, o módulo usa o mesmo gerador dentro do navegador. Para forçar: `http://localhost:8082/?fonte=local`. Para ver o perfil da bancada: `?fonte=local&perfil=bancada`.
- Rota de diagnóstico: `http://localhost:8082/#/diagnostico`.
- No Codespaces as portas 8080 e 8082 são encaminhadas automaticamente. Use a URL `wss://…-8080.app.github.dev` em `VITE_WS_URL` (veja `.env.example`).

## Integração com o App Shell (estacao-smart)

O módulo é um *remote* de Module Federation, conforme o guia "Próximos Passos - Integrar Módulo" do [estacao-smart](https://github.com/ffe-senai/estacao-smart#próximos-passos---integrar-módulo):

| Regra | Onde |
|---|---|
| `name: "smart40"`, `filename: "remoteEntry.js"`, `exposes: { ".": "./src/ModuleBridge.tsx" }`, `dts: false`, sem `shared`, `base: "./"` | `frontend/robo/vite.config.ts` |
| `createBridgeComponent` do `@module-federation/bridge-react/v19` | `frontend/robo/src/ModuleBridge.tsx` |
| `package.json` + `package-lock.json` na raiz, scripts `check` (lint e tipagem) e `build` | raiz do repositório |
| O `build` gera `dist/remoteEntry.js` | `dist/` na raiz |

O App Shell monta cada módulo num Shadow DOM. Por isso o `ModuleBridge` coloca o CSS (Bootstrap, `theme.css` e `robo.css`) num `<style>` dentro da árvore do módulo e acrescenta `:host` aos seletores `:root`, `html` e `body` (`src/lib/shadowCss.ts`).

Para testar com o App Shell local:

```bash
npm run build && npm run preview          # módulo em http://localhost:8082/remoteEntry.js
```

No `app-shell/.env` do estacao-smart:

```bash
G3_ENTRY="http://localhost:8082/remoteEntry.js"
```

Em Teste e Desenvolvimento, a variável `G3_ENTRY` fica em **Settings → Secrets and variables → Actions → Variables** do estacao-smart. Em Produção o CI usa `https://g3.ffe-senai.com.br/remoteEntry.js`.

**Pendente:** o novo App Shell publica os eventos do pacote `@ffe-senai/smart40` (`smart40:robot.telemetry`). O módulo ainda escuta `smart40:telemetria` e `smart40:conexao` (contrato v1 do grupo); dentro do App Shell ele fica em "CONECTANDO" até ganhar um adaptador para o novo contrato.

### Legado: Single-SPA

O build continua gerando `robo-spa.js` (`bootstrap` / `mount` / `unmount`) para o shell mínimo de teste:

```bash
npm run build && npm run preview
npx serve tools/app-shell-teste -l 9000
```

Depois, abra `http://localhost:9000`.

## Sprint 3 · Definição de Pronto

| Item | Status |
|---|---|
| Mostradores X, Y, Z em tempo real com o robô físico | PASS WITH LIMITATION: pronto com simulador; o programa padrão não expõe XYZ |
| Barras J1 a J6 respondem suavemente | PASS WITH LIMITATION: simulador; juntas indisponíveis na bancada |
| Garra laranja ao segurar a lâmina | PASS WITH LIMITATION: vídeo com a bancada pendente |
| Emergência paralisa os mostradores | PASS |
| Porta 8082 e integração com o App Shell | PASS WITH LIMITATION: testado com `tools/app-shell-teste` |

O detalhamento está em [`docs/evidence/sprint3/grupo3/STATUS.md`](docs/evidence/sprint3/grupo3/STATUS.md).

## Tabela de tags (Sprint 3, seção 5)

A tabela está em [`docs/sprint3-tabela-de-tags.md`](docs/sprint3-tabela-de-tags.md) e em `frontend/robo/src/config/tags.ts`.

**Situação: rascunho, não assinada.** Até a assinatura o grupo desenvolve só com o simulador.

Registro da confirmação (passo 4):

- Data: ____/____/______
- Responsável: ______________________

## Limites do envelope (atividade 6.4)

Os limites ficam em `frontend/robo/src/config/envelope.ts`: X e Y de −500 a +500 mm, Z de 0 a 600 mm. A fonte é a tabela "Mapeamento Telemétrico do Robô UR3e" da Sprint 3.

**Pendente:** os limites reais do UR instalado, a serem informados pelo instrutor.

## Desempenho (atividade 6.6)

Medição de 10 minutos em 04/12/2026: aba Executar com o 3D visível, mock no perfil completo. O arquivo completo é `docs/evidence/sprint3/grupo3/medicao-desempenho-10min.json`.

| Métrica | Resultado |
|---|---|
| Pacotes recebidos / descartados | 1200 / 0 (2 por segundo) |
| Intervalo médio entre pacotes | 500 ms |
| Memória JS do módulo (início → fim, máximo) | 27.9 → 16.6 MB, máximo 27.9 MB |
| Ouvintes do barramento (início → fim) | 2 → 2 |
| Nós do DOM | constantes |
| FPS | média 8.8: **servidor sem GPU**, 3D desenhado por software (SwiftShader); o gêmeo entrou sozinho no modo leve |

Resultado: sem vazamento de memória e sem listeners duplicados.

**Pendente:** repetir num computador com GPU, com o botão "Medir 10 minutos" da rota de diagnóstico, para registrar o FPS real (DoD > 30 FPS).

## Segurança

- Somente leitura: nenhum comando ao robô ou ao CLP. O mock responde `REJECTED` a qualquer mensagem.
- Nenhuma credencial industrial no navegador. Nenhum endereço da rede privada nem source map no bundle; o CI verifica.
- A tela não substitui o Teach Pendant nem o circuito de segurança. Primeiro teste em 20 % de velocidade, fora do raio de 500 mm.

## Estrutura

```
packages/contracts   contrato global v1 (TypeScript)
packages/ui          theme.css
packages/simulador   gerador de telemetria (Smart40.urp + cinemática UR3e)
mock/                mock_server_smart40.js (WebSocket :8080)
frontend/robo/       módulo do Grupo 3 (:8082) · build em dist/ na raiz
tools/app-shell-teste shell mínimo (Single-SPA legado) para testar a integração
docs/                ADR, tabela de tags, evidências e documentação em PDF
legado/              gêmeo 3D anterior (arquivo único), para comparação
```

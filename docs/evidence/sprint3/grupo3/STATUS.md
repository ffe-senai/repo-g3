# Sprint 3 · Grupo 3 · Status das evidências

Data: 04/12/2026. Ambiente de teste: mock e simulador no navegador; bancada física ainda não utilizada.

Padrão de status: PASS · PASS WITH LIMITATION · BLOCKED · FAIL.

## Rubrica (seção 8)

| Critério | Peso | Status | Evidência |
|---|---|---|---|
| Tabela de tags do robô assinada | 15 | **BLOCKED** | `docs/sprint3-tabela-de-tags.md`: rascunho, aguarda o instrutor |
| Posição real exibida com suavização | 20 | **PASS WITH LIMITATION** | `usePosicaoRobo.ts`, testes e `capturas/01`; vídeo com o robô em duas posições pendente |
| Ausência de dado tratada de forma explícita | 20 | **PASS** | `capturas/08-perfil-bancada-campos-indisponiveis.png` e testes |
| Indicador de garra coerente com o estado real | 15 | **PASS WITH LIMITATION** | `capturas/02` e `03`; vídeo abrindo e fechando pelo Teach Pendant pendente |
| Validação de faixa funcionando | 15 | **PASS** | `capturas/04-alerta-fora-de-faixa.png` (X = 812,4 mm injetado no simulador) |
| Desempenho estável em dez minutos | 10 | **PASS WITH LIMITATION**: estável em 10 min (memória e ouvintes); FPS a medir num computador com GPU | `medicao-desempenho-10min.json` e README |
| Nenhum comando enviado ao robô ou ao CLP | 5 | **PASS** | Revisão de código: o módulo não tem envio; `teste-handshake-mock.txt` mostra o mock recusando comandos |

## Definição de Pronto (seção 5)

| Item | Status |
|---|---|
| 1. Mostradores X, Y, Z em tempo real com o robô físico | PASS WITH LIMITATION: simulador |
| 2. Barras J1 a J6 respondem suavemente | PASS WITH LIMITATION: simulador; juntas não expostas no programa padrão |
| 3. Garra laranja ao segurar as lâminas | PASS WITH LIMITATION: simulador |
| 4. Emergência paralisa os mostradores | PASS: `capturas/06`; o valor de X ficou igual (23,7 mm) por 2 s de telemetria |
| 5. Porta 8082 e integração com o App Shell | PASS WITH LIMITATION: `teste-integracao-app-shell.txt` e `capturas/11`, com o shell de teste |

## Arquivos

- `capturas/01` a `11`: painel, garra, faixa, temperatura, emergência, STALE, perfil bancada, diagnóstico, celular e App Shell de teste.
- `json-bruto-mock.json`: JSON bruto da rota de diagnóstico.
- `medicao-desempenho-10min.json`: relatório do medidor do módulo e métricas do Chrome DevTools Protocol.
- `teste-handshake-mock.txt`: token e Origin aceitos ou recusados; comando recusado.
- `teste-integracao-app-shell.txt`: 5 ciclos de mount e unmount sem sobra de ouvintes, CSS ou canvas.

## Pendentes com a bancada ligada

- Tabela assinada.
- Vídeo do robô em duas posições com a tela acompanhando.
- Vídeo da garra pelo Teach Pendant.
- Vídeo de 3 minutos.
- Medição de 10 minutos num computador com GPU.

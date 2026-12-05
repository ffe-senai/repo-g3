# Sprint 3 · Tabela de tags do CLP de Montagem (robô e garra)

> **Situação: RASCUNHO, não assinada.** Enquanto não houver assinatura, o módulo roda só com o simulador (critério de aceite da seção 5).

Rede (Sprint 3, seção 3): cobot UR3e em 192.168.150.33 ↔ CLP de Montagem em 192.168.150.30, por PROFINET. O CLP envia ao robô um registrador inteiro com o número da rotina (tipo `UR_9_O2T_Register`). O robô devolve um registrador booleano indicando se está executando (tipo `UR_5_T20_BitRegister`).

| Dado exibido | Campo no contrato v1 | Nome da tag no CLP | DB e offset | Tipo | Confirmado |
|---|---|---|---|---|---|
| Posição X | `roboUR.posicaoCartesiana.x` | **sem tag no programa padrão** | — | Real (mm) | indisponível |
| Posição Y | `roboUR.posicaoCartesiana.y` | **sem tag no programa padrão** | — | Real (mm) | indisponível |
| Posição Z | `roboUR.posicaoCartesiana.z` | **sem tag no programa padrão** | — | Real (mm) | indisponível |
| Garra fechada | `roboUR.garraFechada` | a preencher | a preencher | Bool | a confirmar (só se o programa espelhar o sinal IO-Link) |
| Rotina em execução | `roboUR.rotinaEmExecucao` | a preencher (`UR_9_O2T_Register`) | a preencher | Int | a confirmar |
| Robô executando | `roboUR.executando` | a preencher (`UR_5_T20_BitRegister`) | a preencher | Bool | a confirmar |
| Estado do CLP de Montagem | `clpMontagem.estado` | a preencher | a preencher | Bool/Int | a confirmar |

**Linhas sem tag (passo 3):** posição X, Y e Z, juntas J1 a J6 e temperatura das juntas. O painel mostra essas linhas como "não disponível na configuração atual".

**Registro da confirmação (passo 4):**

- Data: ____/____/______
- Responsável pela automação: ______________________
- Visto do instrutor: ______________________

A mesma tabela está em `frontend/robo/src/config/tags.ts`. Ela alimenta a seção "O que este painel mede e o que não mede".

/**
 * Tabela de tags do CLP de Montagem ligadas ao robô (Sprint 3, seção 5).
 *
 * Estado: RASCUNHO. A tabela só vale depois de preenchida com o nome exato da
 * tag, o DB, o offset e o tipo, e assinada pelo instrutor. Até lá o módulo
 * roda apenas com o simulador (critério de aceite da seção 5).
 *
 * Rede (Sprint 3, seção 3): cobot UR3e 192.168.150.33 ↔ CLP de Montagem
 * 192.168.150.30 por PROFINET. Esses endereços ficam só na documentação: o
 * navegador nunca acessa a rede industrial (Runbook Sprint 1, seção 8).
 */

export type Situacao = 'confirmada' | 'a-confirmar' | 'indisponivel';

export interface LinhaTag {
  dado: string;
  campoContrato: string;
  tagClp: string;
  dbOffset: string;
  tipo: string;
  situacao: Situacao;
  observacao: string;
}

export const TABELA_TAGS: LinhaTag[] = [
  { dado: 'Posição X', campoContrato: 'roboUR.posicaoCartesiana.x', tagClp: '—', dbOffset: '—', tipo: 'Real (mm)', situacao: 'indisponivel', observacao: 'O programa padrão não grava a posição no CLP. Confirmar com o instrutor.' },
  { dado: 'Posição Y', campoContrato: 'roboUR.posicaoCartesiana.y', tagClp: '—', dbOffset: '—', tipo: 'Real (mm)', situacao: 'indisponivel', observacao: 'Idem posição X.' },
  { dado: 'Posição Z', campoContrato: 'roboUR.posicaoCartesiana.z', tagClp: '—', dbOffset: '—', tipo: 'Real (mm)', situacao: 'indisponivel', observacao: 'Idem posição X.' },
  { dado: 'Garra fechada', campoContrato: 'roboUR.garraFechada', tagClp: 'a preencher', dbOffset: 'a preencher', tipo: 'Bool', situacao: 'a-confirmar', observacao: 'Disponível só se o programa espelhar o sinal IO-Link da garra.' },
  { dado: 'Rotina em execução', campoContrato: 'roboUR.rotinaEmExecucao', tagClp: 'a preencher (tipo UR_9_O2T_Register)', dbOffset: 'a preencher', tipo: 'Int', situacao: 'a-confirmar', observacao: 'CLP → robô: número da função 1 a 27 do Smart40.urp.' },
  { dado: 'Robô executando', campoContrato: 'roboUR.executando', tagClp: 'a preencher (tipo UR_5_T20_BitRegister)', dbOffset: 'a preencher', tipo: 'Bool', situacao: 'a-confirmar', observacao: 'Robô → CLP: bit de execução.' },
  { dado: 'Estado do CLP de Montagem', campoContrato: 'clpMontagem.estado', tagClp: 'a preencher', dbOffset: 'a preencher', tipo: 'Bool/Int', situacao: 'a-confirmar', observacao: 'RUN/STOP do S7-1500 de Montagem.' },
  { dado: 'Juntas J1 a J6', campoContrato: 'roboUR.posicaoJuntas', tagClp: '—', dbOffset: '—', tipo: 'Real (°)', situacao: 'indisponivel', observacao: 'Não exposto no programa padrão. Pedir inclusão futura ao instrutor.' },
  { dado: 'Temperatura das juntas', campoContrato: 'roboUR.temperaturaMotores', tagClp: '—', dbOffset: '—', tipo: 'Real (°C)', situacao: 'indisponivel', observacao: 'Não exposto no programa padrão.' },
];

/** Registro da confirmação (preencher com a data e o responsável). */
export const CONFIRMACAO_TAGS = { data: null as string | null, responsavel: null as string | null };

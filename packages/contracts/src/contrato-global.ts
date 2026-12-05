/**
 * contrato-global.ts · Projeto Estação Smart 4.0 (Planta N2)
 *
 * Contrato de dados compartilhado entre o App Shell (Grupo 1) e os módulos
 * (Grupos 2 a 5). Evolução do contrato v0.1 da Sprint 1 para o contrato
 * global v1 usado na Sprint 3.
 *
 * Regras (Runbook Sprint 1, seção 4):
 *  - todo número tem unidade documentada; timestamps em ISO 8601 UTC;
 *  - ausência de dado NUNCA vira zero: o campo fica `null` (ou some);
 *  - o App Shell é o único dono da conexão; os módulos só escutam eventos
 *    `smart40:*` publicados com window.dispatchEvent.
 */

export const SCHEMA_VERSION = '1.0.0' as const;

/** Nomes dos eventos do barramento do navegador (App Shell → módulos). */
export const EVENTOS = {
  /** Telemetria global, a cada 500 ms. detail: TelemetriaGlobal */
  telemetria: 'smart40:telemetria',
  /** Estado da conexão única do App Shell. detail: EstadoConexaoEvento */
  conexao: 'smart40:conexao',
} as const;

export type Origem = 'mock' | 'simulador-local' | 'gateway' | 'clp';

/** Estado da conexão central (Runbook Sprint 1 · connection.state). */
export type EstadoConexao = 'CONNECTING' | 'CONNECTED' | 'DISCONNECTED' | 'STALE';

export interface EstadoConexaoEvento {
  estado: EstadoConexao;
  /** ISO 8601 UTC da última telemetria recebida pelo App Shell. */
  ultimaTelemetria: string | null;
  /** Latência medida pelo App Shell, em ms, quando disponível. */
  latenciaMs?: number | null;
}

/** Estado global do robô, como o controlador UR o descreve. */
export type EstadoRobo = 'IDLE' | 'MOVING' | 'PAUSED' | 'EMERGENCY_STOP' | 'UNKNOWN';

/** Posição cartesiana da ponta da ferramenta (TCP), na base do robô. Unidade: mm. */
export interface PosicaoCartesiana {
  x: number; // mm · faixa de operação -500.0 a +500.0
  y: number; // mm · faixa de operação -500.0 a +500.0
  z: number; // mm · faixa de operação 0.0 a +600.0
}

/** Ângulos das 6 juntas J1..J6. Unidade: graus (°), faixa -180 a +180. */
export type PosicaoJuntas = [number, number, number, number, number, number];

/**
 * Telemetria do Robô UR3e (Grupo 3).
 *
 * Cada campo é opcional e aceita `null`: o programa padrão da bancada
 * (Smart40.urp) expõe ao CLP de Montagem apenas o número da rotina
 * (UR_9_O2T_Register) e o bit de execução (UR_5_T20_BitRegister). Juntas,
 * posição e temperatura só existem quando a tabela de tags assinada as
 * confirmar (Sprint 3, seções 3 e 5).
 */
export interface RoboURTelemetria {
  /** TCP em mm, base do robô. null = não disponível na configuração atual. */
  posicaoCartesiana?: PosicaoCartesiana | null;
  /** J1..J6 em graus. null = não exposto no programa padrão. */
  posicaoJuntas?: PosicaoJuntas | null;
  /** Garra SCHUNK EGH via IO-Link: true = fechada (retendo peça). */
  garraFechada?: boolean | null;
  /** Abertura da garra em mm (curso máximo ≈ 40 mm no manual da EGH). */
  aberturaGarraMm?: number | null;
  /** Temperatura interna de cada junta J1..J6, °C (operação 20 a 65 °C). */
  temperaturaMotores?: number[] | null;
  /** Número da rotina enviada pelo CLP ao robô (registrador inteiro). */
  rotinaEmExecucao?: number | null;
  /** Robô executando a rotina (registrador booleano devolvido ao CLP). */
  executando?: boolean | null;
  /** Velocidade do programa em % da nominal. */
  velocidadePercent?: number | null;
  /** Estado global do robô. */
  estado?: EstadoRobo | null;
  /** Parada de emergência ativa (circuito de segurança físico). */
  emergencia?: boolean | null;
}

/** Estado do CLP de Montagem (S7-1500, 192.168.150.30). */
export interface ClpMontagemTelemetria {
  estado?: 'RUN' | 'STOP' | 'UNKNOWN' | null;
}

/**
 * Pacote de telemetria global publicado pelo App Shell em
 * `smart40:telemetria`. Envelope da Sprint 1 (schemaVersion, eventId,
 * timestamp, source) + seções por domínio da Sprint 2.
 * Cada grupo lê apenas a sua seção; seções de outros grupos podem faltar.
 */
export interface TelemetriaGlobal {
  schemaVersion: string;
  eventId: string;
  /** ISO 8601 UTC de quando o dado foi gerado na origem. */
  timestamp: string;
  source: Origem;
  /** Unidade física da planta (isola tokens e comandos entre unidades). */
  unidade?: string;
  roboUR?: RoboURTelemetria | null;
  clpMontagem?: ClpMontagemTelemetria | null;
  /** Seções dos outros grupos (G2 IHM, G4 rastreabilidade, G5 expedição). */
  [secao: string]: unknown;
}

/**
 * Comandos: na Sprint 3 o módulo do Grupo 3 é SOMENTE LEITURA.
 * O tipo existe apenas para documentar o formato da Sprint 1 (dry-run),
 * e não é usado pelo módulo do robô.
 */
export interface ComandoSimulado {
  commandId: string;
  alvo: string;
  acao: string;
  moduloOrigem: string;
  timestamp: string;
  simulation: true;
}

/** Validação mínima de forma: descarta payload inválido sem travar a tela. */
export function ehTelemetriaGlobal(valor: unknown): valor is TelemetriaGlobal {
  if (!valor || typeof valor !== 'object') return false;
  const t = valor as Record<string, unknown>;
  return typeof t.schemaVersion === 'string' && typeof t.timestamp === 'string' && typeof t.eventId === 'string';
}

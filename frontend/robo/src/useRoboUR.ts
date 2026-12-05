/**
 * useRoboUR · lê a seção roboUR do último pacote e devolve os campos já
 * validados. Campo ausente ou com tipo errado volta como null (nunca zero).
 */
import { useSyncExternalStore } from 'react';
import type { EstadoConexao, EstadoRobo, PosicaoJuntas, TelemetriaGlobal } from '@smart40/contracts';
import { estadoConexao, inscrever, lerSnapshot, type SnapshotTelemetria } from './bus/telemetriaStore';
import { TEMPERATURA_ALERTA_C } from './config/envelope';

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const bool = (v: unknown): boolean | null => (typeof v === 'boolean' ? v : null);
const vetor6 = (v: unknown): number[] | null =>
  Array.isArray(v) && v.length === 6 && v.every((x) => typeof x === 'number' && Number.isFinite(x)) ? (v as number[]) : null;
const ESTADOS: EstadoRobo[] = ['IDLE', 'MOVING', 'PAUSED', 'EMERGENCY_STOP', 'UNKNOWN'];

export interface DadosRobo {
  juntas: PosicaoJuntas | null;
  temperaturas: number[] | null;
  garraFechada: boolean | null;
  aberturaGarraMm: number | null;
  rotina: number | null;
  executando: boolean | null;
  estado: EstadoRobo | null;
  emergencia: boolean | null;
  velocidadePercent: number | null;
  clpEstado: string | null;
  /** Maior temperatura e em qual junta (índice 0..5). */
  temperaturaMax: { valor: number; junta: number } | null;
  alertaTemperatura: boolean;
  alertaEmergencia: boolean;
  /** Barras e mostradores travados (temperatura > 50 °C ou emergência). */
  travado: boolean;
}

export function extrairRobo(t: TelemetriaGlobal | null): DadosRobo {
  const r = (t?.roboUR ?? null) as Record<string, unknown> | null;
  const temperaturas = vetor6(r?.temperaturaMotores);
  let temperaturaMax: DadosRobo['temperaturaMax'] = null;
  if (temperaturas) temperaturas.forEach((v, i) => { if (!temperaturaMax || v > temperaturaMax.valor) temperaturaMax = { valor: v, junta: i }; });
  const estadoBruto = r?.estado;
  const estado = typeof estadoBruto === 'string' && ESTADOS.includes(estadoBruto as EstadoRobo) ? (estadoBruto as EstadoRobo) : null;
  const emergencia = bool(r?.emergencia);
  const rot = num(r?.rotinaEmExecucao);
  const alertaTemperatura = temperaturaMax !== null && (temperaturaMax as { valor: number }).valor > TEMPERATURA_ALERTA_C;
  const alertaEmergencia = emergencia === true || estado === 'EMERGENCY_STOP';
  const clp = (t?.clpMontagem ?? null) as Record<string, unknown> | null;
  return {
    juntas: vetor6(r?.posicaoJuntas) as PosicaoJuntas | null,
    temperaturas,
    garraFechada: bool(r?.garraFechada),
    aberturaGarraMm: num(r?.aberturaGarraMm),
    rotina: rot !== null && Number.isInteger(rot) ? rot : null,
    executando: bool(r?.executando),
    estado,
    emergencia,
    velocidadePercent: num(r?.velocidadePercent),
    clpEstado: typeof clp?.estado === 'string' ? clp.estado : null,
    temperaturaMax,
    alertaTemperatura,
    alertaEmergencia,
    travado: alertaTemperatura || alertaEmergencia,
  };
}

export function useTelemetria(): SnapshotTelemetria {
  return useSyncExternalStore(inscrever, lerSnapshot, lerSnapshot);
}

export function useRoboUR(): DadosRobo & { conexao: EstadoConexao; snapshot: SnapshotTelemetria } {
  const s = useTelemetria();
  return { ...extrairRobo(s.ultimo), conexao: estadoConexao(s), snapshot: s };
}

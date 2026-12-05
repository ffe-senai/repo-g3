/**
 * Ponto único de escuta do barramento do App Shell dentro do módulo.
 *
 * O módulo NÃO abre conexão com a fábrica (Runbook Sprint 1, seção 3): quem
 * conecta é o App Shell, que repassa a telemetria com
 * window.dispatchEvent(new CustomEvent('smart40:telemetria', { detail })).
 *
 * Esta store registra um único ouvinte por evento enquanto houver componentes
 * inscritos e o remove quando o último sai (sem listeners duplicados, Sprint 3
 * atividade 6.6). Componentes leem com useSyncExternalStore.
 */
import { EVENTOS, ehTelemetriaGlobal, type EstadoConexao, type EstadoConexaoEvento, type TelemetriaGlobal } from '@smart40/contracts';
import { STALE_MS } from '../config/envelope';

export interface SnapshotTelemetria {
  /** Último pacote válido. */
  ultimo: TelemetriaGlobal | null;
  /** Último detail recebido, válido ou não (rota de diagnóstico). */
  ultimoBruto: unknown;
  /** performance.now() da chegada do último pacote válido. */
  recebidoEm: number | null;
  /** Date.now() da chegada, para comparar com o horário do CLP. */
  recebidoEmEpoch: number | null;
  /** Intervalo entre os dois últimos pacotes (ms). */
  intervaloMs: number | null;
  /** Últimos 120 intervalos (1 minuto a 500 ms). */
  intervalos: number[];
  total: number;
  descartados: number;
  conexaoShell: EstadoConexaoEvento | null;
  /** Sem pacote há mais de STALE_MS. */
  vencido: boolean;
}

const inicial: SnapshotTelemetria = {
  ultimo: null, ultimoBruto: null, recebidoEm: null, recebidoEmEpoch: null, intervaloMs: null,
  intervalos: [], total: 0, descartados: 0, conexaoShell: null, vencido: false,
};

let snap: SnapshotTelemetria = inicial;
const inscritos = new Set<() => void>();
let vigia: ReturnType<typeof setInterval> | null = null;
let ouvintesAtivos = 0;

function emitir(novo: SnapshotTelemetria) {
  snap = novo;
  for (const f of inscritos) f();
}

function aoTelemetria(ev: Event) {
  const detail = (ev as CustomEvent).detail;
  if (!ehTelemetriaGlobal(detail)) {
    // payload inválido: descartado e contado, sem travar a tela (Runbook, seção 7)
    emitir({ ...snap, ultimoBruto: detail, descartados: snap.descartados + 1 });
    return;
  }
  const agora = performance.now();
  const intervalo = snap.recebidoEm === null ? null : agora - snap.recebidoEm;
  const intervalos = intervalo === null ? snap.intervalos : [...snap.intervalos.slice(-119), intervalo];
  emitir({
    ...snap,
    ultimo: detail,
    ultimoBruto: detail,
    recebidoEm: agora,
    recebidoEmEpoch: Date.now(),
    intervaloMs: intervalo,
    intervalos,
    total: snap.total + 1,
    vencido: false,
  });
}

function aoConexao(ev: Event) {
  const d = (ev as CustomEvent).detail as EstadoConexaoEvento | undefined;
  if (d && typeof d.estado === 'string') emitir({ ...snap, conexaoShell: d });
}

function verificarVencido() {
  const vencido = snap.recebidoEm !== null && performance.now() - snap.recebidoEm > STALE_MS;
  if (vencido !== snap.vencido) emitir({ ...snap, vencido });
}

export function inscrever(f: () => void): () => void {
  inscritos.add(f);
  if (inscritos.size === 1) {
    window.addEventListener(EVENTOS.telemetria, aoTelemetria);
    window.addEventListener(EVENTOS.conexao, aoConexao);
    ouvintesAtivos += 2;
    vigia = setInterval(verificarVencido, 250);
  }
  return () => {
    inscritos.delete(f);
    if (inscritos.size === 0) {
      window.removeEventListener(EVENTOS.telemetria, aoTelemetria);
      window.removeEventListener(EVENTOS.conexao, aoConexao);
      ouvintesAtivos -= 2;
      if (vigia) clearInterval(vigia);
      vigia = null;
    }
  };
}

export const lerSnapshot = () => snap;

/** Estado de conexão exibido: o do App Shell, rebaixado para STALE se o dado venceu. */
export function estadoConexao(s: SnapshotTelemetria): EstadoConexao {
  if (s.vencido) return 'STALE';
  if (s.conexaoShell) return s.conexaoShell.estado;
  return s.ultimo ? 'CONNECTED' : 'CONNECTING';
}

/** Para testes e diagnóstico de vazamento de listeners. */
export const contarOuvintes = () => ouvintesAtivos;

/** Só para testes. */
export function __reiniciarStore() { snap = inicial; }

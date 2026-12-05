/**
 * Medidor de desempenho (Sprint 3, atividade 6.6). Fica fora dos componentes
 * para continuar medindo quando o usuário troca de rota: inicie no
 * Diagnóstico e volte para "Executar" para medir com o gêmeo 3D na tela.
 */
import { contarOuvintes, lerSnapshot } from '../bus/telemetriaStore';

export interface Amostra { t: number; fps: number; heapMb: number | null; intervaloMedioMs: number | null; ouvintes: number; renders3d: number | null }
export interface EstadoMedidor { medindo: boolean; duracaoMs: number; amostras: number; relatorio: Record<string, unknown> | null }

const heapMb = () => {
  const m = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
  return m ? m.usedJSHeapSize / 1048576 : null;
};
export const estatistica = (v: number[]) => {
  if (!v.length) return null;
  const media = v.reduce((a, b) => a + b, 0) / v.length;
  const desvio = Math.sqrt(v.reduce((a, b) => a + (b - media) ** 2, 0) / v.length);
  return { media, desvio, min: Math.min(...v), max: Math.max(...v) };
};

let estado: EstadoMedidor = { medindo: false, duracaoMs: 0, amostras: 0, relatorio: null };
const inscritos = new Set<() => void>();
const emitir = (e: Partial<EstadoMedidor>) => { estado = { ...estado, ...e }; inscritos.forEach((f) => f()); };

export const lerMedidor = () => estado;
export function inscreverMedidor(f: () => void) { inscritos.add(f); return () => { inscritos.delete(f); }; }
export const memoriaAtualMb = heapMb;

export function iniciarMedicao(duracaoMs: number) {
  if (estado.medindo) return;
  const inicio = performance.now();
  const lista: Amostra[] = [];
  let quadros = 0, t0 = inicio, fps = 0, raf = 0;
  const contar = (t: number) => {
    quadros++;
    if (t - t0 >= 1000) { fps = Math.round((quadros * 1000) / (t - t0)); quadros = 0; t0 = t; }
    raf = requestAnimationFrame(contar);
  };
  raf = requestAnimationFrame(contar);
  emitir({ medindo: true, duracaoMs, amostras: 0, relatorio: null });
  const id = setInterval(() => {
    const s = lerSnapshot();
    const st = estatistica(s.intervalos.slice(-20));
    const g = (window as unknown as { __gemeo3d?: { medidas(): { rendersPorSegundo: number } } }).__gemeo3d;
    lista.push({ t: Math.round((performance.now() - inicio) / 1000), fps, heapMb: heapMb(), intervaloMedioMs: st ? Math.round(st.media) : null, ouvintes: contarOuvintes(), renders3d: g ? g.medidas().rendersPorSegundo : null });
    emitir({ amostras: lista.length });
    if (performance.now() - inicio < duracaoMs) return;
    clearInterval(id);
    cancelAnimationFrame(raf);
    const heaps = lista.map((x) => x.heapMb).filter((v): v is number => v !== null);
    emitir({
      medindo: false,
      relatorio: {
        tipo: 'medicao-desempenho-grupo3', fim: new Date().toISOString(), duracaoS: duracaoMs / 1000, userAgent: navigator.userAgent,
        fps: estatistica(lista.map((x) => x.fps)),
        heapMb: heaps.length ? { inicio: heaps[0], fim: heaps[heaps.length - 1], max: Math.max(...heaps) } : null,
        ouvintesInicioFim: [lista[0].ouvintes, lista[lista.length - 1].ouvintes],
        pacotes: s.total, descartados: s.descartados, amostras: lista,
      },
    });
  }, 10000);
}

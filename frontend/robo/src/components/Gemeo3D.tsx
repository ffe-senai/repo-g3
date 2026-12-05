import { useEffect, useRef, useState } from 'react';
import type { EstadoRobo, PosicaoJuntas } from '@smart40/contracts';
import { criarGemeo3D } from '../gemeo3d/cena3d.js';

interface Props {
  juntas: PosicaoJuntas | null;
  aberturaGarraMm: number | null;
  garraFechada: boolean | null;
  estado: EstadoRobo | null;
  executando: boolean | null;
  rotina: number | null;
  vencido: boolean;
}

type Gemeo = ReturnType<typeof criarGemeo3D>;

/**
 * Gêmeo 3D da bancada de montagem. O braço só reproduz as juntas da
 * telemetria; sem juntas, fica translúcido em Home e o aviso explica o motivo.
 */
export function Gemeo3D({ juntas, aberturaGarraMm, garraFechada, estado, executando, rotina, vencido }: Props) {
  const caixa = useRef<HTMLDivElement>(null);
  const gemeo = useRef<Gemeo | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!caixa.current) return;
    try {
      gemeo.current = criarGemeo3D(caixa.current, { hd: false });
      (window as unknown as { __gemeo3d?: Gemeo }).__gemeo3d = gemeo.current;
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    }
    return () => {
      gemeo.current?.destruir();
      gemeo.current = null;
      delete (window as unknown as { __gemeo3d?: Gemeo }).__gemeo3d;
    };
  }, []);

  useEffect(() => { gemeo.current?.definirJuntas(juntas); }, [juntas]);
  useEffect(() => { gemeo.current?.definirGarra(aberturaGarraMm, garraFechada); }, [aberturaGarraMm, garraFechada]);
  useEffect(() => {
    gemeo.current?.definirEstado({ estado: vencido ? 'UNKNOWN' : estado ?? (executando === null ? 'UNKNOWN' : executando ? 'MOVING' : 'IDLE'), executando, rotina });
  }, [estado, executando, rotina, vencido]);

  return (
    <div className="tp-3d" ref={caixa} aria-label="Gêmeo 3D da bancada de montagem com o UR3e">
      {erro && <div className="tp-3d-aviso">Não foi possível iniciar o 3D (WebGL): {erro}</div>}
      <div className="tp-3d-acoes">
        <button type="button" className="btn btn-sm btn-dark border-secondary" onClick={() => gemeo.current?.reenquadrar()}>
          Reenquadrar
        </button>
      </div>
      {!erro && juntas === null && (
        <div className="tp-3d-aviso" data-testid="aviso-3d">
          Pose 3D indisponível: a telemetria atual não traz J1 a J6. O braço aparece translúcido em Home apenas como referência,
          sem simular posição.
        </div>
      )}
      {!erro && juntas !== null && vencido && <div className="tp-3d-aviso">Dado vencido: o 3D mostra a última pose recebida.</div>}
    </div>
  );
}

import { useRef } from 'react';
import type { PosicaoJuntas } from '@smart40/contracts';
import { LIMITE_JUNTA_GRAUS, TEMPERATURA_ALERTA_C } from '../config/envelope';
import { NAO_DISPONIVEL, TRAVESSAO } from '../lib/formatar';

const NOMES = ['Base', 'Ombro', 'Cotovelo', 'Punho 1', 'Punho 2', 'Punho 3'];

interface Props {
  juntas: PosicaoJuntas | null;
  temperaturas: number[] | null;
  /** Temperatura > 50 °C ou emergência: barras travadas (Sprint 3, passo 4). */
  travado: boolean;
}

/**
 * Barras J1..J6 de −180° a +180° (Sprint 3, passo 2). Quando o alerta trava o
 * painel, as barras ficam paradas no último valor anterior ao alerta.
 */
export function BarrasJuntas({ juntas, temperaturas, travado }: Props) {
  const congeladas = useRef<PosicaoJuntas | null>(null);
  if (!travado) congeladas.current = juntas;
  const exibidas = travado ? congeladas.current : juntas;

  return (
    <div className={`tp-juntas ${travado ? 'travado' : ''}`} data-testid="juntas">
      {exibidas === null && (
        <p className="tp-ausente mb-2" data-testid="juntas-indisponiveis">
          Posição das juntas J1 a J6: {NAO_DISPONIVEL}. O programa padrão da bancada (Smart40.urp) envia ao CLP só o número da
          rotina e o bit de execução; as juntas não são expostas.
        </p>
      )}
      {NOMES.map((nome, i) => {
        const v = exibidas?.[i] ?? null;
        const t = temperaturas?.[i] ?? null;
        const frac = v === null ? 0 : Math.min(1, Math.abs(v) / LIMITE_JUNTA_GRAUS);
        return (
          <div className="tp-junta" key={nome}>
            <div className="tp-junta-nome">
              J{i + 1}
              <small>{nome}</small>
            </div>
            <div
              className="tp-trilho"
              role="meter"
              aria-label={`J${i + 1} ${nome}`}
              aria-valuemin={-LIMITE_JUNTA_GRAUS}
              aria-valuemax={LIMITE_JUNTA_GRAUS}
              aria-valuenow={v ?? undefined}
              aria-valuetext={v === null ? 'indisponível' : `${v.toFixed(1)} graus`}
            >
              {v !== null && <div className={`tp-preench ${v < 0 ? 'neg' : ''} ${travado ? '' : 's40-transicao'}`} style={{ transform: `scaleX(${frac})` }} />}
            </div>
            <div className="tp-junta-valor tp-numero">{v === null ? <span className="tp-travessao">{TRAVESSAO}</span> : `${v.toFixed(1)}°`}</div>
            <div className={`tp-temp ${t !== null && t > TEMPERATURA_ALERTA_C ? 'quente' : ''}`} title="Temperatura da junta">
              {t === null ? TRAVESSAO : `${t.toFixed(1)}°C`}
            </div>
          </div>
        );
      })}
      {temperaturas === null && <p className="small text-secondary mb-0 mt-2">Temperatura das juntas: {NAO_DISPONIVEL}.</p>}
    </div>
  );
}

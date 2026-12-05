import { CURSO_GARRA_MM } from '../config/envelope';
import { NAO_DISPONIVEL } from '../lib/formatar';

interface Props {
  /** true = fechada (retendo peça) · false = aberta · null = sem dado. */
  fechada: boolean | null;
  /** Abertura em mm (0 a ~40 mm na SCHUNK EGH), quando a telemetria trouxer. */
  aberturaMm: number | null;
}

/**
 * Indicador da garra colaborativa IO-Link (Sprint 3, passo 3 e atividade 6.2).
 * Laranja (cor da Universal Robots) quando fechada, verde quando aberta.
 * O estado também é escrito por extenso (acessibilidade: não depender só da cor).
 */
export function IndicadorGarra({ fechada, aberturaMm }: Props) {
  if (fechada === null) {
    return (
      <div role="status" aria-live="polite">
        <span className="s40-selo cinza"><span className="s40-led" aria-hidden="true" />estado da garra indisponível</span>
        <p className="tp-ausente mb-0 mt-2">O sinal da garra não chegou neste ciclo: {NAO_DISPONIVEL}.</p>
      </div>
    );
  }
  const pct = aberturaMm === null ? null : Math.max(0, Math.min(1, aberturaMm / CURSO_GARRA_MM));
  return (
    <div role="status" aria-live="polite">
      <span className={`s40-selo ${fechada ? 'laranja' : 'verde'}`} data-testid="selo-garra">
        <span className={`s40-led ${fechada ? '' : 'verde'}`} aria-hidden="true" />
        {fechada ? 'GARRA FECHADA (RETENDO PEÇA)' : 'GARRA ABERTA'}
      </span>
      <div className="mt-3">
        <div className="d-flex justify-content-between small text-secondary mb-1">
          <span>Abertura</span>
          <span className="s40-mono">
            {aberturaMm === null ? '—' : `${aberturaMm.toFixed(1)} mm`} <span className="text-secondary">/ {CURSO_GARRA_MM} mm</span>
          </span>
        </div>
        {pct === null ? (
          <p className="tp-ausente mb-0">Abertura em mm: {NAO_DISPONIVEL}.</p>
        ) : (
          <div className="tp-garra-curso" role="meter" aria-valuemin={0} aria-valuemax={CURSO_GARRA_MM} aria-valuenow={aberturaMm ?? 0} aria-label="Abertura da garra">
            <div className="s40-transicao" style={{ transform: `scaleX(${pct})` }} />
          </div>
        )}
      </div>
    </div>
  );
}

import { descreverRotina, FONTE_ROTINAS } from '../config/rotinas';
import { NAO_DISPONIVEL, TRAVESSAO } from '../lib/formatar';

interface Props {
  rotina: number | null;
  executando: boolean | null;
  clpEstado: string | null;
  velocidadePercent: number | null;
}

/**
 * Atividade 6.3: o número da rotina enviado pelo CLP é o campo principal de
 * estado do robô. A descrição só aparece se estiver documentada no
 * Smart40.urp; caso contrário, fica só o número bruto.
 */
export function EstadoRotina({ rotina, executando, clpEstado, velocidadePercent }: Props) {
  const descricao = descreverRotina(rotina);
  return (
    <div>
      <div className="d-flex align-items-end gap-3 flex-wrap">
        <div>
          <div className="small text-secondary">Rotina em execução</div>
          <div className="tp-numero tp-rotina-num" data-testid="rotina">
            {rotina === null ? <span className="tp-travessao">{TRAVESSAO}</span> : String(rotina).padStart(2, '0')}
          </div>
        </div>
        <div className="pb-2">
          {executando === null ? (
            <span className="s40-selo cinza"><span className="s40-led" aria-hidden="true" />execução indisponível</span>
          ) : (
            <span className={`s40-selo ${executando ? 'verde' : 'amarelo'}`} data-testid="execucao">
              <span className={`s40-led ${executando ? 'verde' : 'amarelo'}`} aria-hidden="true" />
              {executando ? 'EXECUTANDO' : 'PARADO'}
            </span>
          )}
        </div>
      </div>
      <p className="mb-1 mt-2 fw-medium">
        {rotina === null ? `Número da rotina: ${NAO_DISPONIVEL}.` : descricao ?? 'Número sem correspondência documentada: exibindo o valor bruto.'}
      </p>
      <p className="small text-secondary mb-0">
        {descricao ? `Descrição conforme ${FONTE_ROTINAS}.` : 'Registrador inteiro CLP → robô.'}
      </p>
      <dl className="row small mb-0 mt-2 g-0">
        <dt className="col-6 fw-normal text-secondary">CLP de Montagem</dt>
        <dd className="col-6 mb-0 s40-mono text-end">{clpEstado ?? TRAVESSAO}</dd>
        <dt className="col-6 fw-normal text-secondary">Velocidade do programa</dt>
        <dd className="col-6 mb-0 s40-mono text-end">{velocidadePercent === null ? TRAVESSAO : `${velocidadePercent.toFixed(0)} %`}</dd>
      </dl>
    </div>
  );
}

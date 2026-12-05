import { useRef } from 'react';
import { LIMITES } from '../config/envelope';
import { eixosForaDeFaixa } from '../lib/posicao';
import { NAO_DISPONIVEL, TRAVESSAO } from '../lib/formatar';
import type { EstadoPosicao } from '../usePosicaoRobo';

interface Props extends EstadoPosicao {
  /** Mostradores congelados (emergência ou temperatura alta). */
  congelado: boolean;
}

const EIXOS = ['x', 'y', 'z'] as const;

/**
 * Mostradores digitais X, Y, Z em mm com uma casa decimal (Sprint 3, passo 1).
 * Fora do envelope: mostra o valor bruto com alerta vermelho (atividade 6.4).
 * Sem dado: travessão + "não disponível na configuração atual" (atividade 6.5).
 */
export function MostradorXYZ(props: Props) {
  // emergência/temperatura: a tela para no último valor anterior ao alerta (DoD item 4)
  const ultimo = useRef<EstadoPosicao | null>(null);
  if (!props.congelado) ultimo.current = props;
  const { posicao, bruta, disponivel, valida } = props.congelado && ultimo.current ? ultimo.current : props;
  const { congelado } = props;
  const fora = disponivel && !valida && bruta ? eixosForaDeFaixa(bruta) : [];
  const exibida = valida ? posicao : bruta;
  return (
    <div>
      {fora.length > 0 && bruta && (
        <div className="tp-alerta vermelho mb-2" role="alert" data-testid="alerta-faixa">
          <span aria-hidden="true">⚠</span>
          <div>
            POSICAO FORA DE FAIXA - verificar origem do dado
            <small>
              {fora.map((e) => `${e.toUpperCase()} = ${bruta[e].toFixed(1)} mm (faixa ${LIMITES[e].min} a ${LIMITES[e].max} mm)`).join(' · ')}. Valor mantido na tela para diagnóstico.
            </small>
          </div>
        </div>
      )}
      <div className="row row-cols-3 g-2">
        {EIXOS.map((e) => (
          <div className="col" key={e}>
            <div className={`tp-eixo ${fora.includes(e) ? 'fora' : ''}`}>
              <div className="small text-secondary">{e.toUpperCase()}</div>
              <div className="tp-numero" data-testid={`eixo-${e}`}>
                {disponivel && exibida ? exibida[e].toFixed(1) : <span className="tp-travessao">{TRAVESSAO}</span>}
                <span className="tp-unidade">mm</span>
              </div>
            </div>
          </div>
        ))}
      </div>
      <p className="small text-secondary mb-0 mt-2">
        {!disponivel
          ? `Posição cartesiana: ${NAO_DISPONIVEL}.`
          : congelado
            ? 'Mostradores travados pelo alerta de segurança.'
            : 'Ponta da ferramenta (TCP) na base do robô · média móvel com fator 0,3.'}
      </p>
      <p className="small text-secondary mb-0">
        Envelope aceito: X {LIMITES.x.min} a {LIMITES.x.max} · Y {LIMITES.y.min} a {LIMITES.y.max} · Z {LIMITES.z.min} a {LIMITES.z.max} mm.
      </p>
    </div>
  );
}

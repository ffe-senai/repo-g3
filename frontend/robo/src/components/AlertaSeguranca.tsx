import type { EstadoConexao } from '@smart40/contracts';
import { TEMPERATURA_ALERTA_C } from '../config/envelope';
import { horaCurta } from '../lib/formatar';

interface Props {
  alertaEmergencia: boolean;
  alertaTemperatura: boolean;
  temperaturaMax: { valor: number; junta: number } | null;
  conexao: EstadoConexao;
  ultimoTimestamp: string | null;
}

/** Faixa de alertas no topo da tela do pendant (Sprint 3, passo 4). */
export function AlertaSeguranca({ alertaEmergencia, alertaTemperatura, temperaturaMax, conexao, ultimoTimestamp }: Props) {
  if (!alertaEmergencia && !alertaTemperatura && conexao !== 'STALE' && conexao !== 'DISCONNECTED') return null;
  return (
    <div className="d-grid gap-2 mb-3">
      {alertaEmergencia && (
        <div className="tp-alerta vermelho" role="alert" data-testid="alerta-emergencia">
          <span className="s40-led vermelho piscando" aria-hidden="true" />
          <div>
            PARADA DE EMERGÊNCIA · mostradores travados
            <small>Informação vinda do robô/CLP. Esta tela não substitui o botão de emergência nem o circuito de segurança.</small>
          </div>
        </div>
      )}
      {alertaTemperatura && temperaturaMax && (
        <div className="tp-alerta vermelho" role="alert" data-testid="alerta-temperatura">
          <span className="s40-led vermelho piscando" aria-hidden="true" />
          <div>
            TEMPERATURA ALTA · J{temperaturaMax.junta + 1} a {temperaturaMax.valor.toFixed(1)} °C (limite {TEMPERATURA_ALERTA_C} °C) · barras travadas
            <small>Verificar o robô com o instrutor antes de continuar.</small>
          </div>
        </div>
      )}
      {(conexao === 'STALE' || conexao === 'DISCONNECTED') && (
        <div className="tp-alerta amarelo" role="status" data-testid="alerta-stale">
          <span className="s40-led amarelo" aria-hidden="true" />
          <div>
            {conexao === 'STALE' ? 'DADO VENCIDO' : 'DESCONECTADO'} · os valores abaixo são do último pacote ({horaCurta(ultimoTimestamp)})
            <small>Não representam o estado atual do robô.</small>
          </div>
        </div>
      )}
    </div>
  );
}

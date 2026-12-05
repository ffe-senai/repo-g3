import { TABELA_TAGS, type Situacao } from '../config/tags';
import type { DadosRobo } from '../useRoboUR';

interface Props {
  dados: DadosRobo;
  posicaoDisponivel: boolean;
}

const SITUACAO: Record<Situacao, [string, string]> = {
  confirmada: ['verde', 'tag confirmada'],
  'a-confirmar': ['amarelo', 'tag a confirmar'],
  indisponivel: ['cinza', 'não exposto no programa padrão'],
};

/**
 * Seção fixa "o que é e o que não é medido" (Sprint 3, atividade 6.5),
 * baseada na seção 3 da Sprint 3: a verdade técnica sobre os dados do robô.
 */
export function PainelMedicao({ dados, posicaoDisponivel }: Props) {
  const chegou: Record<string, boolean> = {
    'roboUR.posicaoCartesiana.x': posicaoDisponivel,
    'roboUR.posicaoCartesiana.y': posicaoDisponivel,
    'roboUR.posicaoCartesiana.z': posicaoDisponivel,
    'roboUR.garraFechada': dados.garraFechada !== null,
    'roboUR.rotinaEmExecucao': dados.rotina !== null,
    'roboUR.executando': dados.executando !== null,
    'clpMontagem.estado': dados.clpEstado !== null,
    'roboUR.posicaoJuntas': dados.juntas !== null,
    'roboUR.temperaturaMotores': dados.temperaturas !== null,
  };
  return (
    <div>
      <p className="small mb-2">
        O cobot UR3e conversa com o CLP de Montagem por PROFINET. O programa padrão
        envia ao CLP o <strong>número da rotina</strong> e o <strong>bit de execução</strong>. Ele <strong>não</strong> envia as seis
        juntas. Por isso este painel mostra "não disponível na configuração atual" em vez de zero: exibir um dado que não existe é
        pior do que mostrar a ausência dele.
      </p>
      <div className="table-responsive">
        <table className="table table-sm align-middle small mb-0">
          <thead>
            <tr>
              <th scope="col">Dado</th>
              <th scope="col">Na bancada (programa padrão)</th>
              <th scope="col" className="text-end">Chegando agora</th>
            </tr>
          </thead>
          <tbody>
            {TABELA_TAGS.map((l) => {
              const [cor, texto] = SITUACAO[l.situacao];
              const ok = chegou[l.campoContrato];
              return (
                <tr key={l.dado}>
                  <td>{l.dado}</td>
                  <td><span className={`s40-selo ${cor}`}>{texto}</span></td>
                  <td className="text-end">{ok ? <span className="text-success fw-semibold">sim</span> : <span className="text-secondary">não</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="small text-secondary mb-0 mt-2">
        "Chegando agora" indica o que a telemetria deste ciclo trouxe. Com o simulador completo todos os campos chegam; com o
        perfil "bancada" chegam só rotina, execução e garra, como no programa real.
      </p>
    </div>
  );
}

import { useEffect, useState, type ReactNode } from 'react';
import type { EstadoConexao } from '@smart40/contracts';
import { SCHEMA_VERSION } from '@smart40/contracts';
import { usePosicaoRobo } from './usePosicaoRobo';
import { useRoboUR } from './useRoboUR';
import { horaCurta } from './lib/formatar';
import { AlertaSeguranca } from './components/AlertaSeguranca';
import { BarrasJuntas } from './components/BarrasJuntas';
import { Diagnostico } from './components/Diagnostico';
import { EstadoRotina } from './components/EstadoRotina';
import { Gemeo3D } from './components/Gemeo3D';
import { IndicadorGarra } from './components/IndicadorGarra';
import { MostradorXYZ } from './components/MostradorXYZ';
import { PainelMedicao } from './components/PainelMedicao';

type Rota = 'painel' | 'diagnostico';
const lerRota = (): Rota => (window.location.hash.replace(/^#\/?/, '').startsWith('diagnostico') ? 'diagnostico' : 'painel');

const SELO_CONEXAO: Record<EstadoConexao, [string, string]> = {
  CONNECTED: ['verde', 'CONECTADO'],
  CONNECTING: ['amarelo', 'CONECTANDO'],
  STALE: ['amarelo', 'DADO VENCIDO'],
  DISCONNECTED: ['vermelho', 'DESCONECTADO'],
};
const ROTULO_ORIGEM: Record<string, string> = { mock: 'MOCK · simulador', 'simulador-local': 'MOCK · simulador local', gateway: 'GATEWAY', clp: 'CLP' };

interface Props {
  /** 'isolado' = aberto direto na porta 8082 · 'shell' = montado pelo App Shell. */
  modo: 'isolado' | 'shell';
  /** Painel do simulador, só no modo isolado. */
  extras?: ReactNode;
}

export default function App({ modo, extras }: Props) {
  const [rota, setRota] = useState<Rota>(lerRota);
  useEffect(() => {
    const aoMudar = () => setRota(lerRota());
    window.addEventListener('hashchange', aoMudar);
    return () => window.removeEventListener('hashchange', aoMudar);
  }, []);

  const pos = usePosicaoRobo();
  const r = useRoboUR();
  const s = r.snapshot;
  const [corCx, textoCx] = SELO_CONEXAO[r.conexao];
  const origem = s.ultimo?.source;

  return (
    <div className="robo-modulo" data-modo={modo}>
      <div className="tp-moldura">
        <div className="tp-moldura-topo">
          <div className="tp-marca">UR3e · Teach Pendant web<small>Grupo 3 · Bancada 3 (Montagem) · Planta N2</small></div>
          <div className="d-flex align-items-center gap-2 small">
            <span className="s40-mono">{s.ultimo?.unidade ?? 'unidade —'}</span>
            <span className="s40-led vermelho" title="Emergência física fica no pendant real" aria-hidden="true" />
          </div>
        </div>
        <div className="tp-tela" data-bs-theme="light">
          <div className="tp-barra">
            <ul className="nav nav-pills" role="tablist">
              <li className="nav-item" role="presentation">
                <a className={`nav-link ${rota === 'painel' ? 'active' : ''}`} href="#/" role="tab" aria-selected={rota === 'painel'}>Executar</a>
              </li>
              <li className="nav-item" role="presentation">
                <a className={`nav-link ${rota === 'diagnostico' ? 'active' : ''}`} href="#/diagnostico" role="tab" aria-selected={rota === 'diagnostico'}>Diagnóstico</a>
              </li>
            </ul>
            <div className="ms-auto d-flex flex-wrap align-items-center gap-2">
              {origem && <span className="s40-selo cinza" data-testid="selo-origem">{ROTULO_ORIGEM[origem] ?? origem}</span>}
              <span className={`s40-selo ${corCx}`} data-testid="selo-conexao"><span className={`s40-led ${corCx}`} aria-hidden="true" />{textoCx}</span>
              <span className="tp-barra-hora s40-mono">último pacote {horaCurta(s.ultimo?.timestamp)}</span>
            </div>
          </div>

          <div className="tp-corpo">
            <AlertaSeguranca
              alertaEmergencia={r.alertaEmergencia}
              alertaTemperatura={r.alertaTemperatura}
              temperaturaMax={r.temperaturaMax}
              conexao={r.conexao}
              ultimoTimestamp={s.ultimo?.timestamp ?? null}
            />
            {rota === 'diagnostico' ? (
              <Diagnostico snap={s} />
            ) : (
              <div className="row g-3">
                <div className="col-12 col-md-6 col-xl-4">
                  <section className="tp-cartao" aria-labelledby="t-rotina">
                    <h2 className="tp-cartao-titulo" id="t-rotina">Estado do robô</h2>
                    <EstadoRotina rotina={r.rotina} executando={r.executando} clpEstado={r.clpEstado} velocidadePercent={r.velocidadePercent} />
                  </section>
                </div>
                <div className="col-12 col-md-6 col-xl-3">
                  <section className="tp-cartao" aria-labelledby="t-garra">
                    <h2 className="tp-cartao-titulo" id="t-garra">Garra SCHUNK EGH · IO-Link</h2>
                    <IndicadorGarra fechada={r.garraFechada} aberturaMm={r.aberturaGarraMm} />
                  </section>
                </div>
                <div className="col-12 col-xl-5">
                  <section className="tp-cartao" aria-labelledby="t-xyz">
                    <h2 className="tp-cartao-titulo" id="t-xyz">Posição cartesiana (TCP)</h2>
                    <MostradorXYZ {...pos} congelado={r.travado} />
                  </section>
                </div>
                <div className="col-12 col-xl-7">
                  <section className="tp-cartao" aria-labelledby="t-3d">
                    <h2 className="tp-cartao-titulo" id="t-3d"><span>Gêmeo 3D · bancada de montagem</span><span className="fw-normal text-secondary">arraste para girar</span></h2>
                    <Gemeo3D
                      juntas={r.juntas}
                      aberturaGarraMm={r.aberturaGarraMm}
                      garraFechada={r.garraFechada}
                      estado={r.estado}
                      executando={r.executando}
                      rotina={r.rotina}
                      vencido={r.conexao === 'STALE'}
                    />
                  </section>
                </div>
                <div className="col-12 col-xl-5">
                  <section className="tp-cartao" aria-labelledby="t-juntas">
                    <h2 className="tp-cartao-titulo" id="t-juntas">
                      <span>Juntas J1 a J6 (−180° a +180°)</span>
                      {r.travado && <span className="s40-selo vermelho" data-testid="selo-travado">TRAVADO</span>}
                    </h2>
                    <BarrasJuntas juntas={r.juntas} temperaturas={r.temperaturas} travado={r.travado} />
                  </section>
                </div>
                <div className="col-12">
                  <section className="tp-cartao" aria-labelledby="t-medicao">
                    <h2 className="tp-cartao-titulo" id="t-medicao">O que este painel mede e o que não mede</h2>
                    <PainelMedicao dados={r} posicaoDisponivel={pos.disponivel} />
                  </section>
                </div>
              </div>
            )}
          </div>
          <footer className="tp-rodape">
            <span><strong>Somente leitura:</strong> nenhum comando é enviado ao robô ou ao CLP.</span>
            <span>Contrato v{SCHEMA_VERSION}</span>
            <span>Módulo {modo === 'shell' ? 'montado pelo App Shell' : 'isolado · porta 8082'}</span>
            <span>Teste inicial em velocidade reduzida (20 %) · fora do raio de 500 mm</span>
          </footer>
        </div>
      </div>
      {extras}
    </div>
  );
}

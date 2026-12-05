import { useEffect, useState } from 'react';
import type { Fonte, ShellIsolado } from './shellIsolado';

const INJECOES: Array<[string, string]> = [
  ['fora-de-faixa', 'Posição fora de faixa'],
  ['temperatura', 'Temperatura > 50 °C'],
  ['emergencia', 'Emergência'],
  ['congelar', 'Congelar telemetria'],
  ['ruido', 'Ruído alto'],
  ['sem-juntas', 'Sem juntas'],
];

/**
 * Controles do SIMULADOR (só no modo isolado). Mudam os dados falsos gerados
 * no navegador para produzir as evidências da Sprint 3. Não existe caminho
 * daqui até o robô ou o CLP.
 */
export function PainelSimulador({ shell }: { shell: ShellIsolado }) {
  const [fonte, setFonte] = useState<Fonte>(shell.fonte);
  const [, forcar] = useState(0);
  useEffect(() => shell.ouvirFonte((f) => { setFonte(f); forcar((n) => n + 1); }), [shell]);
  const sim = shell.simulador;
  const params = new URLSearchParams(window.location.search);
  const link = (mudancas: Record<string, string>) => {
    const p = new URLSearchParams(params);
    Object.entries(mudancas).forEach(([k, v]) => p.set(k, v));
    return `?${p.toString()}${window.location.hash}`;
  };

  return (
    <aside className="sim-painel" aria-label="Simulador de telemetria" data-bs-theme="dark">
      <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
        <strong className="s40-titulo">Simulador · modo isolado</strong>
        <span className="s40-selo cinza">fonte: {fonte === 'mock' ? 'mock WebSocket :8080' : 'gerador no navegador'}</span>
        <span className="small text-secondary">Altera só os dados simulados. Nada aqui chega ao robô ou ao CLP.</span>
      </div>
      {fonte === 'local' && sim ? (
        <div className="d-flex flex-wrap gap-2 align-items-center">
          {INJECOES.map(([tipo, rotulo]) => {
            const on = sim.injecoes[tipo as keyof typeof sim.injecoes];
            return (
              <button key={tipo} type="button" className={`btn btn-sm ${on ? 'btn-danger' : 'btn-outline-light'}`} aria-pressed={on}
                onClick={() => { sim.injetar(tipo); forcar((n) => n + 1); }} data-injecao={tipo}>
                {rotulo}
              </button>
            );
          })}
          <span className="vr mx-1" />
          <div className="btn-group btn-group-sm" role="group" aria-label="Perfil do simulador">
            <a className={`btn ${sim.cfg.perfil === 'completo' ? 'btn-light' : 'btn-outline-light'}`} href={link({ perfil: 'completo', fonte: 'local' })}>Completo</a>
            <a className={`btn ${sim.cfg.perfil === 'bancada' ? 'btn-light' : 'btn-outline-light'}`} href={link({ perfil: 'bancada', fonte: 'local' })}>Bancada (padrão)</a>
          </div>
          <div className="btn-group btn-group-sm" role="group" aria-label="Velocidade simulada">
            {[20, 50, 100].map((v) => (
              <a key={v} className={`btn ${sim.cfg.velocidadePercent === v ? 'btn-light' : 'btn-outline-light'}`} href={link({ vel: String(v), fonte: 'local' })}>{v}%</a>
            ))}
          </div>
        </div>
      ) : (
        <p className="small mb-0">
          Conectado ao mock. Para injetar falhas use as teclas no terminal do mock: <code>f</code> faixa · <code>t</code> temperatura ·{' '}
          <code>e</code> emergência · <code>c</code> congelar · <code>r</code> ruído · <code>j</code> sem juntas.
        </p>
      )}
    </aside>
  );
}

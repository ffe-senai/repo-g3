import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { contarOuvintes, type SnapshotTelemetria } from '../bus/telemetriaStore';
import { estatistica, iniciarMedicao, inscreverMedidor, lerMedidor, memoriaAtualMb } from '../lib/medidorDesempenho';
import { PERIODO_TELEMETRIA_MS } from '../config/envelope';
import { horaCurta, TRAVESSAO } from '../lib/formatar';

interface Props { snap: SnapshotTelemetria }

function baixar(nome: string, conteudo: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(conteudo, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url; a.download = nome; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Rota de diagnóstico (Sprint 3, atividade 6.7): JSON bruto do último ciclo,
 * carimbo de hora do pacote, intervalo entre pacotes e medição de desempenho
 * (atividade 6.6: FPS e memória em sessão de dez minutos).
 */
export function Diagnostico({ snap }: Props) {
  const [fps, setFps] = useState(0);
  const medidor = useSyncExternalStore(inscreverMedidor, lerMedidor, lerMedidor);

  // contador de quadros do navegador
  useEffect(() => {
    let n = 0, t0 = performance.now(), id = 0;
    const loop = (t: number) => {
      n++;
      if (t - t0 >= 1000) { setFps(Math.round((n * 1000) / (t - t0))); n = 0; t0 = t; }
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, []);

  const s = useMemo(() => estatistica(snap.intervalos), [snap.intervalos]);
  const ultimo = snap.ultimo;
  const atrasoMs = ultimo && snap.recebidoEmEpoch ? snap.recebidoEmEpoch - Date.parse(ultimo.timestamp) : null;
  const pontos = snap.intervalos.slice(-60);
  const maxY = Math.max(1000, ...pontos);
  const linha = pontos.map((v, i) => `${(i / Math.max(1, pontos.length - 1)) * 300},${70 - (v / maxY) * 66}`).join(' ');
  const yRef = 70 - (PERIODO_TELEMETRIA_MS / maxY) * 66;

  return (
    <div className="d-grid gap-3">
      <div className="row row-cols-2 row-cols-md-4 g-2">
        {[
          ['Carimbo do pacote', horaCurta(ultimo?.timestamp)],
          ['Recebido às', snap.recebidoEmEpoch ? horaCurta(new Date(snap.recebidoEmEpoch).toISOString()) : TRAVESSAO],
          ['Intervalo entre pacotes', snap.intervaloMs === null ? TRAVESSAO : `${snap.intervaloMs.toFixed(0)} ms`],
          ['Atraso origem → tela', atrasoMs === null ? TRAVESSAO : `${atrasoMs} ms`],
          ['Média · desvio (últ. 120)', s ? `${s.media.toFixed(0)} · ${s.desvio.toFixed(0)} ms` : TRAVESSAO],
          ['Mín · máx', s ? `${s.min.toFixed(0)} · ${s.max.toFixed(0)} ms` : TRAVESSAO],
          ['Pacotes · descartados', `${snap.total} · ${snap.descartados}`],
          ['FPS · ouvintes ativos', `${fps} · ${contarOuvintes()}`],
        ].map(([rot, val]) => (
          <div className="col" key={rot}>
            <div className="tp-cartao">
              <div className="small text-secondary">{rot}</div>
              <div className="tp-metrica" data-testid={`diag-${rot}`}>{val}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="tp-cartao">
        <div className="tp-cartao-titulo"><span>Intervalo entre pacotes (último minuto)</span><span className="text-secondary fw-normal">linha tracejada = 500 ms</span></div>
        <svg className="tp-sparkline" viewBox="0 0 300 70" preserveAspectRatio="none" role="img" aria-label="Intervalos entre pacotes">
          <line x1="0" x2="300" y1={yRef} y2={yRef} stroke="#9aa6b1" strokeDasharray="4 4" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          {pontos.length > 1 && <polyline points={linha} fill="none" stroke="#2f7ed8" strokeWidth="2" vectorEffect="non-scaling-stroke" />}
        </svg>
      </div>

      <div className="tp-cartao">
        <div className="tp-cartao-titulo">
          <span>JSON bruto do último ciclo</span>
          <span className="d-flex gap-2">
            <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => navigator.clipboard?.writeText(JSON.stringify(snap.ultimoBruto, null, 2))}>Copiar</button>
            <button type="button" className="btn btn-sm btn-outline-primary" disabled={!snap.ultimoBruto} onClick={() => baixar(`telemetria-grupo3-${Date.now()}.json`, snap.ultimoBruto)}>Baixar JSON</button>
          </span>
        </div>
        <pre className="tp-json" data-testid="json-bruto">{snap.ultimoBruto ? JSON.stringify(snap.ultimoBruto, null, 2) : 'Nenhum pacote recebido ainda.'}</pre>
      </div>

      <div className="tp-cartao">
        <div className="tp-cartao-titulo"><span>Medição de desempenho (atividade 6.6)</span></div>
        <p className="small mb-2">
          Grava FPS, memória JavaScript, intervalo médio dos pacotes e número de ouvintes a cada 10 s. Ao final, baixe o relatório e
          registre no README.
        </p>
        <div className="d-flex flex-wrap gap-2 align-items-center">
          <button type="button" className="btn btn-sm btn-primary" disabled={medidor.medindo} onClick={() => iniciarMedicao(600000)}>Medir 10 minutos</button>
          <button type="button" className="btn btn-sm btn-outline-secondary" disabled={medidor.medindo} onClick={() => iniciarMedicao(60000)}>Teste rápido (1 min)</button>
          {medidor.medindo && <span className="small">Medindo… {medidor.amostras} de {medidor.duracaoMs / 10000} amostras. Volte para Executar para medir com o 3D.</span>}
          {medidor.relatorio && (
            <button type="button" className="btn btn-sm btn-success" onClick={() => baixar(`desempenho-grupo3-${Date.now()}.json`, medidor.relatorio)}>Baixar relatório</button>
          )}
          <span className="small text-secondary">Memória JS: {memoriaAtualMb() === null ? 'não exposta por este navegador' : `${memoriaAtualMb()!.toFixed(1)} MB`}</span>
        </div>
      </div>
    </div>
  );
}

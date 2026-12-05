/**
 * Substituto do App Shell para rodar o módulo sozinho (porta 8082).
 *
 * Faz exatamente o que o App Shell do Grupo 1 faz (Sprint 2): abre UMA conexão
 * WebSocket com token na URL e repassa cada pacote com
 * window.dispatchEvent(new CustomEvent('smart40:telemetria', { detail })).
 * Também publica 'smart40:conexao'.
 *
 * Se o mock (ws://localhost:8080) não responder, usa o mesmo gerador de
 * telemetria no navegador, para a demonstração funcionar na Vercel.
 * Este arquivo NÃO entra no robo-spa.js: dentro do App Shell quem conecta é
 * o Grupo 1.
 */
import { EVENTOS, type EstadoConexao, type TelemetriaGlobal } from '@smart40/contracts';
import { criarSimulador } from '@smart40/simulador';

export type Fonte = 'mock' | 'local';
export interface ShellIsolado {
  fonte: Fonte;
  simulador: ReturnType<typeof criarSimulador> | null;
  parar(): void;
  ouvirFonte(f: (fonte: Fonte) => void): () => void;
}

const publicar = (detail: TelemetriaGlobal) => window.dispatchEvent(new CustomEvent(EVENTOS.telemetria, { detail }));
let ultimaTelemetria: string | null = null;
let estadoAtual: EstadoConexao | null = null;
const conexao = (estado: EstadoConexao) => {
  estadoAtual = estado;
  window.dispatchEvent(new CustomEvent(EVENTOS.conexao, { detail: { estado, ultimaTelemetria } }));
};
/** Pacote chegou: se estava STALE/CONNECTING, volta a CONNECTED. */
const chegouPacote = () => { if (estadoAtual !== 'CONNECTED') conexao('CONNECTED'); };

export function iniciarShellIsolado(): ShellIsolado {
  const params = new URLSearchParams(window.location.search);
  const forcar = params.get('fonte'); // 'local' | 'mock' | null
  const perfil = params.get('perfil') === 'bancada' ? 'bancada' : 'completo';
  const velocidade = Number(params.get('vel') ?? 20);
  const wsBase = import.meta.env.VITE_WS_URL ?? 'ws://localhost:8080';
  const token = import.meta.env.VITE_DEV_TOKEN ?? 'unidade1-grupo3'; // token do simulador, não é credencial industrial

  const ouvintesFonte = new Set<(f: Fonte) => void>();
  const shell: ShellIsolado = {
    fonte: 'mock',
    simulador: null,
    parar: () => {},
    ouvirFonte(f) { ouvintesFonte.add(f); return () => ouvintesFonte.delete(f); },
  };
  let ws: WebSocket | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;
  let retry: ReturnType<typeof setTimeout> | null = null;
  let vigia: ReturnType<typeof setInterval> | null = null;
  let ultimoPacote = 0;
  let parado = false;

  const definirFonte = (f: Fonte) => { shell.fonte = f; ouvintesFonte.forEach((cb) => cb(f)); };

  function iniciarLocal() {
    if (timer) return;
    definirFonte('local');
    const sim = criarSimulador({ perfil, velocidadePercent: velocidade, origem: 'simulador-local' });
    shell.simulador = sim;
    (window as unknown as { __smart40Sim?: typeof sim }).__smart40Sim = sim;
    let t = performance.now();
    conexao('CONNECTED');
    timer = setInterval(() => {
      const agora = performance.now();
      sim.passo((agora - t) / 1000);
      t = agora;
      if (sim.injecoes.congelar) return;
      const p = sim.pacote() as TelemetriaGlobal;
      ultimaTelemetria = p.timestamp;
      ultimoPacote = agora;
      chegouPacote();
      publicar(p);
    }, 500);
  }

  function conectarMock(primeiraVez: boolean) {
    if (parado) return;
    conexao('CONNECTING');
    let abriu = false;
    ws = new WebSocket(`${wsBase}?token=${encodeURIComponent(token)}`);
    ws.onopen = () => { abriu = true; definirFonte('mock'); conexao('CONNECTED'); };
    ws.onmessage = (ev) => {
      try {
        const p = JSON.parse(String(ev.data));
        if (p?.type === 'command.ack') return;
        ultimaTelemetria = p?.timestamp ?? null;
        ultimoPacote = performance.now();
        chegouPacote();
        publicar(p);
      } catch {
        // payload que nem é JSON: repassa assim mesmo para a store contar como descartado
        publicar(ev.data as unknown as TelemetriaGlobal);
      }
    };
    ws.onclose = () => {
      ws = null;
      if (parado) return;
      if (!abriu && primeiraVez && forcar !== 'mock') { iniciarLocal(); return; } // sem mock: simulador no navegador
      conexao('DISCONNECTED');
      retry = setTimeout(() => conectarMock(false), 3000); // reconecta sem duplicar listeners
    };
  }

  if (forcar === 'local') iniciarLocal();
  else conectarMock(true);

  // vigia do App Shell: sem pacote por mais de 1,5 s → STALE
  vigia = setInterval(() => {
    if (ultimoPacote && estadoAtual === 'CONNECTED' && performance.now() - ultimoPacote > 1500) conexao('STALE');
  }, 500);

  shell.parar = () => {
    parado = true;
    ws?.close();
    if (timer) clearInterval(timer);
    if (retry) clearTimeout(retry);
    if (vigia) clearInterval(vigia);
  };
  return shell;
}

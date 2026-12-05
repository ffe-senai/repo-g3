#!/usr/bin/env node
// mock_server_smart40.js · Simulador WebSocket da Planta N2 (Sprint 2)
//
// Publica a telemetria global a cada 500 ms (2 vezes por segundo) para o App
// Shell. Segurança do handshake: token na URL (?token=...) e checagem do
// cabeçalho Origin. Nenhum comando é aceito: o módulo do Grupo 3 é somente
// leitura na Sprint 3; mensagens recebidas são respondidas com REJECTED.
//
// Uso:
//   node mock/mock_server_smart40.js                       # perfil completo, 20 % de velocidade
//   node mock/mock_server_smart40.js --perfil=bancada      # só o que o Smart40.urp expõe ao CLP
//   node mock/mock_server_smart40.js --velocidade=100 --porta=8080
//
// Teclas durante a execução (injeção de falhas para as evidências da Sprint 3):
//   f fora de faixa · t temperatura > 50 °C · e emergência · c congelar envio (STALE)
//   r ruído alto · j juntas ausentes · s status · q sair
import { WebSocketServer } from 'ws';
import { criarSimulador } from '@smart40/simulador';

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')));
const PORTA = Number(args.porta ?? process.env.MOCK_PORT ?? 8080);
const PERIODO_MS = Number(args.periodo ?? 500);
const TOKENS = (process.env.MOCK_TOKENS ?? 'unidade1-grupo1,unidade1-grupo2,unidade1-grupo3,unidade1-grupo4,unidade1-grupo5').split(',');
const ORIGENS = (process.env.MOCK_ORIGINS ?? 'http://localhost:9000,http://localhost:8082,http://127.0.0.1:8082,http://localhost:4173').split(',');
const ACEITAR_GITHUB_DEV = (process.env.MOCK_ALLOW_CODESPACES ?? '1') === '1'; // URLs *.app.github.dev do Codespaces

const sim = criarSimulador({
  perfil: args.perfil ?? 'completo',
  velocidadePercent: Number(args.velocidade ?? 20),
  semente: Number(args.semente ?? 40),
});

function origemPermitida(origin) {
  if (!origin) return true; // clientes Node/CLI (testes) não enviam Origin
  if (ORIGENS.includes(origin)) return true;
  return ACEITAR_GITHUB_DEV && /^https:\/\/[a-z0-9-]+\.app\.github\.dev$/.test(origin);
}

const wss = new WebSocketServer({
  port: PORTA,
  verifyClient: ({ req, origin }, aceitar) => {
    const token = new URL(req.url, 'http://x').searchParams.get('token');
    if (!TOKENS.includes(token)) return aceitar(false, 401, 'token inválido');
    if (!origemPermitida(origin)) return aceitar(false, 403, 'origem não autorizada');
    aceitar(true);
  },
});

wss.on('connection', (ws, req) => {
  const token = new URL(req.url, 'http://x').searchParams.get('token');
  console.log(`[mock] conectado: ${token} (${wss.clients.size} cliente(s))`);
  ws.on('message', (raw) => {
    // Sprint 3: nenhuma tag de escrita. Comandos são recusados e registrados.
    let id = null;
    try { id = JSON.parse(String(raw)).commandId ?? null; } catch { /* payload inválido */ }
    ws.send(JSON.stringify({ type: 'command.ack', commandId: id, status: 'REJECTED', mensagem: 'Mock somente leitura (Sprint 3)' }));
  });
  ws.on('close', () => console.log(`[mock] desconectado: ${token}`));
});

let ultimo = Date.now();
setInterval(() => {
  const agora = Date.now();
  sim.passo((agora - ultimo) / 1000);
  ultimo = agora;
  if (sim.injecoes.congelar) return; // simula perda de telemetria (o App Shell marca STALE)
  const msg = JSON.stringify(sim.pacote(new Date(agora)));
  for (const c of wss.clients) if (c.readyState === 1) c.send(msg);
}, PERIODO_MS);

console.log(`[mock] Smart 4.0 · Planta N2 · ws://localhost:${PORTA}?token=unidade1-grupo3`);
console.log(`[mock] perfil=${sim.cfg.perfil} · velocidade=${sim.cfg.velocidadePercent}% · período=${PERIODO_MS} ms`);

const TECLAS = { f: 'fora-de-faixa', t: 'temperatura', e: 'emergencia', c: 'congelar', r: 'ruido', j: 'sem-juntas' };
if (process.stdin.isTTY) {
  console.log('[mock] teclas: f faixa · t temperatura · e emergência · c congelar · r ruído · j sem juntas · s status · q sair');
  process.stdin.setRawMode(true);
  process.stdin.resume();
  process.stdin.on('data', (b) => {
    const k = String(b).toLowerCase();
    if (k === 'q' || b[0] === 3) process.exit(0);
    if (k === 's') return console.log('[mock]', sim.info(), sim.injecoes);
    if (TECLAS[k]) console.log(`[mock] ${TECLAS[k]}: ${sim.injetar(TECLAS[k]) ? 'LIGADO' : 'desligado'}`);
  });
}
// Injeção também por variável de ambiente (útil no CI): MOCK_INJETAR=fora-de-faixa,temperatura
for (const tipo of (process.env.MOCK_INJETAR ?? '').split(',').filter(Boolean)) sim.injetar(tipo, true);

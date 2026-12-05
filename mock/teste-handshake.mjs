import WebSocket from 'ws';
const tenta = (url, origin) => new Promise((res) => {
  const ws = new WebSocket(url, origin ? { origin } : {});
  ws.on('open', () => { ws.once('message', (m) => { const j = JSON.parse(m); ws.send(JSON.stringify({ commandId: 'teste-1', acao: 'START', simulation: true })); ws.on('message', (a) => { const k = JSON.parse(a); if (k.type === 'command.ack') { res(`ACEITO · 1º pacote ${j.eventId} · resposta a comando: ${k.status}`); ws.close(); } }); }); });
  ws.on('unexpected-response', (_q, r) => res(`RECUSADO HTTP ${r.statusCode}`));
  ws.on('error', (e) => res('ERRO ' + e.message));
});
console.log('token certo, sem Origin      :', await tenta('ws://localhost:8080?token=unidade1-grupo3'));
console.log('token certo, Origin 8082     :', await tenta('ws://localhost:8080?token=unidade1-grupo3', 'http://localhost:8082'));
console.log('token errado                 :', await tenta('ws://localhost:8080?token=aluno-token-x'));
console.log('sem token                    :', await tenta('ws://localhost:8080'));
console.log('Origin não autorizada        :', await tenta('ws://localhost:8080?token=unidade1-grupo3', 'https://site-qualquer.com'));

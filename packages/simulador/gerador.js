// Simulador de telemetria do Robô UR3e · Bancada 3 (Montagem) · Smart40.urp
//
// Gera o mesmo pacote TelemetriaGlobal (contrato v1) que o App Shell publica,
// seguindo o handshake real do programa Smart40.urp: o CLP escreve o número da
// função no registrador inteiro e o robô devolve o bit de execução.
// O movimento das juntas é calculado com a cinemática do UR3e.
//
// Usado em dois lugares:
//  - mock/mock_server_smart40.js (Node, WebSocket na porta 8080);
//  - frontend/robo/src/dev (navegador, quando não há mock rodando).
//
// Perfis:
//  - 'completo': simulador da Sprint 2 (posição, juntas, garra, temperatura);
//  - 'bancada' : só o que o programa padrão expõe ao CLP (Sprint 3, seção 3):
//                rotina, executando e garra. Posição, juntas e temperatura = null.
import { DEG, fk, ik, downPose, seedFor, toR, grausEnvolvidos } from './cinematica-ur3e.js';

export const ROTINAS_SMART40 = {
  1: 'Esteira para posição 1 [B1]', 2: 'Esteira para posição 2 [B2]', 3: 'Esteira para posição 3 [B3]',
  4: 'Lâmina processo 1', 5: 'Lâmina processo 2', 6: 'Lâmina processo 3', 7: 'Foto lâmina', 8: 'Descarte lâmina',
  9: 'Bloco 1 lâmina 1', 10: 'Bloco 1 lâmina 3', 11: 'Bloco 1 lâmina 2',
  12: 'Bloco 2 lâmina 1', 13: 'Bloco 2 lâmina 3', 14: 'Bloco 2 lâmina 2',
  15: 'Bloco 3 lâmina 1', 16: 'Bloco 3 lâmina 3', 17: 'Bloco 3 lâmina 2',
  18: 'Posição 3 + tampa', 19: 'Empilhando 2 andares', 20: 'Empilhando 3 andares',
  21: 'Retirada posição 3', 22: 'Retirada posição 1', 23: 'Rampa para esteira', 24: 'Home',
  25: 'Lâmina coleta 1', 26: 'Lâmina coleta 2', 27: 'Lâmina coleta 3',
};

// ---- geometria da bancada (mesma do gêmeo 3D; coordenadas do tampo, m) ----
const SB = { w: 0.07, h: 0.048, lw: 0.054, lh: 0.042 };
const NEST = { y: 0.10, z: -0.17, x: [0.12, 0.0, -0.12] };
const NEST_Y = NEST.y + 0.003;
const MAG = { x: -0.275, z: NEST.z, y: NEST_Y, n: 8 };
const GF = 0.026, Y_SAFE = 0.25, Y_LAM = 0.31;
const READY = [0.05, 0.27, -0.07];       // Home_Retirada
const HOME_FOTO = [0.12, 0.3, -0.02];    // Home_fotolamina
const LIMITE = [-0.15, 0.3, 0.0];        // Limite_montagem
const DESCARTE = [0.0, 0.25, 0.33];      // Descarte
const CAM_PRESENT = [0.205, 0.27, -0.10];
const PICK_X = 0.12, CONV_ZB = 0.42, CONV_Y = 0.012;
const tilt = 25 * DEG, ABAX = -0.325, footY = 0.028;
function abaGrip(z) {
  const up = [-Math.sin(tilt), Math.cos(tilt), 0];
  const c = [ABAX + up[0] * SB.lh / 2, footY + up[1] * SB.lh / 2, z];
  return [c[0] + up[0] * (SB.lh / 2 - 0.012), c[1] + up[1] * (SB.lh / 2 - 0.012), z];
}
const ABA = [-0.04, 0.06, 0.16].map(abaGrip);
const SLOTS = { esquerda: [-0.031, 0, 'z'], direita: [0.031, 0, 'z'], frontal: [0, -0.031, 'x'] };
const LAM_ORDER = [['esquerda', 0], ['direita', 1], ['frontal', 2]]; // L1, L3, L2
const nestsFor = (n) => (n === 1 ? [2] : n === 2 ? [0, 2] : [0, 1, 2]);
const up = (p, y) => [p[0], Math.max(y, p[1] + 0.06), p[2]];
const ABERTA = 0.09; // distância entre mordentes com a garra toda aberta (m)
const larguraParaMm = (w) => Math.max(0, Math.min(40, ((w - 0.05) / 0.04) * 40));

/** Programa de um pedido (1 a 3 andares) como lista de passos. */
function programaDoPedido(nAndares, rand) {
  const P = [];
  const call = (n) => P.push({ k: 'call', n });
  const fim = () => P.push({ k: 'fim' });
  const J = (p, jaw, psi) => P.push({ k: 'J', p, jaw, psi });
  const L = (p) => P.push({ k: 'L', p });
  const G = (w, segura = false) => P.push({ k: 'G', w, segura });
  const W = (s, operador = false) => P.push({ k: 'W', s, operador });
  const pega = (tcp, w, safe = Y_SAFE) => { J(up(tcp, safe), 'x'); G(Math.min(ABERTA, w + 0.016)); L(tcp); G(w, true); L(up(tcp, safe)); };
  const solta = (tcp, safe = Y_SAFE) => { J(up(tcp, safe), 'x'); L(tcp); G(Math.min(ABERTA, SB.w + 0.016)); L(up(tcp, safe)); };
  const nests = nestsFor(nAndares);
  for (let i = 0; i < nAndares; i++) {
    const b = nests[i];
    W(2.5); // base chegando pela esteira (robô pronto, aguardando o CLP)
    call(b + 1);
    J(READY, 'x'); G(ABERTA);
    J([PICK_X + 0.045, 0.1, CONV_ZB], 'x'); L([PICK_X + 0.045, 0.05, CONV_ZB]); L([PICK_X + 0.045, 0.1, CONV_ZB]);
    pega([PICK_X, CONV_Y + GF, CONV_ZB], SB.w);
    J(READY, 'x');
    solta([NEST.x[b], NEST_Y + GF + 0.003, NEST.z]);
    J(READY, 'z');
    fim();
    for (const [slot, k] of LAM_ORDER) {
      for (;;) {
        call(4 + k);
        J(HOME_FOTO, 'z'); G(0.075); J(LIMITE, 'z');
        J(up(ABA[k], Y_LAM), 'z'); L(ABA[k]); G(SB.lw, true); L(up(ABA[k], Y_LAM));
        J(LIMITE, 'z'); J(HOME_FOTO, 'z');
        fim();
        call(7);
        J(CAM_PRESENT, 'z', Math.PI / 2); W(0.9); J(HOME_FOTO, 'z');
        fim();
        if (rand() > 0.08) break;
        call(8); // reprovada: espera o toque do operador
        J(DESCARTE, 'z'); W(2.4, true); G(0.075); J(HOME_FOTO, 'z');
        fim();
      }
      const [dx, dz, jaw] = SLOTS[slot];
      const rel = [NEST.x[b] + dx, NEST_Y + 0.006 + SB.lh / 2 + 0.024, NEST.z + dz];
      call(9 + b * 3 + k);
      if (jaw === 'x') J(HOME_FOTO, 'x');
      J(up(rel, Y_LAM), jaw); L(rel); G(0.075); L(up(rel, Y_LAM)); J(HOME_FOTO, jaw);
      fim();
    }
  }
  // 18 · tampa no bloco da posição 3
  const b3 = nests[nAndares - 1];
  call(18);
  pega([MAG.x, MAG.y + (MAG.n - 1) * 0.008 + 0.014, MAG.z], SB.w);
  solta([NEST.x[b3], NEST_Y + SB.h + 0.017, NEST.z]);
  fim();
  // 19/20 · empilhamento sobre B1
  if (nAndares > 1) {
    call(nAndares === 2 ? 19 : 20);
    for (let i = 1; i < nAndares; i++) {
      pega([NEST.x[nests[i]], NEST_Y + GF, NEST.z], SB.w, Y_SAFE + 0.03);
      solta([NEST.x[nests[0]], NEST_Y + i * SB.h + GF + 0.003, NEST.z], Y_SAFE + 0.03);
    }
    fim();
  }
  // 21/22 · retirada do bloco montado para a esteira
  const xFinal = NEST.x[nests[0]];
  call(nAndares === 1 ? 21 : 22);
  pega([xFinal, NEST_Y + (nAndares - 1) * SB.h + GF, NEST.z], SB.w, 0.3);
  solta([PICK_X, CONV_Y + (nAndares - 1) * SB.h + GF + 0.003, CONV_ZB], 0.3);
  fim();
  call(24);
  J(READY, 'z');
  fim();
  return P;
}

const easeS = (t) => t * t * (3 - 2 * t);

/** Converte o programa em segmentos de tempo com juntas inicial e final. */
function compilar(P, estado) {
  const segs = [];
  let { q, w, rot } = estado;
  let exe = false, segura = estado.segura, psi = estado.psi;
  const push = (T, q1, w1, o = {}) => { segs.push({ T, q0: q, q1, w0: w, w1, rot, exe, segura, ease: o.ease ?? true, operador: !!o.operador, escala: o.escala ?? true }); q = q1; w = w1; };
  const solve = (p, jaw, psiFix) => {
    const pr = toR(p);
    const cands = psiFix !== undefined ? [psiFix] : jaw === 'x' ? [0, Math.PI] : [Math.PI / 2, -Math.PI / 2];
    let best = null;
    for (const c of cands) {
      const r = ik(downPose(pr, c), seedFor(pr, c, q));
      const cost = Math.abs(r.q[5] - q[5]) + (r.ok ? 0 : 100);
      if (!best || cost < best.cost) best = { ...r, psi: c, cost };
    }
    if (!best.ok) estado.falhasIk++;
    return best;
  };
  for (const s of P) {
    if (s.k === 'call') { push(0.15, q, w, { escala: false }); rot = s.n; exe = true; push(0.25, q, w, { escala: false }); }
    else if (s.k === 'fim') { exe = false; push(0.4, q, w, { escala: false }); }
    else if (s.k === 'W') push(s.s, q, w, { operador: s.operador, escala: !s.operador });
    else if (s.k === 'G') { segura = s.segura; push(0.3, q, s.w); }
    else if (s.k === 'J') {
      const r = solve(s.p, s.jaw, s.psi);
      psi = r.psi;
      const d = Math.max(...r.q.map((v, i) => Math.abs(v - q[i])));
      push(Math.max(0.45, d / 1.7), r.q, w);
    } else if (s.k === 'L') {
      const t0 = fk(q).tcp, p0 = [t0[3], t0[7], t0[11]], p1 = toR(s.p);
      const dist = Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
      const n = Math.max(2, Math.ceil(dist / 0.02)), T = Math.max(0.25, dist / 0.24);
      for (let i = 1; i <= n; i++) {
        const f = i / n, pp = [p0[0] + (p1[0] - p0[0]) * f, p0[1] + (p1[1] - p0[1]) * f, p0[2] + (p1[2] - p0[2]) * f];
        const r = ik(downPose(pp, psi), q, 40);
        if (!r.ok) estado.falhasIk++;
        push(T / n, r.q, w, { ease: false });
      }
    }
  }
  Object.assign(estado, { q, w, rot, segura, psi });
  return segs;
}

/** Gerador pseudoaleatório determinístico (mulberry32), para repetir testes. */
function mulberry32(seed) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/**
 * Cria o simulador.
 * @param {{perfil?: 'completo'|'bancada', velocidadePercent?: number, unidade?: string, origem?: string, semente?: number, ruidoMm?: number}} opcoes
 */
export function criarSimulador(opcoes = {}) {
  const cfg = { perfil: 'completo', velocidadePercent: 20, unidade: 'unidade1', origem: 'mock', semente: 40, ruidoMm: 0.6, ...opcoes };
  const rand = mulberry32(cfg.semente);
  const q0 = [-150 * DEG, -100 * DEG, 100 * DEG, -90 * DEG, -90 * DEG, -60 * DEG];
  const estado = { q: q0, w: ABERTA, rot: 24, segura: false, psi: Math.PI / 2, falhasIk: 0 };
  // posiciona em Home_Retirada antes do primeiro pedido
  compilar([{ k: 'J', p: READY, jaw: 'z' }], estado);
  const injecoes = { 'fora-de-faixa': false, temperatura: false, emergencia: false, congelar: false, ruido: false, 'sem-juntas': false };
  const temp = [31, 33, 34, 30, 29, 29];
  let segs = [], idx = 0, tSeg = 0, seq = 0, pedidos = 0;
  let atual = { q: estado.q.slice(), w: estado.w, rot: estado.rot, exe: false, segura: false };
  let qAnterior = estado.q.slice();

  function proximoPedido() {
    const n = 1 + Math.floor(rand() * 3);
    pedidos++;
    segs = compilar(programaDoPedido(n, rand), estado);
    idx = 0; tSeg = 0;
  }
  proximoPedido();

  /** Avança o tempo do simulador (s). Na emergência o robô fica parado. */
  function passo(dt) {
    if (injecoes.emergencia) return;
    const escala = Math.max(0.05, cfg.velocidadePercent / 100);
    let resto = dt;
    while (resto > 0) {
      if (idx >= segs.length) proximoPedido();
      const s = segs[idx];
      const T = s.escala ? s.T / escala : s.T;
      const falta = T - tSeg;
      let k;
      if (resto < falta) { tSeg += resto; resto = 0; k = tSeg / T; }
      else { resto -= falta; idx++; tSeg = 0; k = 1; }
      const e = s.ease ? easeS(k) : k;
      atual = { q: s.q0.map((v, i) => v + (s.q1[i] - v) * e), w: s.w0 + (s.w1 - s.w0) * e, rot: s.rot, exe: s.exe, segura: s.segura };
    }
    // temperatura: aquece com o esforço de cada junta, esfria em repouso
    for (let i = 0; i < 6; i++) {
      const vel = Math.abs(atual.q[i] - qAnterior[i]) / Math.max(dt, 1e-3);
      const alvo = 29 + Math.min(1, vel / 0.8) * 12 + (i === 1 || i === 2 ? 3 : 0);
      temp[i] += (alvo - temp[i]) * Math.min(1, dt / 40);
    }
    qAnterior = atual.q.slice();
  }

  const gauss = () => (rand() + rand() + rand() - 1.5) / 1.5;

  /** Monta o pacote TelemetriaGlobal do instante atual. */
  function pacote(agora = new Date()) {
    seq++;
    const T = fk(atual.q).tcp;
    const ruido = injecoes.ruido ? 6 : cfg.ruidoMm;
    let pos = { x: T[3] * 1000 + gauss() * ruido, y: T[7] * 1000 + gauss() * ruido, z: T[11] * 1000 + gauss() * ruido };
    if (injecoes['fora-de-faixa']) pos = { ...pos, x: 812.4 };
    const r1 = (v) => Math.round(v * 10) / 10;
    const juntas = atual.q.map((v) => r1(grausEnvolvidos(v)));
    const temps = temp.map((v, i) => r1(injecoes.temperatura && i === 2 ? 56.3 : v));
    const emerg = injecoes.emergencia;
    const completo = cfg.perfil === 'completo';
    return {
      schemaVersion: '1.0.0',
      eventId: `${cfg.origem}-${String(seq).padStart(6, '0')}`,
      timestamp: agora.toISOString(),
      source: cfg.origem,
      unidade: cfg.unidade,
      roboUR: {
        rotinaEmExecucao: atual.rot,
        executando: emerg ? false : atual.exe,
        garraFechada: atual.segura,
        posicaoCartesiana: completo ? { x: r1(pos.x), y: r1(pos.y), z: r1(pos.z) } : null,
        posicaoJuntas: completo && !injecoes['sem-juntas'] ? juntas : null,
        aberturaGarraMm: completo ? r1(larguraParaMm(atual.w)) : null,
        temperaturaMotores: completo ? temps : null,
        velocidadePercent: completo ? cfg.velocidadePercent : null,
        estado: completo ? (emerg ? 'EMERGENCY_STOP' : atual.exe ? 'MOVING' : 'IDLE') : null,
        emergencia: completo ? emerg : null,
      },
      clpMontagem: { estado: emerg ? 'STOP' : 'RUN' },
    };
  }

  return {
    cfg,
    injecoes,
    passo,
    pacote,
    /** Liga/desliga uma falha simulada (para gerar evidências da Sprint 3). */
    injetar(tipo, ligado = !injecoes[tipo]) {
      if (!(tipo in injecoes)) throw new Error(`injeção desconhecida: ${tipo}`);
      injecoes[tipo] = ligado;
      return injecoes[tipo];
    },
    info: () => ({ pedidos, falhasIk: estado.falhasIk, perfil: cfg.perfil, velocidadePercent: cfg.velocidadePercent }),
  };
}

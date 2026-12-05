// Cinemática do UR3e · DH padrão, base com z para cima. Funções puras, sem three.js.
// Usada pelo simulador de telemetria (Node e navegador) e pelo gêmeo 3D.
export const DEG = Math.PI / 180;
export const UR = {
  d: [0.15185, 0, 0, 0.13105, 0.08535, 0.0921],
  a: [0, -0.24355, -0.2132, 0, 0, 0],
  al: [Math.PI / 2, 0, 0, Math.PI / 2, -Math.PI / 2, 0],
};
export const TOOL = 0.13; // TCP: centro dos mordentes da garra EGH, a partir do flange (m)

export function dh(t, d, a, al) {
  const ct = Math.cos(t), st = Math.sin(t), ca = Math.cos(al), sa = Math.sin(al);
  return [ct, -st * ca, st * sa, a * ct, st, ct * ca, -ct * sa, a * st, 0, sa, ca, d, 0, 0, 0, 1];
}
function mul4(A, B) {
  const C = new Array(16);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++)
    C[r * 4 + c] = A[r * 4] * B[c] + A[r * 4 + 1] * B[4 + c] + A[r * 4 + 2] * B[8 + c] + A[r * 4 + 3] * B[12 + c];
  return C;
}
const I4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const T_TOOL = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, TOOL, 0, 0, 0, 1];

/** Cinemática direta: quadros T0..T6 e o TCP (T6 · Tz(tool)). */
export function fk(q) {
  const frames = [I4];
  let T = I4;
  for (let i = 0; i < 6; i++) { T = mul4(T, dh(q[i], UR.d[i], UR.a[i], UR.al[i])); frames.push(T); }
  return { frames, tcp: mul4(T, T_TOOL) };
}
const colOf = (T, c) => [T[c], T[4 + c], T[8 + c]];
const vsub = (u, v) => [u[0] - v[0], u[1] - v[1], u[2] - v[2]];
const vcross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
function solve6(A, b) {
  const n = 6, M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    const d = M[c][c] || 1e-12;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / d;
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((row, i) => row[n] / (row[i] || 1e-12));
}
/** Cinemática inversa por mínimos quadrados amortecidos (DLS) sobre o Jacobiano. */
export function ik(target, seed, maxIt = 120) {
  const q = seed.slice(), w = [1, 1, 1, 0.35, 0.35, 0.35], lam2 = 0.0004;
  let err = Infinity;
  for (let it = 0; it < maxIt; it++) {
    const { frames, tcp } = fk(q);
    const p = [tcp[3], tcp[7], tcp[11]];
    const ep = vsub(target.p, p);
    const ex = vcross(colOf(tcp, 0), target.x), ey = vcross(colOf(tcp, 1), target.y), ez = vcross(colOf(tcp, 2), target.z);
    const e = [ep[0], ep[1], ep[2], 0.5 * (ex[0] + ey[0] + ez[0]), 0.5 * (ex[1] + ey[1] + ez[1]), 0.5 * (ex[2] + ey[2] + ez[2])].map((v, i) => v * w[i]);
    err = Math.hypot(...e);
    if (err < 1e-6) break;
    const J = [[], [], [], [], [], []];
    for (let i = 0; i < 6; i++) {
      const F = frames[i], z = colOf(F, 2), jv = vcross(z, vsub(p, [F[3], F[7], F[11]]));
      const c6 = [jv[0], jv[1], jv[2], z[0], z[1], z[2]];
      for (let r = 0; r < 6; r++) J[r][i] = c6[r] * w[r];
    }
    const JJt = [];
    for (let r = 0; r < 6; r++) {
      JJt.push([]);
      for (let c = 0; c < 6; c++) {
        let s = 0;
        for (let k = 0; k < 6; k++) s += J[r][k] * J[c][k];
        JJt[r].push(s + (r === c ? lam2 : 0));
      }
    }
    const y = solve6(JJt, e), dq = [0, 0, 0, 0, 0, 0];
    for (let k = 0; k < 6; k++) for (let r = 0; r < 6; r++) dq[k] += J[r][k] * y[r];
    const mx = Math.max(...dq.map(Math.abs)), f = mx > 0.25 ? 0.25 / mx : 1;
    for (let k = 0; k < 6; k++) q[k] += dq[k] * f;
  }
  return { q, err, ok: err < 1e-4 };
}
/** Ferramenta apontando para baixo, mordentes (x da ferramenta) no ângulo psi. */
export function downPose(p, psi) {
  const c = Math.cos(psi), s = Math.sin(psi);
  return { p, x: [c, s, 0], y: [s, -c, 0], z: [0, 0, -1] };
}
export const wrapNear = (a, ref) => { while (a - ref > Math.PI) a -= 2 * Math.PI; while (a - ref < -Math.PI) a += 2 * Math.PI; return a; };
/** Semente analítica: mantém o mesmo ramo de ombro/cotovelo em todo o ciclo. */
export function seedFor(p, psi, prev) {
  const r = Math.max(UR.d[3] + 1e-3, Math.hypot(p[0], p[1]));
  const q1 = wrapNear(Math.atan2(p[1], p[0]) + Math.PI - Math.asin(UR.d[3] / r), prev[0]);
  return [q1, -95 * DEG, 105 * DEG, -100 * DEG, -90 * DEG, wrapNear(q1 + Math.PI / 2 - psi, prev[5])];
}
// Base do robô sobre o tampo da bancada (tampo: x direita, y para cima, z para a esteira)
export const RB = [0, 0.017, 0.10];
export const toR = (p) => [p[0] - RB[0], -(p[2] - RB[2]), p[1] - RB[1]];
export const fromR = (r) => [r[0] + RB[0], r[2] + RB[1], -r[1] + RB[2]];
/** Ângulo em graus no intervalo (-180, 180]. */
export const grausEnvolvidos = (rad) => {
  let g = (rad / DEG) % 360;
  if (g > 180) g -= 360;
  if (g <= -180) g += 360;
  return g;
};

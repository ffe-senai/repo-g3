// @ts-nocheck
/* =====================================================================
   Gêmeo 3D da Bancada 3 (Montagem) · Three.js r169
   ---------------------------------------------------------------------
   Modelo da bancada, do UR3e e da garra SCHUNK EGH, extraído do gêmeo da
   versão anterior (seções 3 a 7) e transformado em uma fábrica:

     const g = criarGemeo3D(divContainer);
     g.definirJuntas([J1..J6 em graus] | null);
     g.definirGarra(aberturaMm | null, garraFechada | null);
     g.definirEstado({ estado, executando, rotina });
     g.destruir();

   Diferença importante para a versão anterior: o robô NÃO se move sozinho.
   Ele só reproduz os ângulos de junta que chegam na telemetria. Quando a
   telemetria não traz as juntas (programa padrão da bancada), o braço fica
   em modo "fantasma" (translúcido) e a interface avisa que a pose não está
   disponível: nada de inventar posição (Sprint 3, seção 3).
   ===================================================================== */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { DEG, UR, TOOL, dh, fk, ik, downPose, wrapNear, seedFor, RB, toR, fromR } from '@smart40/simulador/cinematica';

export function criarGemeo3D(container, opcoes = {}) {
  const ui = { hd: !!opcoes.hd, leve: false, autoLeve: opcoes.autoLeve !== false };
  const W = () => Math.max(1, container.clientWidth);
  const H = () => Math.max(1, container.clientHeight);
  // dados exibidos na tela do teach pendant 3D (vêm da telemetria)
  const tela = { rotina: null, estado: 'UNKNOWN' };

  /* =====================================================================
     3. Renderização · estúdio preto, luz de produto e oclusão ambiente
     ===================================================================== */
  const pixelRatio = () => (ui.leve ? 0.75 : Math.min(window.devicePixelRatio || 1, ui.hd ? 1.5 : 1.25));
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(pixelRatio());
  renderer.setSize(W(), H());
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x000000, 1);
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
  scene.environmentIntensity = 0.6;

  const camera = new THREE.PerspectiveCamera(30, W() / H(), 0.03, 60);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 0.35;
  controls.maxDistance = 16;
  controls.maxPolarAngle = 1.5;

  // luz de estúdio: chave suave, preenchimento, recorte frio por trás e lateral
  scene.add(new THREE.HemisphereLight(0xf2f5ff, 0x1b1b1d, 0.22));
  const key = new THREE.DirectionalLight(0xfff8ef, 3.1);
  key.position.set(-1.5, 3.4, 2.5);
  key.target.position.set(0, 0.7, 0.1);
  key.castShadow = true;
  Object.assign(key.shadow.camera, { left: -1.6, right: 1.6, top: 1.7, bottom: -1.4, near: 0.5, far: 9 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias = -0.0003;
  key.shadow.normalBias = 0.015;
  key.shadow.mapSize.set(2048, 2048);
  scene.add(key, key.target);
  const rimLight = new THREE.DirectionalLight(0xdbe6ff, 1.5);
  rimLight.position.set(2.2, 2.6, -2.4);
  scene.add(rimLight);
  const kicker = new THREE.DirectionalLight(0xffffff, 0.55);
  kicker.position.set(2.8, 0.9, 1.0);
  scene.add(kicker);

  let composer = null;
  function buildComposer() {
    try {
      const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
      composer = new EffectComposer(renderer, rt);
      composer.addPass(new RenderPass(scene, camera));
      const gtao = new GTAOPass(scene, camera, W(), H());
      gtao.blendIntensity = 0.9;
      gtao.updateGtaoMaterial({ radius: 0.12, distanceExponent: 1.6, thickness: 1.0, scale: 1.15, samples: 16 });
      gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
      composer.addPass(gtao);
      composer.addPass(new OutputPass());
      composer.setPixelRatio(pixelRatio());
      composer.setSize(W(), H());
    } catch (err) {
      console.warn('Oclusão ambiente indisponível', err);
      composer = null;
    }
  }

  /* =====================================================================
     4. Materiais, texturas e utilitários de geometria
     ===================================================================== */
  const canvasTextures = [];
  function canvasTex(w, h, draw, opts = {}) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    Object.assign(tex, opts);
    const entry = { tex, ctx, draw, w, h, redraw() { this.draw(this.ctx, this.w, this.h); this.tex.needsUpdate = true; } };
    entry.redraw();
    canvasTextures.push(entry);
    return entry;
  }
  const REP = { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, colorSpace: THREE.NoColorSpace };
  // mapas procedurais: alumínio escovado, pintura eletrostática e borracha da esteira
  const brushed = canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = '#8c8c8c'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) { const g = 118 + Math.random() * 50; x.fillStyle = `rgba(${g},${g},${g},0.3)`; x.fillRect(Math.random() * w, Math.random() * h, 12 + Math.random() * 110, 1); }
  }, REP);
  const grain = canvasTex(256, 256, (x, w, h) => {
    const img = x.createImageData(w, h);
    for (let i = 0; i < img.data.length; i += 4) { const v = 112 + Math.random() * 32; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
    x.putImageData(img, 0, 0);
  }, REP);
  grain.tex.repeat.set(5, 5);
  const floorFade = canvasTex(512, 512, (x, w, h) => {
    const g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, '#9a9a9a'); g.addColorStop(0.7, '#262626'); g.addColorStop(1, '#000000');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  }, { colorSpace: THREE.NoColorSpace });
  const beltDraw = (x, w, h) => { x.fillStyle = '#19191b'; x.fillRect(0, 0, w, h); x.fillStyle = '#242427'; for (let i = 0; i < w; i += 8) x.fillRect(i, 0, 2, h); };
  const beltB = canvasTex(128, 16, beltDraw, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
  const beltF = canvasTex(128, 16, beltDraw, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });

  const std = (color, roughness = 0.5, metalness = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  const phys = (color, extra = {}) => new THREE.MeshPhysicalMaterial({ color, ...extra });
  const M = {
    floor: std(0x141517, 0.62, 0.0, { transparent: true, alphaMap: floorFade.tex, depthWrite: false }),
    alu: std(0xbfc4ca, 0.66, 0.9, { roughnessMap: brushed.tex }),
    aluDark: std(0x858b92, 0.7, 0.88, { roughnessMap: brushed.tex }),
    steel: std(0xb7bdc4, 0.32, 1.0),
    chrome: std(0xe4e7ea, 0.14, 1.0),
    anod: std(0x1d1e21, 0.48, 0.65),
    powder: std(0x1c1d20, 0.64, 0.25, { bumpMap: grain.tex, bumpScale: 0.6 }),
    powderLight: std(0xd9dbde, 0.56, 0.08, { bumpMap: grain.tex, bumpScale: 0.4 }),
    plasticBlack: std(0x151619, 0.46, 0.0),
    plasticGray: std(0x8d939a, 0.5, 0.0),
    duct: std(0x9ea3a8, 0.6, 0.0),
    rubber: std(0x0f1011, 0.9, 0.0),
    beltB: std(0xffffff, 0.86, 0.0, { map: beltB.tex, bumpMap: beltB.tex, bumpScale: 0.6 }),
    beltF: std(0xffffff, 0.86, 0.0, { map: beltF.tex, bumpMap: beltF.tex, bumpScale: 0.6 }),
    belt: std(0x18181a, 0.86, 0.0),
    robot: phys(0xf2f3f4, { roughness: 0.36, clearcoat: 0.5, clearcoatRoughness: 0.28 }),
    cap: phys(0x8ec7ea, { roughness: 0.4, clearcoat: 0.4, clearcoatRoughness: 0.3 }),
    seam: std(0x24272b, 0.5),
    flange: std(0xa3a8ae, 0.28, 0.85),
    gripper: std(0xd9dcdf, 0.36, 0.55, { roughnessMap: brushed.tex }),
    finger: std(0x2f3237, 0.45, 0.35),
    led: new THREE.MeshStandardMaterial({ color: 0x163d22, emissive: 0x39ff78, emissiveIntensity: 1.6, roughness: 0.35 }),
    bowl: phys(0xd5dde3, { roughness: 0.18, metalness: 0, transparent: true, opacity: 0.55, depthWrite: false }),
    glass: phys(0xe6f3f8, { roughness: 0.03, metalness: 0, transparent: true, opacity: 0.18, clearcoat: 1, depthWrite: false }),
    screenGlass: phys(0xffffff, { roughness: 0.04, metalness: 0, transparent: true, opacity: 0.09, clearcoat: 1, depthWrite: false }),
    lens: phys(0x0b1622, { roughness: 0.05, metalness: 0.3, clearcoat: 1 }),
    lid: phys(0xdcdee1, { roughness: 0.42, clearcoat: 0.25 }),
    pad: std(0x4a4f56, 0.55, 0.3),
    box: std(0xdcdee1, 0.54, 0.08, { bumpMap: grain.tex, bumpScale: 0.35 }),
    bezel: std(0x7e848c, 0.5, 0.15),
    red: phys(0xd2232d, { roughness: 0.3, clearcoat: 0.6 }),
    yellow: std(0xf2c12e, 0.45),
    green: phys(0x2fae55, { roughness: 0.3, clearcoat: 0.5 }),
    blue: phys(0x2f6fd6, { roughness: 0.3, clearcoat: 0.5 }),
    white: std(0xf0f0f0, 0.45),
    tubeBlue: std(0x2a6bd0, 0.38, 0.0),
    blueRing: std(0x1f5bc4, 0.4, 0.0),
    tpFrame: phys(0xc9d9e3, { roughness: 0.48, clearcoat: 0.2 }),
    tpBumper: std(0x6f7c86, 0.7, 0.0),
    lampG: std(0x6fe39a, 0.3, 0, { emissive: 0x2fd468, emissiveIntensity: 0.6 }),
    lampR: std(0xf0b2b6, 0.3, 0, { emissive: 0xe0525a, emissiveIntensity: 0.25 }),
    ring: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdff6ff, emissiveIntensity: 0.25, roughness: 0.3 }),
  };

  const geoCache = new Map();
  const G = (key, make) => { if (!geoCache.has(key)) geoCache.set(key, make()); return geoCache.get(key); };
  function mesh(geo, mat, parent, x = 0, y = 0, z = 0, shadow = true) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = true;
    if (parent) parent.add(m);
    return m;
  }
  function box(w, h, d, mat, parent, x = 0, y = 0, z = 0) {
    return mesh(G(`b${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d)), mat, parent, x, y, z, w * h * d > 2e-6);
  }
  function rbox(w, h, d, r, mat, parent, x = 0, y = 0, z = 0) {
    return mesh(G(`rb${w}|${h}|${d}|${r}`, () => new RoundedBoxGeometry(w, h, d, 3, r)), mat, parent, x, y, z);
  }
  function orient(m, axis) {
    if (axis === 'x') m.rotation.z = -Math.PI / 2;
    else if (axis === 'z') m.rotation.x = Math.PI / 2;
    return m;
  }
  function cyl(r, len, mat, parent, axis = 'y', x = 0, y = 0, z = 0, segs = 28) {
    return orient(mesh(G(`c${r}|${len}|${segs}`, () => new THREE.CylinderGeometry(r, r, len, segs)), mat, parent, x, y, z, r > 0.007), axis);
  }
  function rcylGeo(r, len, b) {
    const h = len / 2, n = 5, pts = [new THREE.Vector2(0, -h)];
    for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + (i / n) * (Math.PI / 2); pts.push(new THREE.Vector2(r - b + Math.cos(a) * b, -h + b + Math.sin(a) * b)); }
    for (let i = 0; i <= n; i++) { const a = (i / n) * (Math.PI / 2); pts.push(new THREE.Vector2(r - b + Math.cos(a) * b, h - b + Math.sin(a) * b)); }
    pts.push(new THREE.Vector2(0, h));
    return new THREE.LatheGeometry(pts, 40);
  }
  function rcyl(r, len, mat, parent, axis = 'y', x = 0, y = 0, z = 0, b = Math.min(0.006, r * 0.3, len * 0.3)) {
    return orient(mesh(G(`rc${r}|${len}|${b}`, () => rcylGeo(r, len, b)), mat, parent, x, y, z), axis);
  }
  // perfil de alumínio estrutural com ranhura em T em cada face
  function slotShape(w, h) {
    const m = Math.min(w, h), sw = Math.max(0.0035, m * 0.2) / 2, d = Math.max(0.003, m * 0.15);
    const hw = w / 2, hh = h / 2, s = new THREE.Shape();
    s.moveTo(-hw, -hh);
    if (w >= 0.018) { s.lineTo(-sw, -hh); s.lineTo(-sw, -hh + d); s.lineTo(sw, -hh + d); s.lineTo(sw, -hh); }
    s.lineTo(hw, -hh);
    if (h >= 0.018) { s.lineTo(hw, -sw); s.lineTo(hw - d, -sw); s.lineTo(hw - d, sw); s.lineTo(hw, sw); }
    s.lineTo(hw, hh);
    if (w >= 0.018) { s.lineTo(sw, hh); s.lineTo(sw, hh - d); s.lineTo(-sw, hh - d); s.lineTo(-sw, hh); }
    s.lineTo(-hw, hh);
    if (h >= 0.018) { s.lineTo(-hw, sw); s.lineTo(-hw + d, sw); s.lineTo(-hw + d, -sw); s.lineTo(-hw, -sw); }
    s.lineTo(-hw, -hh);
    return s;
  }
  function prof(w, h, len, mat, parent, axis = 'z', x = 0, y = 0, z = 0) {
    const geo = G(`p${w}|${h}|${len}`, () => { const g = new THREE.ExtrudeGeometry(slotShape(w, h), { depth: len, bevelEnabled: false }); g.translate(0, 0, -len / 2); return g; });
    const m = mesh(geo, mat, parent, x, y, z);
    if (axis === 'x') m.rotation.y = Math.PI / 2;
    else if (axis === 'y') m.rotation.x = -Math.PI / 2;
    return m;
  }
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  function tube(points, r, mat, parent, segs = 40) {
    return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => V(...p))), segs, r, 8), mat, parent);
  }
  // junta as peças estáticas por material: menos chamadas de desenho, mais FPS
  function bakeStatic(root, keep) {
    root.updateMatrixWorld(true);
    const inv = root.matrixWorld.clone().invert(), buckets = new Map(), victims = [];
    root.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || o.material.transparent || o.userData.dynamic) return;
      for (let p = o; p && p !== root; p = p.parent) if (keep.has(p)) return;
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      g.clearGroups();
      g.applyMatrix4(inv.clone().multiply(o.matrixWorld));
      const k = `${o.material.uuid}|${o.castShadow}`;
      if (!buckets.has(k)) buckets.set(k, { mat: o.material, cast: o.castShadow, geos: [] });
      buckets.get(k).geos.push(g);
      victims.push(o);
    });
    for (const o of victims) o.removeFromParent();
    for (const { mat, cast, geos } of buckets.values()) {
      const merged = mergeGeometries(geos, false);
      geos.forEach((g) => g.dispose());
      if (merged) mesh(merged, mat, root, 0, 0, 0, cast);
    }
  }

  /* =====================================================================
     5. Bancada 3: estrutura, gabinete, painel de comando e esteira
     ===================================================================== */
  const rig = new THREE.Group();
  scene.add(rig);
  const floor = mesh(new THREE.CircleGeometry(3.2, 72), M.floor, scene, 0, 0, 0.2, false);
  floor.rotation.x = -Math.PI / 2;

  function wrapLines(ctx, text, maxW) {
    const words = String(text).split(' '), lines = [];
    let line = '';
    for (const word of words) {
      const t = line ? line + ' ' + word : word;
      if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = word; } else line = t;
    }
    if (line) lines.push(line);
    return lines;
  }
  function hmiDraw(getData) {
    return (x, w, h) => {
      const d = getData();
      x.fillStyle = '#0a0c0e'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#5ad37f'; x.fillRect(14, 14, w - 28, 44);
      x.fillStyle = '#0b1a10'; x.font = '600 24px "IBM Plex Mono", monospace'; x.textAlign = 'left';
      x.fillText(d.title, 26, 44);
      x.fillStyle = d.color; x.beginPath(); x.arc(32, 92, 10, 0, Math.PI * 2); x.fill();
      x.font = '600 26px "IBM Plex Mono", monospace'; x.fillText(d.status, 52, 101);
      x.fillStyle = '#e9edf0'; x.font = '500 19px "IBM Plex Mono", monospace';
      wrapLines(x, d.msg, w - 44).slice(0, 4).forEach((ln, i) => x.fillText(ln, 22, 142 + i * 25));
      x.fillStyle = '#8f979f'; x.font = '400 17px "IBM Plex Mono", monospace';
      x.fillText(d.sub, 22, h - 46);
      x.fillStyle = '#2a2f34'; x.fillRect(22, h - 32, w - 44, 10);
      x.fillStyle = '#5ad37f'; x.fillRect(22, h - 32, (w - 44) * Math.max(0, Math.min(1, d.progress)), 10);
    };
  }
  const decal = canvasTex(512, 128, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    x.fillStyle = '#4fd27e'; x.font = '700 92px "Barlow Condensed", "Arial Narrow", sans-serif'; x.textAlign = 'center';
    x.fillText('SMART 4.0', w / 2, 98);
  });
  const boxBrand = canvasTex(256, 64, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    x.fillStyle = '#7b8189'; x.font = 'italic 500 38px "IBM Plex Sans", sans-serif'; x.textAlign = 'right';
    x.fillText('SMART 4.0', w - 8, 46);
  });
  const legends = canvasTex(512, 370, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    x.fillStyle = '#41464d'; x.font = '600 17px "IBM Plex Sans", sans-serif'; x.textAlign = 'center';
    [['SETUP', 91], ['START', 256], ['STOP', 421]].forEach(([t, cx]) => x.fillText(t, cx, 74));
    [['RESET', 91], ['AUTOMÁTICO', 256], ['FALHA', 421]].forEach(([t, cx]) => x.fillText(t, cx, 330));
  });
  const estopPlate = canvasTex(256, 256, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    x.fillStyle = '#f2c12e'; x.beginPath(); x.arc(128, 128, 126, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#1b1b1b'; x.font = '700 21px "IBM Plex Sans", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const txt = 'EMERGÊNCIA', span = 1.55;
    [...txt].forEach((ch, i) => {
      const a = Math.PI / 2 + span / 2 - ((i + 0.5) * span) / txt.length;
      x.save(); x.translate(128 + Math.cos(a) * 106, 128 + Math.sin(a) * 106); x.rotate(a - Math.PI / 2); x.fillText(ch, 0, 0); x.restore();
    });
  });
  const gaugeFace = canvasTex(128, 128, (x, w, h) => {
    x.fillStyle = '#f2f2ef'; x.beginPath(); x.arc(64, 64, 63, 0, Math.PI * 2); x.fill();
    const a0 = Math.PI * 0.75, span = Math.PI * 1.5;
    x.strokeStyle = '#2fa84f'; x.lineWidth = 7; x.beginPath(); x.arc(64, 64, 49, a0 + span * 0.5, a0 + span * 0.72); x.stroke();
    x.strokeStyle = '#1f1f1f'; x.lineWidth = 3;
    for (let i = 0; i <= 10; i++) { const a = a0 + (i * span) / 10; x.beginPath(); x.moveTo(64 + Math.cos(a) * 42, 64 + Math.sin(a) * 42); x.lineTo(64 + Math.cos(a) * 56, 64 + Math.sin(a) * 56); x.stroke(); }
    const an = a0 + span * 0.6;
    x.strokeStyle = '#c62828'; x.lineWidth = 4; x.beginPath(); x.moveTo(64, 64); x.lineTo(64 + Math.cos(an) * 47, 64 + Math.sin(an) * 47); x.stroke();
    x.fillStyle = '#1f1f1f'; x.beginPath(); x.arc(64, 64, 6, 0, Math.PI * 2); x.fill();
  });
  const gaugeMat = new THREE.MeshStandardMaterial({ map: gaugeFace.tex, roughness: 0.25 });
  const decalMat = new THREE.MeshBasicMaterial({ map: decal.tex, transparent: true, toneMapped: false });
  const brandMat = new THREE.MeshBasicMaterial({ map: boxBrand.tex, transparent: true });
  const legendMat = new THREE.MeshStandardMaterial({ map: legends.tex, transparent: true, roughness: 0.6 });
  const estopMat = new THREE.MeshStandardMaterial({ map: estopPlate.tex, transparent: true, roughness: 0.5 });

  function button(parent, x, y, face, mat, kind) {
    cyl(0.021, 0.006, M.chrome, parent, 'z', x, y, face + 0.003, 32);
    rcyl(0.016, 0.014, mat, parent, 'z', x, y, face + 0.009, 0.004);
    if (kind === 'knob') box(0.004, 0.024, 0.004, M.white, parent, x, y, face + 0.017);
  }
  function buildControlBox(hmiTex) {
    const cb = new THREE.Group();
    rbox(0.76, 0.27, 0.085, 0.01, M.box, cb);
    const f = 0.0425;
    rbox(0.30, 0.205, 0.014, 0.006, M.bezel, cb, -0.205, 0, f + 0.004);
    const scr = new THREE.Mesh(G('hmiScr', () => new THREE.PlaneGeometry(0.232, 0.145)), new THREE.MeshBasicMaterial({ map: hmiTex, toneMapped: false }));
    scr.position.set(-0.205, 0.02, f + 0.0115);
    cb.add(scr);
    const glassH = mesh(G('hmiGlass', () => new THREE.PlaneGeometry(0.24, 0.152)), M.screenGlass, cb, -0.205, 0.02, f + 0.0125, false);
    glassH.renderOrder = 2;
    for (let i = 0; i < 8; i++) box(0.018, 0.012, 0.004, M.white, cb, -0.3065 + i * 0.029, -0.074, f + 0.012);
    button(cb, 0.03, 0.04, f, M.plasticBlack, 'knob');
    button(cb, 0.088, 0.04, f, M.green);
    button(cb, 0.146, 0.04, f, M.red);
    button(cb, 0.03, -0.05, f, M.blue);
    button(cb, 0.088, -0.05, f, M.lampG);
    button(cb, 0.146, -0.05, f, M.lampR);
    const leg = new THREE.Mesh(G('legends', () => new THREE.PlaneGeometry(0.18, 0.13)), legendMat);
    leg.position.set(0.088, -0.035, f + 0.0008);
    cb.add(leg);
    cyl(0.044, 0.004, M.yellow, cb, 'z', 0.28, -0.005, f + 0.002, 40);
    const plate = new THREE.Mesh(G('estopPlate', () => new THREE.CircleGeometry(0.044, 48)), estopMat);
    plate.position.set(0.28, -0.005, f + 0.0042);
    cb.add(plate);
    cyl(0.022, 0.012, M.plasticBlack, cb, 'z', 0.28, -0.005, f + 0.009, 32);
    rcyl(0.031, 0.022, M.red, cb, 'z', 0.28, -0.005, f + 0.026, 0.011);
    const brand = new THREE.Mesh(G('brand', () => new THREE.PlaneGeometry(0.16, 0.04)), brandMat);
    brand.position.set(0.25, 0.095, f + 0.001);
    cb.add(brand);
    cyl(0.011, 0.022, M.plasticBlack, cb, 'y', 0.3, -0.144, 0, 16);   // prensa-cabo
    for (const sx of [-0.34, 0.34]) for (const sy of [-0.115, 0.115]) cyl(0.004, 0.003, M.steel, cb, 'z', sx, sy, f + 0.0015, 12);
    return cb;
  }
  function buildBench(hmiTex) {
    const g = new THREE.Group();
    rig.add(g);
    const P = 0.04;
    // pés niveladores
    for (const sx of [-0.58, 0.58]) for (const sz of [-0.37, 0.75]) {
      cyl(0.026, 0.01, M.rubber, g, 'y', sx, 0.005, sz, 28);
      cyl(0.0065, 0.05, M.steel, g, 'y', sx, 0.035, sz, 12);
      cyl(0.015, 0.012, M.steel, g, 'y', sx, 0.028, sz, 6);
    }
    // estrutura em perfil 40×40 com ranhura
    for (const sx of [-0.58, 0.58]) for (const sz of [-0.37, 0.75]) prof(P, P, 0.8, M.alu, g, 'y', sx, 0.46, sz);
    for (const y of [0.08, 0.84]) {
      for (const sz of [-0.37, 0.75]) prof(P, P, 1.12, M.alu, g, 'x', 0, y, sz);
      for (const sx of [-0.58, 0.58]) prof(P, P, 1.08, M.alu, g, 'z', sx, y, 0.19);
    }
    prof(P, P, 1.12, M.alu, g, 'x', 0, 0.55, 0.75);
    // fechamentos em chapa com pintura eletrostática
    rbox(1.12, 0.72, 0.01, 0.002, M.powder, g, 0, 0.46, -0.37);
    for (const sx of [-1, 1]) {
      rbox(0.01, 0.72, 1.08, 0.002, M.powder, g, sx * 0.58, 0.46, 0.19);
      for (let c = 0; c < 2; c++) for (let r = 0; r < 7; r++) box(0.004, 0.008, 0.11, M.plasticBlack, g, sx * 0.5865, 0.24 + r * 0.032, 0.02 + c * 0.32);
    }
    rbox(1.12, 0.27, 0.01, 0.002, M.powder, g, 0, 0.69, 0.75);
    // portas frontais, dobradiças e fechaduras
    for (const s of [-1, 1]) {
      rbox(0.553, 0.425, 0.016, 0.004, M.powder, g, s * 0.2785, 0.3225, 0.762);
      for (const hy of [0.17, 0.47]) cyl(0.0055, 0.045, M.steel, g, 'y', s * 0.553, hy, 0.772, 16);
      cyl(0.012, 0.012, M.chrome, g, 'z', s * 0.032, 0.475, 0.776, 28);
      box(0.003, 0.014, 0.004, M.plasticBlack, g, s * 0.032, 0.475, 0.783);
    }
    box(1.1, 0.05, 0.012, M.plasticBlack, g, 0, 0.035, 0.72);
    const dec = new THREE.Mesh(G('decal', () => new THREE.PlaneGeometry(0.34, 0.085)), decalMat);
    dec.position.set(-0.28, 0.24, 0.7712);
    g.add(dec);
    // tampo em perfil com ranhuras (placa T)
    box(1.24, 0.02, 0.73, M.aluDark, g, 0, 0.876, -0.035);
    const N = 25, pitch = 1.24 / N;
    for (let i = 0; i < N; i++) rbox(pitch - 0.008, 0.014, 0.73, 0.0025, M.alu, g, -0.62 + pitch * (i + 0.5), 0.893, -0.035);
    // faixa frontal (perfil largo) e dispositivos sobre ela
    prof(0.12, 0.04, 1.24, M.alu, g, 'x', 0, 0.88, 0.74);
    // unidade de conservação de ar: filtro-regulador com manômetro
    const fx = -0.4, fz = 0.735;
    box(0.06, 0.006, 0.05, M.aluDark, g, fx, 0.903, fz);
    cyl(0.018, 0.006, M.plasticBlack, g, 'y', fx, 0.909, fz, 24);
    cyl(0.016, 0.04, M.bowl, g, 'y', fx, 0.932, fz, 24);
    rbox(0.046, 0.042, 0.046, 0.004, M.aluDark, g, fx, 0.973, fz);
    cyl(0.0135, 0.02, M.plasticBlack, g, 'y', fx, 1.004, fz, 24);
    cyl(0.0155, 0.012, M.chrome, g, 'z', fx, 0.973, fz + 0.028, 32);
    const gauge = new THREE.Mesh(G('gauge', () => new THREE.CircleGeometry(0.0135, 32)), gaugeMat);
    gauge.position.set(fx, 0.973, fz + 0.0342);
    g.add(gauge);
    for (const sx of [-1, 1]) cyl(0.006, 0.014, M.steel, g, 'x', fx + sx * 0.03, 0.973, fz, 16);
    tube([[fx + 0.037, 0.973, fz], [fx + 0.06, 0.966, fz - 0.008], [fx + 0.082, 0.93, fz - 0.035], [fx + 0.095, 0.9, fz - 0.075]], 0.0028, M.tubeBlue, g);
    tube([[fx - 0.037, 0.973, fz], [fx - 0.058, 0.965, fz - 0.01], [fx - 0.07, 0.93, fz - 0.05], [fx - 0.075, 0.9, fz - 0.075]], 0.0028, M.tubeBlue, g);
    // hub IO-Link
    rbox(0.11, 0.035, 0.05, 0.003, M.plasticBlack, g, -0.17, 0.9175, 0.735);
    for (let i = 0; i < 3; i++) {
      cyl(0.008, 0.012, M.steel, g, 'z', -0.205 + i * 0.035, 0.9175, 0.764, 16);
      box(0.005, 0.003, 0.003, M.lampG, g, -0.193 + i * 0.035, 0.9355, 0.75);
    }
    tube([[-0.205, 0.9175, 0.77], [-0.215, 0.905, 0.79], [-0.235, 0.86, 0.79], [-0.24, 0.84, 0.775]], 0.003, M.rubber, g);
    // painel de comando
    const cb = buildControlBox(hmiTex);
    cb.position.set(-0.17, 0.705, 0.83);
    cb.rotation.x = -0.2;
    g.add(cb);
    return { g, cb };
  }
  // esteira em laço, do tamanho da bancada
  const CONV = { x0: -0.45, x1: 0.45, zb: 0.42, zf: 0.60, w: 0.076, y: 0.912 };
  function buildConveyor() {
    const L = CONV.x1 - CONV.x0, cx = (CONV.x0 + CONV.x1) / 2, zc = (CONV.zb + CONV.zf) / 2, R = (CONV.zf - CONV.zb) / 2;
    prof(0.03, 0.05, L, M.alu, rig, 'x', cx, 0.88, 0.355);
    prof(0.03, 0.05, L, M.alu, rig, 'x', cx, 0.88, 0.665);
    prof(0.05, 0.04, L, M.aluDark, rig, 'x', cx, 0.885, zc);
    box(L, 0.004, 0.3, M.anod, rig, cx, 0.857, zc);
    for (const [x, rot] of [[CONV.x1, 0], [CONV.x0, Math.PI]]) {
      const end = mesh(G('convEnd', () => new THREE.CylinderGeometry(0.17, 0.17, 0.05, 48, 1, false, 0, Math.PI)), M.aluDark, rig, x, 0.88, zc);
      end.rotation.y = rot;
      const cap = mesh(G('convCap', () => new THREE.CylinderGeometry(0.06, 0.06, 0.054, 32, 1, false, 0, Math.PI)), M.anod, rig, x, 0.882, zc);
      cap.rotation.y = rot;
    }
    beltB.tex.repeat.set(L / 0.04, 1);
    beltF.tex.repeat.set(L / 0.04, 1);
    box(L, 0.006, CONV.w, M.beltB, rig, cx, CONV.y - 0.003, CONV.zb);
    box(L, 0.006, CONV.w, M.beltF, rig, cx, CONV.y - 0.003, CONV.zf);
    for (const [x, start] of [[CONV.x1, -Math.PI / 2], [CONV.x0, Math.PI / 2]]) {
      const ring = mesh(G('ring' + start, () => new THREE.RingGeometry(R - CONV.w / 2, R + CONV.w / 2, 48, 1, start, Math.PI)), M.belt, rig, x, CONV.y - 0.0005, zc, false);
      ring.rotation.x = -Math.PI / 2;
    }
    const rail = (xa, xb, z) => box(xb - xa, 0.03, 0.014, M.alu, rig, (xa + xb) / 2, 0.925, z);
    for (const [x, a0] of [[CONV.x1, -Math.PI / 2], [CONV.x0, Math.PI / 2]]) {
      const geo = G('arcRail' + a0, () => {
        const sh = new THREE.Shape();
        sh.absarc(0, 0, 0.145, a0, a0 + Math.PI, false);
        sh.absarc(0, 0, 0.131, a0 + Math.PI, a0, true);
        const g = new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false, curveSegments: 40 });
        g.rotateX(-Math.PI / 2);
        return g;
      });
      mesh(geo, M.alu, rig, x, 0.91, zc);
    }
    rail(CONV.x0, 0.235, 0.372);
    rail(0.365, CONV.x1, 0.372);
    rail(CONV.x0, CONV.x1, 0.648);
    for (const bx of [-0.36, -0.05, 0.42]) for (const bz of [0.372, 0.648]) box(0.02, 0.022, 0.024, M.aluDark, rig, bx, 0.905, bz);
    // motorredutor da esteira (lado esquerdo)
    const mx = CONV.x0 - 0.205, mz = zc;
    cyl(0.034, 0.12, M.plasticGray, rig, 'z', mx, 0.815, mz + 0.03, 32);
    for (let i = 0; i < 6; i++) cyl(0.037, 0.004, M.plasticGray, rig, 'z', mx, 0.815, mz - 0.01 + i * 0.016, 32);
    rbox(0.08, 0.08, 0.06, 0.006, M.plasticGray, rig, mx, 0.815, mz - 0.055);
    rbox(0.045, 0.03, 0.045, 0.004, M.plasticGray, rig, mx, 0.862, mz + 0.035);
    box(0.06, 0.03, 0.12, M.aluDark, rig, mx + 0.03, 0.855, mz - 0.03);
  }

  /* =====================================================================
     6. Equipamento da montagem (UR3e, garra, câmera, magazine, translado)
     ===================================================================== */
  const SB = { w: 0.07, h: 0.048, plate: 0.006, lw: 0.054, lh: 0.042, lt: 0.005, lid: 0.008 };
  const COLORS = { azul: 0x2f6fd6, vermelho: 0xd8343a, amarelo: 0xf2c230, verde: 0x2fa84f, preto: 0x303236, branco: 0xeeeeee };
  const CSS_COLORS = { azul: '#2f6fd6', vermelho: '#d8343a', amarelo: '#f2c230', verde: '#2fa84f', preto: '#303236', branco: '#eeeeee' };
  const colorMats = {};
  const colorMat = (name) => (colorMats[name] ??= phys(COLORS[name], { roughness: name === 'preto' ? 0.48 : 0.4, clearcoat: 0.3, clearcoatRoughness: 0.35 }));
  function makeFloor(color) {
    const g = new THREE.Group(), m = colorMat(color);
    rbox(SB.w, SB.plate, SB.w, 0.0015, m, g, 0, SB.plate / 2, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.006, 0.02, 0.006, m, g, sx * 0.032, SB.plate + 0.01, sz * 0.032);
    box(SB.lw, SB.lh, SB.lt, m, g, 0, SB.plate + SB.lh / 2, 0.031);
    g.userData = { color, lams: {} };
    return g;
  }
  function makeLamina(color) { const m = box(SB.lw, SB.lh, SB.lt, colorMat(color)); m.userData.color = color; return m; }
  function makeLid() { const g = new THREE.Group(); rbox(SB.w, SB.lid, SB.w, 0.002, M.lid, g, 0, SB.lid / 2, 0); g.userData.dynamic = true; g.traverse((o) => { o.userData.dynamic = true; }); return g; }
  const SLOT = {
    esquerda: { p: [-0.031, SB.plate + SB.lh / 2, 0], ry: Math.PI / 2, jaw: 'z' },
    frontal: { p: [0, SB.plate + SB.lh / 2, -0.031], ry: 0, jaw: 'x' }, // L2 · lado de trás
    direita: { p: [0.031, SB.plate + SB.lh / 2, 0], ry: Math.PI / 2, jaw: 'z' },
  };

  class Robot {
    constructor(root) {
      this.root = root;
      this.links = [];
      let parent = root;
      for (let i = 0; i < 6; i++) { const L = new THREE.Group(); L.matrixAutoUpdate = false; parent.add(L); this.links.push(L); parent = L; }
      this.anchor = new THREE.Group();
      this.anchor.position.set(0, 0, TOOL);
      this.links[5].add(this.anchor);
      this.moving = 0;
      this.speed = 1;
      this.psi = Math.PI / 2;
      this.setJoints([-150 * DEG, -100 * DEG, 100 * DEG, -90 * DEG, -90 * DEG, -60 * DEG]);
    }
    setJoints(q) {
      this.q = q.slice();
      for (let i = 0; i < 6; i++) {
        this.links[i].matrix.set(...dh(q[i], UR.d[i], UR.a[i], UR.al[i]));
        this.links[i].matrixWorldNeedsUpdate = true;
      }
    }
    tcp() { const T = fk(this.q).tcp; return { p: fromR([T[3], T[7], T[11]]), psi: Math.atan2(T[4], T[0]), T }; }
    solve(p, jaw, psiFix) {
      const pr = toR(p);
      let psi = psiFix;
      if (psi === undefined) {
        let best = Infinity;
        for (const c of (jaw === 'x' ? [0, Math.PI] : [Math.PI / 2, -Math.PI / 2])) {
          const cost = Math.abs(seedFor(pr, c, this.q)[5] - this.q[5]);
          if (cost < best) { best = cost; psi = c; }
        }
      }
      return { ...ik(downPose(pr, psi), seedFor(pr, psi, this.q)), psi };
    }
    async moveJ(p, jaw, o = {}) {
      const s = this.solve(p, jaw, o.psi), q0 = this.q.slice(), q1 = s.q;
      this.psi = s.psi;
      const d = Math.max(...q1.map((v, i) => Math.abs(v - q0[i])));
      const T = Math.max(o.minT ?? 0.45, d / (1.7 * this.speed));
      let t = 0;
      this.moving++;
      try {
        await act((dt) => { t += dt; const k = easeS(Math.min(1, t / T)); this.setJoints(q0.map((v, i) => v + (q1[i] - v) * k)); return t >= T; });
      } finally { this.moving--; }
    }
    async moveL(p, o = {}) {
      const start = this.tcp(), p0 = start.p;
      const psi1 = o.psi ?? this.psi, psi0 = wrapNear(start.psi, psi1);
      const dist = Math.hypot(p[0] - p0[0], p[1] - p0[1], p[2] - p0[2]);
      const T = Math.max(0.25, dist / ((o.v ?? 0.24) * this.speed));
      let t = 0;
      this.moving++;
      try {
        await act((dt) => {
          t += dt;
          const k = easeS(Math.min(1, t / T));
          const pp = [p0[0] + (p[0] - p0[0]) * k, p0[1] + (p[1] - p0[1]) * k, p0[2] + (p[2] - p0[2]) * k];
          this.setJoints(ik(downPose(toR(pp), psi0 + (psi1 - psi0) * k), this.q, 20).q);
          return t >= T;
        });
      } finally { this.moving--; }
      this.psi = psi1;
    }
  }
  class Gripper {
    constructor(fl, fr) { this.fl = fl; this.fr = fr; this.set(0.085); }
    set(w) { this.w = w; this.fl.position.x = -(w / 2 + 0.006); this.fr.position.x = w / 2 + 0.006; }
    to(w, T = 0.3) { const w0 = this.w; let t = 0; return act((dt) => { t += dt; this.set(w0 + (w - w0) * easeS(Math.min(1, t / T))); return t >= T; }); }
  }

  function buildRobotVisuals(robot) {
    const [L1, L2, L3, L4, L5, L6] = robot.links, R = robot.root;
    const B = 0.0455, E = 0.04, W = 0.0325;
    const capRing = (parent, r, x, y, z) => cyl(r + 0.0008, 0.003, M.seam, parent, 'z', x, y, z, 40);
    rcyl(0.064, 0.014, M.seam, R, 'z', 0, 0, 0.007, 0.003);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.3; cyl(0.0038, 0.003, M.steel, R, 'z', Math.cos(a) * 0.055, Math.sin(a) * 0.055, 0.0155, 12); }
    rcyl(B, 0.1, M.robot, R, 'z', 0, 0, 0.064);
    capRing(R, B, 0, 0, 0.05);
    rcyl(B, 0.115, M.robot, L1, 'z', 0, 0, 0.0025);
    rcyl(B * 0.86, 0.008, M.cap, L1, 'z', 0, 0, -0.0565, 0.003);
    capRing(L1, B, 0, 0, -0.049);
    rcyl(B, 0.07, M.robot, L2, 'z', 0.24355, 0, 0.095);
    capRing(L2, B, 0.24355, 0, 0.062);
    cyl(0.031, 0.24355, M.robot, L2, 'x', 0.121775, 0, 0.095, 40);
    rcyl(E, 0.105, M.robot, L2, 'z', 0, 0, 0.0775);
    rcyl(E * 0.86, 0.008, M.cap, L2, 'z', 0, 0, 0.1315, 0.003);
    capRing(L2, E, 0, 0, 0.124);
    rcyl(E * 0.95, 0.06, M.robot, L3, 'z', 0.2132, 0, -0.005);
    capRing(L3, E * 0.95, 0.2132, 0, 0.022);
    cyl(0.026, 0.2132, M.robot, L3, 'x', 0.1066, 0, -0.005, 40);
    rcyl(W, 0.135, M.robot, L3, 'z', 0, 0, 0.0275);
    rcyl(W * 0.86, 0.008, M.cap, L3, 'z', 0, 0, -0.0415, 0.003);
    capRing(L3, W, 0, 0, -0.033);
    rcyl(W, 0.09, M.robot, L4, 'z', 0, 0, 0.005);
    rcyl(W * 0.86, 0.008, M.cap, L4, 'z', 0, 0, -0.0415, 0.003);
    capRing(L4, W, 0, 0, -0.034);
    rcyl(W, 0.114, M.robot, L5, 'z', 0, 0, 0.019);
    rcyl(W * 0.86, 0.008, M.cap, L5, 'z', 0, 0, -0.0395, 0.003);
    capRing(L5, W, 0, 0, 0.068);
    cyl(0.0315, 0.016, M.flange, L6, 'z', 0, 0, -0.008, 40);
  }
  function buildGripper(L6) {
    const g = new THREE.Group();
    L6.add(g);
    rcyl(0.033, 0.012, M.anod, g, 'z', 0, 0, 0.006, 0.003);
    cyl(0.0335, 0.006, M.led, g, 'z', 0, 0, 0.015, 40);
    rbox(0.072, 0.056, 0.068, 0.008, M.gripper, g, 0, 0, 0.052);
    cyl(0.006, 0.014, M.flange, g, 'y', 0, 0.034, 0.04, 16);
    box(0.092, 0.034, 0.012, M.aluDark, g, 0, 0, 0.092);
    const fl = box(0.012, 0.022, 0.045, M.finger, g, 0, 0, 0.1205);
    const fr = box(0.012, 0.022, 0.045, M.finger, g, 0, 0, 0.1205);
    return new Gripper(fl, fr);
  }

  // ---------- tampo da bancada (y = 0 na superfície) ----------
  const top = new THREE.Group();
  top.position.set(0, 0.9, 0);
  rig.add(top);

  const NEST = { y: 0.10, z: -0.17, x: [0.12, 0.0, -0.12] };   // inferior (direita), meio, superior (esquerda)
  const NEST_Y = NEST.y + 0.003;
  const MAG = { x: -0.275, z: NEST.z, y: NEST_Y, n: 8 };
  const ABA = { x: -0.325, zs: [-0.04, 0.06, 0.16], tilt: 25 * DEG, footY: 0.028 };
  const CAM = { x: 0.37, y: 0.27, z: -0.10, present: [0.205, 0.27, -0.10] };
  const SH = { x: 0.30, zPick: 0.10, zXfer: 0.30, ext: 0.121 };
  const GRIP_FLOOR = 0.026;
  const Y_SAFE = 0.25;
  const Y_LAM = 0.31; // altura de transporte da lâmina (passa acima do magazine)
  const READY = [0.05, 0.27, -0.07];       // Home_Retirada
  // pontos nomeados do programa Smart40.urp (posições adaptadas a esta bancada 3D)
  const PICK_X = 0.12;                        // Esteira_pega: base parada na esteira
  const HOME_FOTO = [0.12, 0.3, -0.02];       // Home_fotolamina
  const LIMITE = [-0.15, 0.3, 0.0];           // Limite_montagem
  const DESCARTE = [0.0, 0.25, 0.33];         // Descarte: frente da bancada, aguarda o operador

  function abaPose(z) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, ABA.tilt, 'ZYX'));
    const up = V(0, 1, 0).applyQuaternion(q), n = V(0, 0, 1).applyQuaternion(q);
    const center = V(ABA.x, ABA.footY, z).addScaledVector(up, SB.lh / 2);
    const grip = center.clone().addScaledVector(up, SB.lh / 2 - 0.012);
    return { q, up, n, center, grip };
  }
  const abaPoses = ABA.zs.map(abaPose);

  let robot, gripper, shuttle, cup, rod, ringMat, flashCone, stopPin, hmi3, pendantScreen, pendantGroup;
  const magLids = [];

  function buildMontagem() {
    // placa de fixação do robô
    rbox(0.2, 0.017, 0.2, 0.002, M.aluDark, top, 0, 0.0085, RB[2]);
    for (const sx of [-0.08, 0.08]) for (const sz of [-0.08, 0.08]) cyl(0.0065, 0.004, M.steel, top, 'y', sx, 0.019, RB[2] + sz, 6);
    const root = new THREE.Group();
    root.position.set(...RB);
    root.rotation.x = -Math.PI / 2;
    top.add(root);
    robot = new Robot(root);
    buildRobotVisuals(robot);
    gripper = buildGripper(robot.links[5]);
    tube([[-0.05, 0.035, 0.07], [-0.1, 0.008, 0.05], [-0.17, 0.006, -0.06], [-0.2, 0.006, -0.3], [-0.22, 0.03, -0.375]], 0.006, M.rubber, top);

    // base de montagem (ninhos) + magazine de tampa
    box(0.53, 0.012, 0.15, M.pad, top, -0.075, NEST.y - 0.006, NEST.z);
    for (const px of [-0.3, 0.16]) prof(0.03, 0.03, NEST.y - 0.012, M.alu, top, 'y', px, (NEST.y - 0.012) / 2, NEST.z);
    for (const x of NEST.x) box(0.078, 0.003, 0.078, M.alu, top, x, NEST.y + 0.0015, NEST.z);
    for (const x of NEST.x) for (const s of [-1, 1]) box(0.006, 0.006, 0.02, M.anod, top, x + s * 0.042, NEST.y + 0.003, NEST.z);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(0.0045, 0.12, M.alu, top, 'y', MAG.x + sx * 0.052, MAG.y + 0.06, MAG.z + sz * 0.052, 16);
    for (const s of [-1, 1]) {
      mesh(G('magGlassA', () => new THREE.BoxGeometry(0.1, 0.11, 0.002)), M.glass, top, MAG.x, MAG.y + 0.062, MAG.z + s * 0.052, false);
      mesh(G('magGlassB', () => new THREE.BoxGeometry(0.002, 0.11, 0.1)), M.glass, top, MAG.x + s * 0.052, MAG.y + 0.062, MAG.z, false);
      box(0.11, 0.008, 0.008, M.alu, top, MAG.x, MAG.y + 0.12, MAG.z + s * 0.052);
      box(0.008, 0.008, 0.11, M.alu, top, MAG.x + s * 0.052, MAG.y + 0.12, MAG.z);
    }
    fillMagazine();

    // abas inclinadas do processo
    box(0.085, 0.02, 0.31, M.aluDark, top, -0.335, 0.01, 0.06);
    for (const a of abaPoses) {
      box(0.024, 0.008, 0.07, M.plasticBlack, top, ABA.x + 0.004, 0.024, a.center.z);
      const sup = box(0.006, 0.075, 0.07, M.plasticBlack, top, 0, 0, a.center.z);
      sup.position.copy(a.center).addScaledVector(a.n, -(SB.lt / 2 + 0.0035)).addScaledVector(a.up, 0.008);
      sup.rotation.z = ABA.tilt;
      for (const s of [-1, 1]) {
        const cheek = box(0.05, 0.05, 0.004, M.plasticBlack, top, 0, 0, 0);
        cheek.position.copy(a.center).addScaledVector(a.n, -0.012).addScaledVector(a.up, -0.004);
        cheek.position.z = a.center.z + s * 0.037;
        cheek.rotation.z = ABA.tilt;
      }
    }
    // rampa alimentadora de Smart Block
    const ramp = new THREE.Group();
    ramp.position.set(-0.5, 0.13, -0.08);
    ramp.rotation.x = 0.32;
    top.add(ramp);
    box(0.085, 0.006, 0.52, M.alu, ramp);
    for (const s of [-1, 1]) prof(0.012, 0.03, 0.52, M.alu, ramp, 'z', s * 0.045, 0.015, 0);
    prof(0.02, 0.02, 0.21, M.alu, top, 'y', -0.5, 0.105, -0.31);
    prof(0.02, 0.02, 0.05, M.alu, top, 'y', -0.5, 0.025, 0.15);

    // câmera MVISIA
    rbox(0.08, 0.008, 0.08, 0.002, M.aluDark, top, 0.45, 0.004, CAM.z);
    prof(0.03, 0.03, CAM.y + 0.07, M.alu, top, 'y', 0.45, (CAM.y + 0.07) / 2 + 0.008, CAM.z);
    box(0.07, 0.022, 0.03, M.alu, top, 0.425, CAM.y + 0.047, CAM.z);
    box(0.02, 0.02, 0.02, M.anod, top, CAM.x + 0.02, CAM.y + 0.03, CAM.z);
    rbox(0.1, 0.058, 0.058, 0.006, M.anod, top, CAM.x, CAM.y, CAM.z);
    for (let i = 0; i < 5; i++) box(0.006, 0.008, 0.05, M.anod, top, CAM.x - 0.03 + i * 0.015, CAM.y + 0.033, CAM.z);
    cyl(0.02, 0.028, M.anod, top, 'x', CAM.x - 0.064, CAM.y, CAM.z, 40);
    cyl(0.0215, 0.01, M.plasticBlack, top, 'x', CAM.x - 0.06, CAM.y, CAM.z, 24);
    cyl(0.0155, 0.002, M.lens, top, 'x', CAM.x - 0.0785, CAM.y, CAM.z, 32);
    cyl(0.0065, 0.016, M.steel, top, 'x', CAM.x + 0.058, CAM.y, CAM.z, 16);
    tube([[CAM.x + 0.066, CAM.y, CAM.z], [CAM.x + 0.09, CAM.y - 0.03, CAM.z], [0.47, 0.15, CAM.z - 0.02], [0.47, 0.05, -0.2], [0.475, 0.045, -0.29]], 0.0035, M.rubber, top);
    ringMat = M.ring;
    const ring = mesh(G('camRing', () => new THREE.TorusGeometry(0.0245, 0.003, 10, 40)), ringMat, top, CAM.x - 0.077, CAM.y, CAM.z, false);
    ring.rotation.y = Math.PI / 2;
    flashCone = mesh(new THREE.ConeGeometry(0.046, 0.082, 4, 1, true), new THREE.MeshBasicMaterial({ color: 0x5ee38b, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false }), top, (CAM.x - 0.079 + CAM.present[0]) / 2 - 0.002, CAM.y, CAM.z, false);
    flashCone.rotation.z = -Math.PI / 2;
    flashCone.rotation.x = Math.PI / 4;
    flashCone.visible = false;

    // base de translado com ventosa ZPT25 e cilindro pneumático
    for (const s of [-1, 1]) prof(0.015, 0.03, 0.4, M.anod, top, 'z', SH.x + s * 0.075, 0.015, 0.165);
    box(0.165, 0.03, 0.015, M.anod, top, SH.x, 0.015, -0.035);
    for (const s of [-1, 1]) box(0.012, 0.006, 0.36, M.steel, top, SH.x + s * 0.03, 0.003, 0.18);
    cyl(0.011, 0.33, M.alu, top, 'z', SH.x + 0.053, 0.013, 0.17, 28);
    for (const ez of [0.0, 0.34]) rbox(0.026, 0.026, 0.02, 0.003, M.anod, top, SH.x + 0.053, 0.013, ez);
    shuttle = new THREE.Group();
    shuttle.position.set(SH.x, 0, SH.zPick);
    top.add(shuttle);
    box(0.07, 0.004, 0.06, M.aluDark, shuttle, 0, 0.002, 0);
    rbox(0.088, 0.008, 0.088, 0.0015, M.pad, shuttle, 0, 0.008, 0);
    box(0.028, 0.012, 0.03, M.aluDark, shuttle, 0.047, 0.012, 0);
    prof(0.018, 0.018, 0.045, M.alu, shuttle, 'y', 0, 0.0345, -0.07);
    cyl(0.009, 0.026, M.steel, shuttle, 'z', 0, 0.035, -0.052, 20);
    rod = cyl(0.0035, 1, M.chrome, shuttle, 'z', 0, 0.035, 0, 12);
    cup = new THREE.Group();
    shuttle.add(cup);
    const lip = mesh(G('cup', () => new THREE.CylinderGeometry(0.0125, 0.006, 0.01, 24)), M.rubber, cup);
    lip.rotation.x = Math.PI / 2;
    lip.position.z = -0.005;
    setExt(0);

    // trava (stopper) da esteira na posição de translado
    rbox(0.03, 0.03, 0.03, 0.003, M.aluDark, rig, PICK_X + 0.055, 0.917, (CONV.zb + CONV.zf) / 2);
    stopPin = cyl(0.005, 0.03, M.chrome, rig, 'y', PICK_X + 0.045, 0.9, CONV.zb, 12);
    // cabeça RFID na posição de translado
    rbox(0.04, 0.016, 0.03, 0.003, M.plasticBlack, rig, SH.x - 0.05, 0.913, CONV.zb + 0.058);
    box(0.006, 0.003, 0.006, M.lampG, rig, SH.x - 0.035, 0.9215, CONV.zb + 0.058);
    cyl(0.0055, 0.014, M.steel, rig, 'x', SH.x - 0.075, 0.913, CONV.zb + 0.058, 14);

    // terminal de válvulas, mestre IO-Link e tubos pneumáticos
    rbox(0.11, 0.022, 0.07, 0.002, M.alu, top, 0.48, 0.011, -0.2);
    for (let i = 0; i < 3; i++) {
      const vx = 0.45 + i * 0.03;
      rbox(0.022, 0.05, 0.05, 0.002, M.plasticBlack, top, vx, 0.047, -0.205);
      box(0.02, 0.018, 0.012, M.plasticBlack, top, vx, 0.062, -0.176);
      box(0.006, 0.004, 0.003, M.lampG, top, vx, 0.068, -0.169);
      cyl(0.004, 0.004, M.yellow, top, 'y', vx, 0.074, -0.218, 12);
      cyl(0.0045, 0.012, M.blueRing, top, 'y', vx, 0.078, -0.198, 12);
    }
    tube([[0.45, 0.084, -0.198], [0.44, 0.13, -0.15], [0.4, 0.03, -0.04], [SH.x + 0.053, 0.026, 0.0]], 0.0028, M.tubeBlue, top);
    tube([[0.48, 0.084, -0.198], [0.47, 0.12, -0.1], [0.43, 0.03, 0.2], [SH.x + 0.053, 0.026, 0.34]], 0.0028, M.tubeBlue, top);
    tube([[0.51, 0.084, -0.198], [0.52, 0.14, -0.1], [0.42, 0.06, 0.05], [SH.x + 0.03, 0.05, 0.02]], 0.0028, M.tubeBlue, top);
    rbox(0.13, 0.034, 0.05, 0.003, M.plasticBlack, top, 0.48, 0.017, -0.3);
    for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) {
      cyl(0.0055, 0.01, M.steel, top, 'y', 0.432 + i * 0.032, 0.039, -0.312 + r * 0.024, 16);
      box(0.004, 0.002, 0.004, M.lampG, top, 0.444 + i * 0.032, 0.0345, -0.312 + r * 0.024);
    }
    // canaleta de cabos no fundo da bancada
    box(1.1, 0.036, 0.036, M.duct, top, 0, 0.018, -0.378);
    box(1.12, 0.006, 0.044, M.duct, top, 0, 0.039, -0.378);
    for (let i = 0; i < 44; i++) for (const s of [-1, 1]) box(0.008, 0.024, 0.002, M.plasticGray, top, -0.54 + i * 0.025, 0.02, -0.378 + s * 0.0185);
  }
  function setExt(e) {
    shuttle.userData.ext = e;
    const tip = -0.036 + e;
    cup.position.set(0, 0.035, tip);
    const r0 = -0.039, r1 = tip - 0.01;
    rod.scale.y = Math.max(0.001, r1 - r0);
    rod.position.z = (r0 + r1) / 2;
  }
  function fillMagazine() {
    for (let i = magLids.length; i < MAG.n; i++) {
      const lid = makeLid();
      lid.position.set(MAG.x, MAG.y + i * SB.lid, MAG.z);
      top.add(lid);
      magLids.push(lid);
    }
  }
  function buildPendant(parent, tex) {
    const tp = new THREE.Group();
    tp.position.set(0.39, 0.70, 0.84);
    tp.rotation.x = -0.2;
    parent.add(tp);
    rbox(0.336, 0.262, 0.03, 0.017, M.tpBumper, tp, 0, 0, -0.004);
    rbox(0.33, 0.255, 0.035, 0.016, M.tpFrame, tp);
    box(0.292, 0.196, 0.004, M.plasticBlack, tp, 0, -0.012, 0.0175);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.184), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    scr.position.set(0, -0.012, 0.0197);
    tp.add(scr);
    const glass = mesh(new THREE.PlaneGeometry(0.29, 0.194), M.screenGlass, tp, 0, -0.012, 0.0203, false);
    glass.renderOrder = 2;
    cyl(0.02, 0.004, M.yellow, tp, 'z', 0.125, 0.104, 0.019, 32);
    rcyl(0.014, 0.016, M.red, tp, 'z', 0.125, 0.104, 0.026, 0.006);
    cyl(0.008, 0.006, M.plasticBlack, tp, 'z', 0.065, 0.106, 0.019, 16);
    box(0.06, 0.012, 0.03, M.anod, parent, 0.39, 0.836, 0.79);
    tube([[0.33, 0.58, 0.81], [0.3, 0.5, 0.79], [0.25, 0.42, 0.775], [0.23, 0.3, 0.775]], 0.005, M.rubber, parent);
    return tp;
  }

  /* =====================================================================
     7. Monta a cena
     ===================================================================== */
  const hmiData = { title: '3 · MONTAGEM', status: 'SEM DADOS', color: '#5d666e', msg: 'Aguardando telemetria do App Shell', sub: 'Telemetria via App Shell · somente leitura', progress: 0 };
  hmi3 = canvasTex(512, 320, hmiDraw(() => hmiData));
  const bench = buildBench(hmi3.tex);
  buildConveyor();
  buildMontagem();
  // Smart40.urp: o CLP escreve a função no registrador inteiro 1 e o robô a executa
  const FN = {
    1: 'Esteira para posição 1 [B1]', 2: 'Esteira para posição 2 [B2]', 3: 'Esteira para posição 3 [B3]',
    4: 'Lâmina processo 1', 5: 'Lâmina processo 2', 6: 'Lâmina processo 3', 7: 'Foto lâmina', 8: 'Descarte lâmina',
    9: 'Bloco 1 lâmina 1', 10: 'Bloco 1 lâmina 3', 11: 'Bloco 1 lâmina 2',
    12: 'Bloco 2 lâmina 1', 13: 'Bloco 2 lâmina 3', 14: 'Bloco 2 lâmina 2',
    15: 'Bloco 3 lâmina 1', 16: 'Bloco 3 lâmina 3', 17: 'Bloco 3 lâmina 2',
    18: 'Posição 3 + tampa', 19: 'Empilhando 2 andares', 20: 'Empilhando 3 andares',
    21: 'Retirada posição 3', 22: 'Retirada posição 1', 23: 'Rampa para esteira', 24: 'Home',
    25: 'Lâmina coleta 1', 26: 'Lâmina coleta 2', 27: 'Lâmina coleta 3',
  };
  const PROGRAM = Object.entries(FN).map(([n, label]) => [n, n.padStart(2, '0'), label]);
  pendantScreen = canvasTex(512, 336, (x, w, h) => {
    const step = tela.rotina == null ? '' : String(tela.rotina), st = tela.estado;
    x.fillStyle = '#f4f6f8'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#2b3138'; x.fillRect(0, 0, w, 34);
    x.font = '500 13px "IBM Plex Sans", sans-serif'; x.textAlign = 'left';
    ['Executar', 'Programa', 'Instalação', 'Mover', 'E/S'].forEach((t, i) => {
      if (i === 0) { x.fillStyle = '#2f7ed8'; x.fillRect(6, 6, 66, 22); }
      x.fillStyle = i === 0 ? '#ffffff' : '#c3c7cc'; x.fillText(t, 12 + i * 72, 22);
    });
    x.fillStyle = st === 'EMERGENCY_STOP' ? '#e5484d' : st === 'PAUSED' ? '#f2b23b' : '#5ee38b';
    x.fillRect(w - 118, 7, 110, 20);
    x.fillStyle = '#0b1a10'; x.font = '600 11px "IBM Plex Mono", monospace'; x.fillText(st, w - 112, 21);
    x.fillStyle = '#ffffff'; x.fillRect(8, 42, 286, h - 92);
    x.font = '500 13px "IBM Plex Sans", sans-serif';
    const cur = Math.max(0, PROGRAM.findIndex(([k]) => k === step)), first = Math.min(Math.max(0, cur - 3), PROGRAM.length - 10);
    PROGRAM.slice(first, first + 10).forEach(([k, kind, label], i) => {
      const y = 48 + i * 21;
      if (k === step) { x.fillStyle = '#2f7ed8'; x.fillRect(12, y, 278, 19); }
      x.fillStyle = k === step ? '#ffffff' : '#1d2733';
      x.fillText(`${kind} · ${label}`, 18, y + 14);
    });
    x.fillStyle = '#ffffff'; x.fillRect(302, 42, w - 310, h - 92);
    x.fillStyle = '#6b7783'; x.font = '600 11px "IBM Plex Mono", monospace'; x.fillText('JUNTAS (°)', 310, 60);
    const names = ['Base', 'Ombro', 'Cotovelo', 'Punho 1', 'Punho 2', 'Punho 3'];
    (robot?.q ?? [0, 0, 0, 0, 0, 0]).forEach((v, i) => {
      const y = 80 + i * 26;
      x.fillStyle = '#6b7783'; x.font = '500 12px "IBM Plex Sans", sans-serif'; x.fillText(names[i], 310, y);
      x.fillStyle = '#d9e0e6'; x.fillRect(376, y - 9, 70, 8);
      x.fillStyle = '#2f7ed8'; x.fillRect(376 + 35, y - 9, Math.max(-35, Math.min(35, (v / (2 * Math.PI)) * 35)), 8);
      x.fillStyle = '#1d2733'; x.font = '600 12px "IBM Plex Mono", monospace'; x.textAlign = 'right';
      x.fillText((v / DEG).toFixed(1), w - 14, y); x.textAlign = 'left';
    });
    x.fillStyle = '#e3e8ec'; x.fillRect(0, h - 42, w, 42);
    x.fillStyle = st === 'EMERGENCY_STOP' ? '#e5484d' : '#5ee38b'; x.beginPath(); x.arc(20, h - 21, 7, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#1d2733'; x.font = '600 13px "IBM Plex Sans", sans-serif'; x.fillText(st === 'EMERGENCY_STOP' ? 'Parada' : 'Normal', 34, h - 16);
    x.fillStyle = '#c3cbd2'; x.fillRect(150, h - 24, 150, 6); x.fillStyle = '#2f7ed8'; x.fillRect(150, h - 24, 150 * (robot?.speed ?? 1), 6);
    for (let i = 0; i < 3; i++) { x.strokeStyle = '#6b7783'; x.lineWidth = 2; x.beginPath(); x.arc(360 + i * 34, h - 21, 12, 0, Math.PI * 2); x.stroke(); }
  });
  pendantGroup = buildPendant(bench.g, pendantScreen.tex);
  bakeStatic(rig, new Set([robot.root, shuttle, stopPin, flashCone, bench.cb, pendantGroup]));


  /* =====================================================================
     API do gêmeo: tudo abaixo é dirigido pela telemetria
     ===================================================================== */
  const POSE_HOME = robot.solve([0.05, 0.27, -0.07], 'z').q; // Home_Retirada
  robot.setJoints(POSE_HOME);
  const angDif = (a, b) => { let d = (a - b) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };
  let alvoQ = null;          // rad · null = juntas indisponíveis
  let alvoGarra = 0.085;     // m entre mordentes
  let fantasma = false;
  let sujo = true;
  let rotinaAtual = null, executando = false, estadoAtual = 'UNKNOWN';
  const matsFantasma = [M.robot, M.cap, M.flange, M.seam];
  function setFantasma(on) {
    if (on === fantasma) return;
    fantasma = on;
    for (const m of matsFantasma) { m.transparent = on; m.opacity = on ? 0.22 : 1; m.depthWrite = !on; m.needsUpdate = true; }
    if (on) robot.setJoints(POSE_HOME);
    sujo = true;
  }
  setFantasma(true);

  // câmera: enquadra a área de trabalho do robô (bancada inteira visível)
  const ALVO = new THREE.Vector3(0.0, 0.93, 0.12), DIR = new THREE.Vector3(0.62, 0.5, 0.78).normalize();
  let usuarioMoveu = false;
  function enquadrar() {
    const aspect = W() / H();
    const vfov = camera.fov * DEG, hfov = 2 * Math.atan(Math.tan(vfov / 2) * aspect);
    const raio = 0.78;
    const d = raio / Math.sin(Math.min(vfov, hfov) / 2);
    camera.position.copy(ALVO).addScaledVector(DIR, d);
    controls.target.copy(ALVO);
    controls.update();
    sujo = true;
  }
  controls.addEventListener('start', () => { usuarioMoveu = true; });
  controls.addEventListener('change', () => { sujo = true; });

  function applyQuality() {
    renderer.setPixelRatio(pixelRatio());
    // modo leve: sem sombras e com menos pixels (computadores sem GPU dedicada)
    if (renderer.shadowMap.enabled === ui.leve) {
      renderer.shadowMap.enabled = !ui.leve;
      scene.traverse((o) => { const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : []; ms.forEach((m) => { m.needsUpdate = true; }); });
    }
    const s = ui.hd ? 2048 : 1024;
    key.shadow.mapSize.set(s, s);
    if (key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; }
    if (ui.hd && !composer) buildComposer();
    if (composer) { composer.setPixelRatio(pixelRatio()); composer.setSize(W(), H()); }
    sujo = true;
  }
  applyQuality();

  function redimensionar() {
    renderer.setSize(W(), H());
    camera.aspect = W() / H();
    camera.updateProjectionMatrix();
    if (composer) composer.setSize(W(), H());
    if (!usuarioMoveu) enquadrar();
    sujo = true;
  }
  const ro = new ResizeObserver(redimensionar);
  ro.observe(container);
  let visivel = true;
  const io = new IntersectionObserver(([e]) => { visivel = e.isIntersecting; });
  io.observe(container);

  let segundosLentos = 0;
  let ultimo = performance.now(), quadros = 0, renders = 0, tFps = 0, fps = 0, rps = 0, hmiT = 0, telaSuja = true;
  function frame(agora) {
    const bruto = Math.max(0, (agora - ultimo) / 1000);
    const dt = Math.min(0.1, bruto);
    ultimo = agora;
    quadros++; tFps += bruto;
    if (tFps >= 1) {
      fps = Math.round(quadros / tFps); rps = Math.round(renders / tFps); quadros = 0; renders = 0; tFps = 0;
      // DoD > 30 FPS: se o computador não sustenta, entra sozinho no modo leve
      segundosLentos = visivel && !ui.leve && ui.autoLeve && fps < 24 ? segundosLentos + 1 : 0;
      if (segundosLentos >= 3) { ui.leve = true; ui.hd = false; applyQuality(); console.info('[gemeo3d] modo leve ativado: FPS abaixo de 24'); }
    }
    if (!visivel) return;
    // juntas: aproxima o alvo da telemetria (pacotes a cada 500 ms → movimento contínuo)
    if (alvoQ && !fantasma) {
      const k = 1 - Math.exp(-dt * 7);
      let mudou = false;
      const q = robot.q.map((v, i) => { const d = angDif(alvoQ[i], v); if (Math.abs(d) > 1e-5) mudou = true; return v + d * k; });
      if (mudou) { robot.setJoints(q); sujo = true; }
    }
    if (Math.abs(gripper.w - alvoGarra) > 1e-5) { gripper.set(gripper.w + (alvoGarra - gripper.w) * (1 - Math.exp(-dt * 10))); sujo = true; }
    // anel de LED da garra: verde operando, âmbar parado, vermelho emergência, cinza sem dado
    const pisca = rotinaAtual === 8 && Math.floor(agora / 500) % 2 === 0;
    const cor = estadoAtual === 'EMERGENCY_STOP' ? 0xff2a2a : estadoAtual === 'UNKNOWN' ? 0x30363c : rotinaAtual === 8 ? (pisca ? 0xff3030 : 0x220000) : estadoAtual === 'PAUSED' ? 0xffb22a : 0x39ff78;
    if (M.led.emissive.getHex() !== cor) { M.led.emissive.setHex(cor); sujo = true; }
    // flash da câmera MVISIA durante a função 07 (foto da lâmina)
    const flash = rotinaAtual === 7 && executando && Math.floor(agora / 700) % 2 === 0;
    if (flashCone.visible !== flash) { flashCone.visible = flash; ringMat.emissiveIntensity = flash ? 3.2 : 0.25; sujo = true; }
    hmiT += dt;
    if (telaSuja && hmiT > 0.25) { hmiT = 0; telaSuja = false; hmi3.redraw(); pendantScreen.redraw(); sujo = true; }
    if (controls.update()) sujo = true;
    if (!sujo) return;
    sujo = false;
    renders++;
    if (ui.hd && composer) composer.render();
    else renderer.render(scene, camera);
  }
  redimensionar();
  enquadrar();
  document.fonts?.ready?.then(() => { canvasTextures.forEach((c) => c.redraw()); sujo = true; });
  renderer.setAnimationLoop(frame);

  return {
    /** J1..J6 em graus, ou null quando a telemetria não traz as juntas. */
    definirJuntas(graus) {
      if (!graus || graus.length !== 6 || graus.some((g) => typeof g !== 'number' || !Number.isFinite(g))) { alvoQ = null; setFantasma(true); return; }
      const novo = graus.map((g) => g * DEG);
      if (fantasma || !alvoQ) robot.setJoints(novo); // primeira leitura: sem animação a partir da pose fictícia
      alvoQ = novo;
      setFantasma(false);
      sujo = true;
    },
    /** Abertura da garra EGH em mm (0 a 40) e/ou estado fechado. */
    definirGarra(aberturaMm, fechada) {
      if (typeof aberturaMm === 'number' && Number.isFinite(aberturaMm)) alvoGarra = 0.05 + Math.max(0, Math.min(40, aberturaMm)) / 1000;
      else if (typeof fechada === 'boolean') alvoGarra = fechada ? 0.07 : 0.088;
    },
    definirEstado({ estado, executando: exe, rotina }) {
      const st = estado ?? 'UNKNOWN';
      if (st !== estadoAtual || rotina !== rotinaAtual || exe !== executando) telaSuja = true;
      estadoAtual = st; executando = !!exe; rotinaAtual = rotina ?? null;
      tela.estado = st; tela.rotina = rotinaAtual;
      hmiData.status = st === 'EMERGENCY_STOP' ? 'EMERGÊNCIA' : exe ? 'EXECUTANDO' : st === 'UNKNOWN' ? 'SEM DADOS' : 'PARADO';
      hmiData.color = st === 'EMERGENCY_STOP' ? '#e5484d' : exe ? '#5ad37f' : '#f2b23b';
      hmiData.msg = rotinaAtual == null ? 'Rotina não disponível' : `Rotina ${String(rotinaAtual).padStart(2, '0')} · ${FN[rotinaAtual] ?? 'número sem descrição documentada'}`;
      hmiData.sub = 'Telemetria via App Shell · somente leitura';
    },
    reenquadrar() { usuarioMoveu = false; enquadrar(); },
    definirQualidade(q) { ui.hd = q === 'hd'; ui.leve = q === 'leve'; applyQuality(); },
    qualidade: () => (ui.leve ? 'leve' : ui.hd ? 'hd' : 'normal'),
    medidas: () => ({ fps, rendersPorSegundo: rps, qualidade: ui.leve ? 'leve' : ui.hd ? 'hd' : 'normal', chamadas: renderer.info.render.calls, triangulos: renderer.info.render.triangles }),
    destruir() {
      renderer.setAnimationLoop(null);
      ro.disconnect();
      io.disconnect();
      controls.dispose();
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        for (const m of mats) { for (const v of Object.values(m)) if (v && v.isTexture) v.dispose(); m.dispose(); }
      });
      canvasTextures.forEach((c) => c.tex.dispose());
      scene.environment?.dispose();
      pmrem.dispose();
      composer?.dispose?.();
      renderer.dispose();
      renderer.forceContextLoss?.();
      renderer.domElement.remove();
    },
  };
}

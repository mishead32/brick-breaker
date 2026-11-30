// Brick Breaker 3D — realistic & hard
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

const $ = id => document.getElementById(id);
function load(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
const HIGH = load('bb3_quality', 'HIGH') === 'HIGH';
$('qualBtn').textContent = 'Graphics: ' + (HIGH ? 'HIGH' : 'LOW');
$('qualBtn').onclick = e => { e.stopPropagation(); save('bb3_quality', HIGH ? 'LOW' : 'HIGH'); location.reload(); };

// ---------- renderer ----------
const canvas = $('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, HIGH ? 2 : 1.25));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x05070d);
scene.fog = new THREE.Fog(0x05070d, 90, 170);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.03).texture;
const camera = new THREE.PerspectiveCamera(45, 1, 1, 400);

// board: x in [-BW/2, BW/2], z in [ZTOP, ZBOT]; play on the floor plane (y)
const BW = 40, ZTOP = -36, ZBOT = 36, PADDLE_Z = 30, BALL_R = 0.75;
let composer = null, bloom = null;
if (HIGH) { composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.7, 0.45, 0.75); composer.addPass(bloom); composer.addPass(new OutputPass()); }
function resize() {
  const w = window.innerWidth, h = window.innerHeight, asp = w / h;
  renderer.setSize(w, h, false); camera.aspect = asp;
  // fit the board width in portrait, the board height in landscape
  const needW = BW + 6, needH = (ZBOT - ZTOP) * 0.8 + 6;
  const vfov = THREE.MathUtils.degToRad(45), dist = Math.max(needH / 2 / Math.tan(vfov / 2), needW / 2 / Math.tan(vfov / 2) / asp);
  camera.position.set(0, dist * 0.86, dist * 0.52 + 6); camera.lookAt(0, 0, 3); camera.updateProjectionMatrix();
  if (composer) { composer.setSize(w, h); bloom.resolution.set(w / 2, h / 2); }
}
window.addEventListener('resize', resize); resize();

// ---------- lights ----------
scene.add(new THREE.HemisphereLight(0x8fb4ff, 0x10131c, 0.35));
const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(-18, 50, 30); key.castShadow = true;
key.shadow.mapSize.set(HIGH ? 2048 : 1024, HIGH ? 2048 : 1024);
Object.assign(key.shadow.camera, { left: -30, right: 30, top: 45, bottom: -45, near: 10, far: 120 }); key.shadow.bias = -0.0005;
scene.add(key);
const ballLight = new THREE.PointLight(0x7dd3fc, 60, 22, 2); scene.add(ballLight);

// ---------- textures ----------
function canvasTex(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }
const floorTex = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#0b0f18'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.03})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  g.strokeStyle = 'rgba(80,140,255,.18)'; g.lineWidth = 2; for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke(); } });
floorTex.repeat.set(6, 10);
const gridEmis = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1e5bff'; g.lineWidth = 2;
  for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke(); } });
gridEmis.repeat.set(6, 10);
const crackTex = canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.strokeStyle = '#111'; g.lineCap = 'round';
  for (let k = 0; k < 7; k++) { let x = w / 2 + (Math.random() - 0.5) * 40, y = h / 2 + (Math.random() - 0.5) * 20; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y);
    const a = Math.random() * 6.28; for (let s = 0; s < 6; s++) { x += Math.cos(a + (Math.random() - 0.5) * 1.2) * 18; y += Math.sin(a + (Math.random() - 0.5) * 1.2) * 12; g.lineTo(x, y); g.lineWidth = Math.max(1, 3 - s * 0.4); } g.stroke(); } });
const brushed = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#888'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2000; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? 255 : 0},${Math.random() < 0.5 ? 255 : 0},${Math.random() < 0.5 ? 255 : 0},0)`;
  g.strokeStyle = `rgba(255,255,255,${Math.random() * 0.15})`; const y = Math.random() * h; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + Math.random() * 2); g.stroke(); } }, false);

// ---------- arena ----------
const floor = new THREE.Mesh(new THREE.PlaneGeometry(BW + 10, ZBOT - ZTOP + 30), new THREE.MeshStandardMaterial({ map: floorTex, emissiveMap: gridEmis, emissive: 0x2a60ff, emissiveIntensity: 0.35, roughness: 0.28, metalness: 0.85 }));
floor.rotation.x = -Math.PI / 2; floor.position.z = 4; floor.receiveShadow = true; scene.add(floor);
const outer = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0x07090f, roughness: 0.6, metalness: 0.5 }));
outer.rotation.x = -Math.PI / 2; outer.position.y = -0.05; outer.receiveShadow = true; scene.add(outer);
const railMat = new THREE.MeshStandardMaterial({ color: 0x9aa4b2, metalness: 1, roughness: 0.25, roughnessMap: brushed });
const neonMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0x22d3ee, emissiveIntensity: 3 });
function rail(x, z, w, d) { const m = new THREE.Mesh(new RoundedBoxGeometry(w, 1.6, d, 3, 0.35), railMat); m.position.set(x, 0.8, z); m.castShadow = m.receiveShadow = true; scene.add(m);
  const n = new THREE.Mesh(new THREE.BoxGeometry(w > d ? w - 0.6 : 0.18, 0.18, w > d ? 0.18 : d - 0.6), neonMat); n.position.set(x + (w > d ? 0 : (x < 0 ? 0.95 : -0.95)), 1.25, z + (w > d ? 0.95 : 0)); scene.add(n); }
rail(-BW / 2 - 1, 0, 2, ZBOT - ZTOP + 4); rail(BW / 2 + 1, 0, 2, ZBOT - ZTOP + 4); rail(0, ZTOP - 1, BW + 4, 2);
// danger line glow at bottom
const danger = new THREE.Mesh(new THREE.PlaneGeometry(BW, 0.5), new THREE.MeshBasicMaterial({ color: 0xff2244, transparent: true, opacity: 0.55, toneMapped: false }));
danger.rotation.x = -Math.PI / 2; danger.position.set(0, 0.03, ZBOT + 1); scene.add(danger);

// ---------- paddle & ball ----------
const paddle = { x: 0, w: 8, target: 0, baseW: 8 };
const paddleMesh = new THREE.Group();
const pBody = new THREE.Mesh(new RoundedBoxGeometry(1, 1.4, 1.6, 4, 0.5), new THREE.MeshStandardMaterial({ color: 0xc7ccd6, metalness: 1, roughness: 0.18, roughnessMap: brushed }));
const pGlow = new THREE.Mesh(new THREE.BoxGeometry(1, 0.2, 0.2), new THREE.MeshStandardMaterial({ color: 0, emissive: 0xff7a1a, emissiveIntensity: 4 }));
pBody.castShadow = true; pGlow.position.set(0, 0.2, -0.82); paddleMesh.add(pBody, pGlow); paddleMesh.position.set(0, 0.8, PADDLE_Z); scene.add(paddleMesh);
function setPaddleW(w) { paddle.w = w; pBody.scale.x = w; pGlow.scale.x = w - 0.8; }
setPaddleW(8);
const ballMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.05, emissive: 0x7dd3fc, emissiveIntensity: 0.25 });
const ballGeo = new THREE.SphereGeometry(BALL_R, 32, 24);
const trailMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
const TRAIL = 14;
const trail = new THREE.InstancedMesh(new THREE.SphereGeometry(BALL_R, 12, 8), trailMat, 4 * TRAIL); trail.frustumCulled = false; scene.add(trail);

// ---------- bricks ----------
const COLS = 8, BRW = 4.4, BRD = 2.0, BRH = 1.5, GAP = 0.45;
const BX0 = -(COLS * BRW + (COLS - 1) * GAP) / 2 + BRW / 2, BZ0 = ZTOP + 6;
const brickGeo = new RoundedBoxGeometry(BRW, BRH, BRD, 3, 0.28);
const HUES = { 1: 0x22c55e, 2: 0x0ea5e9, 3: 0xa855f7, 4: 0xf43f5e, 5: 0xf59e0b };
function brickMaterial(hp, steel) {
  if (steel) return new THREE.MeshPhysicalMaterial({ color: 0xdfe5ee, metalness: 1, roughness: 0.12, clearcoat: 1, roughnessMap: brushed });
  const c = HUES[Math.min(hp, 5)];
  return new THREE.MeshPhysicalMaterial({ color: c, metalness: hp >= 3 ? 0.7 : 0.1, roughness: hp >= 3 ? 0.25 : 0.12, clearcoat: 1, clearcoatRoughness: 0.08,
    emissive: c, emissiveIntensity: 0.18, sheen: 0.4 });
}
const LEVELS = [
  ["........", "11111111", "22222222", "22222222", "11111111"],
  ["3.3.3.3.", ".2.2.2.2", "2.2.2.2.", ".3.3.3.3", "11111111"],
  ["...44...", "..3333..", ".322223.", "32211223", ".322223.", "..3333.."],
  ["44444444", "3......3", "3.9999.3", "3.2222.3", "3......3", "44444444"],
  ["9.9..9.9", "54444445", "43333334", "........", "43333334", "54444445"],
  ["55555555", "9.9.9.9.", "44444444", ".9.9.9.9", "33333333", "22222222"],
];
let bricks = [];
function makeLevel(n) {
  bricks.forEach(b => scene.remove(b.mesh)); bricks = [];
  let map;
  if (n < LEVELS.length) map = LEVELS[n];
  else { map = []; const rows = Math.min(9, 6 + Math.floor((n - LEVELS.length) / 2));
    for (let r = 0; r < rows; r++) { let s = ''; for (let c = 0; c < COLS; c++) { const x = Math.random(); s += x < 0.08 ? '.' : x < 0.18 ? '9' : String(2 + Math.floor(Math.random() * Math.min(4, 1 + n / 3))); } map.push(s); } }
  map.forEach((row, r) => { for (let c = 0; c < COLS; c++) { const ch = row[c]; if (!ch || ch === '.') continue;
    const hp = parseInt(ch, 10), steel = hp === 9, mat = brickMaterial(hp, steel), mesh = new THREE.Mesh(brickGeo, mat);
    const x = BX0 + c * (BRW + GAP), z = BZ0 + r * (BRD + GAP); mesh.position.set(x, BRH / 2 + 0.02, z); mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh);
    // moving rows from level 3 onward (every other row slides)
    const moving = n >= 2 && r % 2 === 1 && !steel;
    bricks.push({ mesh, mat, hp, max: hp, steel, x, z, x0: x, w: BRW, d: BRD, moving, phase: r, hitT: 0, pop: 0 }); } });
}

// ---------- shards & sparks ----------
const SH = 500, shardGeo = new THREE.BoxGeometry(0.55, 0.35, 0.45);
const shardMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0.4, roughness: 0.2, clearcoat: 1 });
const shardMesh = new THREE.InstancedMesh(shardGeo, shardMat, SH); shardMesh.castShadow = true; shardMesh.frustumCulled = false; scene.add(shardMesh);
const shards = Array.from({ length: SH }, () => ({ life: 0 })); let shardI = 0;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
function shatter(b, dirX, dirZ) {
  const col = new THREE.Color(b.steel ? 0xdfe5ee : HUES[Math.min(b.max, 5)]);
  for (let i = 0; i < (HIGH ? 26 : 14); i++) { const s = shards[shardI = (shardI + 1) % SH];
    s.x = b.x + (Math.random() - 0.5) * b.w; s.y = 0.6 + Math.random() * 1; s.z = b.z + (Math.random() - 0.5) * b.d;
    s.vx = (Math.random() - 0.5) * 18 + dirX * 8; s.vy = 6 + Math.random() * 12; s.vz = (Math.random() - 0.5) * 18 + dirZ * 8;
    s.rx = Math.random() * 6; s.ry = Math.random() * 6; s.wr = (Math.random() - 0.5) * 20; s.sc = 0.6 + Math.random() * 1.1; s.life = 1.6 + Math.random();
    shardMesh.setColorAt(shardI, _c.copy(col).offsetHSL(0, 0, (Math.random() - 0.5) * 0.15)); }
  shardMesh.instanceColor.needsUpdate = true;
}
function stepShards(dt) {
  for (let i = 0; i < SH; i++) { const s = shards[i];
    if (s.life <= 0) { _m.makeScale(0, 0, 0); shardMesh.setMatrixAt(i, _m); continue; }
    s.life -= dt; s.vy -= 38 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.rx += s.wr * dt; s.ry += s.wr * 0.7 * dt;
    if (s.y < 0.2) { s.y = 0.2; s.vy *= -0.35; s.vx *= 0.7; s.vz *= 0.7; s.wr *= 0.6; }
    const k = Math.min(1, s.life * 2) * s.sc;
    _m.compose(_p.set(s.x, s.y, s.z), _q.setFromEuler(_e.set(s.rx, s.ry, 0)), _s.set(k, k, k)); shardMesh.setMatrixAt(i, _m); }
  shardMesh.instanceMatrix.needsUpdate = true;
}
const sparkTex = canvasTex(64, 64, (g, w) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(160,220,255,.8)'); gr.addColorStop(1, 'rgba(0,120,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
const SP = 300, spPos = new Float32Array(SP * 3).fill(-99), spGeo = new THREE.BufferGeometry(); spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
const sparkPts = new THREE.Points(spGeo, new THREE.PointsMaterial({ map: sparkTex, size: 0.9, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
sparkPts.frustumCulled = false; scene.add(sparkPts);
const sp = Array.from({ length: SP }, () => ({ life: 0 })); let spI = 0;
function sparks(x, z, n, spd = 14) { for (let i = 0; i < n; i++) { const p = sp[spI = (spI + 1) % SP], a = Math.random() * 6.28;
  p.x = x; p.y = 0.9; p.z = z; p.vx = Math.cos(a) * spd * Math.random(); p.vz = Math.sin(a) * spd * Math.random(); p.vy = Math.random() * 10; p.life = 0.3 + Math.random() * 0.3; } }
function stepSparks(dt) { for (let i = 0; i < SP; i++) { const p = sp[i], j = i * 3; if (p.life <= 0) { spPos[j + 1] = -99; continue; }
  p.life -= dt; p.vy -= 25 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; spPos[j] = p.x; spPos[j + 1] = Math.max(0.1, p.y); spPos[j + 2] = p.z; }
  spGeo.attributes.position.needsUpdate = true; }

// ---------- power-ups (some are traps) ----------
const DROP = [
  { k: 'W', color: 0x22c55e, label: 'WIDE', good: true }, { k: 'M', color: 0xf59e0b, label: 'MULTI', good: true },
  { k: 'S', color: 0x22d3ee, label: 'SLOW', good: true }, { k: 'L', color: 0xf43f5e, label: '+LIFE', good: true },
  { k: 'X', color: 0x7f1d1d, label: 'SHRINK', good: false }, { k: 'F', color: 0x991b1b, label: 'FAST', good: false } ];
const capGeo = new THREE.CapsuleGeometry(0.6, 1.4, 6, 16); capGeo.rotateZ(Math.PI / 2);
let drops = [];
function spawnDrop(x, z) {
  if (Math.random() > 0.17) return;
  const r = Math.random(); const t = r < 0.12 ? DROP[3] : r < 0.42 ? DROP[4 + Math.floor(Math.random() * 2)] : DROP[Math.floor(Math.random() * 3)];
  const m = new THREE.Mesh(capGeo, new THREE.MeshStandardMaterial({ color: t.color, emissive: t.color, emissiveIntensity: t.good ? 1.6 : 0.9, metalness: 0.5, roughness: 0.2 }));
  m.position.set(x, 1, z); m.castShadow = true; scene.add(m); drops.push({ ...t, m, x, z });
}

// ---------- game state ----------
let state = 'menu', level = 0, score = 0, lives = 3, best = load('bb3_best', 0), balls = [], timer = 0;
let wideT = 0, slowT = 0, shake = 0, combo = 0, hitStop = 0;
$('bestTxt').textContent = best;
function levelSpeed() { return Math.min(44, 26 + level * 2.2); }
function baseW() { return Math.max(5.2, 8 - level * 0.4); }
function newBall(x, z, vx, vz, stuck) { const m = new THREE.Mesh(ballGeo, ballMat); m.castShadow = true; scene.add(m); const b = { x, z, vx, vz, stuck, m, hist: [] }; balls.push(b); return b; }
function clearBalls() { balls.forEach(b => scene.remove(b.m)); balls = []; }
function resetBall() { clearBalls(); newBall(paddle.x, PADDLE_Z - 1.8, 0, 0, true); combo = 0; }
function newGame() { level = 0; score = 0; lives = 3; startLevel(); ['start', 'over'].forEach(i => $(i).classList.add('hidden')); }
function startLevel() {
  makeLevel(level); drops.forEach(d => scene.remove(d.m)); drops = [];
  paddle.baseW = baseW(); setPaddleW(paddle.baseW); wideT = slowT = 0; resetBall(); state = 'ready'; hud(); banner('LEVEL ' + (level + 1), level >= 2 ? 'Moving bricks!' : 'Tap to launch');
}
function launch() { balls.forEach(b => { if (!b.stuck) return; const a = -Math.PI / 2 + (Math.random() - 0.5) * 0.7, s = levelSpeed(); b.vx = Math.cos(a) * s; b.vz = Math.sin(a) * s; b.stuck = false; });
  state = 'play'; tone(520, 0.08, 'triangle'); }

// ---------- HUD ----------
function hud() { $('score').textContent = score; $('level').textContent = level + 1; $('lives').textContent = '♥'.repeat(Math.max(0, lives)); }
let bannerT = 0;
function banner(t, s) { $('banner').innerHTML = t + (s ? '<small>' + s + '</small>' : ''); $('banner').style.opacity = 1; bannerT = 1.8; }
function flashMsg(t, col) { const d = $('msg'); d.textContent = t; d.style.color = col; d.style.opacity = 1; clearTimeout(d._t); d._t = setTimeout(() => d.style.opacity = 0, 900); }

// ---------- sound ----------
let actx = null, soundOn = load('bb3_sound', true);
function au() { try { if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); } catch (e) {} return actx; }
function tone(f, dur = 0.06, type = 'square', vol = 0.07) { if (!soundOn) return; const a = au(); if (!a) return; const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.value = f; g.gain.setValueAtTime(vol, a.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur); o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime + dur); }
function glass(vol = 0.25) { if (!soundOn) return; const a = au(); if (!a) return; const n = a.createBufferSource(), len = a.sampleRate * 0.25, buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); const f = a.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 2200;
  const g = a.createGain(); g.gain.value = vol; n.buffer = buf; n.connect(f); f.connect(g); g.connect(a.destination); n.start(); }
function buzz(ms) { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} }
$('soundBtn').onclick = e => { e.stopPropagation(); soundOn = !soundOn; save('bb3_sound', soundOn); $('soundBtn').textContent = soundOn ? '🔊' : '🔇'; };
$('soundBtn').textContent = soundOn ? '🔊' : '🔇';

// ---------- input ----------
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
function boardX(clientX, clientY) { ndc.set(clientX / window.innerWidth * 2 - 1, -(clientY / window.innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
  // project onto paddle row so finger position matches paddle
  const pz = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.8); if (ray.ray.intersectPlane(pz, hit)) return hit.x; return paddle.target; }
let dragging = false;
function down(e) { au(); const t = e.touches ? e.touches[0] : e;
  if (state === 'menu' || state === 'over' || state === 'pause') return;
  if (state === 'levelup') { if (timer > 0.6) { level++; startLevel(); } return; }
  dragging = true; paddle.target = boardX(t.clientX, t.clientY); if (state === 'ready') launch(); }
function move(e) { if (!dragging && !(e.buttons)) return; const t = e.touches ? e.touches[0] : e; paddle.target = boardX(t.clientX, t.clientY); if (e.cancelable) e.preventDefault(); }
canvas.addEventListener('touchstart', e => { e.preventDefault(); down(e); }, { passive: false });
canvas.addEventListener('touchmove', move, { passive: false });
canvas.addEventListener('touchend', () => dragging = false);
canvas.addEventListener('mousedown', down); window.addEventListener('mousemove', move); window.addEventListener('mouseup', () => dragging = false);
window.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') paddle.target -= 3; if (e.key === 'ArrowRight') paddle.target += 3; if (e.key === ' ') { if (state === 'ready') launch(); else if (state === 'levelup') { level++; startLevel(); } } if (e.key === 'Escape' || e.key === 'p') pause(); });
function pause() { if (state === 'play' || state === 'ready') { state = 'pause'; $('pause').classList.remove('hidden'); } }
$('pauseBtn').onclick = e => { e.stopPropagation(); pause(); };
$('resumeBtn').onclick = () => { state = balls.some(b => b.stuck) ? 'ready' : 'play'; $('pause').classList.add('hidden'); };
$('menuBtn').onclick = () => { state = 'menu'; $('pause').classList.add('hidden'); $('start').classList.remove('hidden'); };
$('playBtn').onclick = e => { e.stopPropagation(); au(); newGame(); };
$('againBtn').onclick = e => { e.stopPropagation(); newGame(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
window.onAndroidBack = () => { if (state === 'play' || state === 'ready') { pause(); return true; } if (state !== 'menu') { state = 'menu'; ['pause', 'over'].forEach(i => $(i).classList.add('hidden')); $('start').classList.remove('hidden'); return true; } return false; };

// ---------- physics ----------
function circleRect(b, br) {
  const hw = br.w / 2, hd = br.d / 2, cx = Math.max(br.x - hw, Math.min(b.x, br.x + hw)), cz = Math.max(br.z - hd, Math.min(b.z, br.z + hd));
  const dx = b.x - cx, dz = b.z - cz; if (dx * dx + dz * dz > BALL_R * BALL_R) return false;
  const ox = Math.min(b.x + BALL_R - (br.x - hw), br.x + hw - (b.x - BALL_R)), oz = Math.min(b.z + BALL_R - (br.z - hd), br.z + hd - (b.z - BALL_R));
  if (ox < oz) { b.vx = b.x < br.x ? -Math.abs(b.vx) : Math.abs(b.vx); b.x += b.x < br.x ? -ox : ox; }
  else { b.vz = b.z < br.z ? -Math.abs(b.vz) : Math.abs(b.vz); b.z += b.z < br.z ? -oz : oz; }
  return true;
}
function speedUp(b, f) { const s = Math.hypot(b.vx, b.vz), ns = Math.min(52, s * f); b.vx *= ns / s; b.vz *= ns / s; }
function stepBall(b, dt) {
  b.x += b.vx * dt; b.z += b.vz * dt;
  const L = -BW / 2 + BALL_R, R = BW / 2 - BALL_R, T = ZTOP + BALL_R;
  if (b.x < L) { b.x = L; b.vx = Math.abs(b.vx); tone(300, 0.03); sparks(b.x, b.z, 4, 6); }
  if (b.x > R) { b.x = R; b.vx = -Math.abs(b.vx); tone(300, 0.03); sparks(b.x, b.z, 4, 6); }
  if (b.z < T) { b.z = T; b.vz = Math.abs(b.vz); tone(300, 0.03); sparks(b.x, b.z, 4, 6); }
  // paddle
  const pl = paddle.x - paddle.w / 2;
  if (b.vz > 0 && b.z + BALL_R >= PADDLE_Z - 0.8 && b.z + BALL_R <= PADDLE_Z + 1.2 && b.x >= pl - BALL_R && b.x <= pl + paddle.w + BALL_R) {
    const rel = Math.max(-1, Math.min(1, (b.x - paddle.x) / (paddle.w / 2))), ang = -Math.PI / 2 + rel * 1.1, s = Math.hypot(b.vx, b.vz);
    b.vx = Math.cos(ang) * s; b.vz = Math.sin(ang) * s; b.z = PADDLE_Z - 0.8 - BALL_R; speedUp(b, 1.025); combo = 0;
    tone(440, 0.05, 'triangle'); sparks(b.x, b.z + 0.6, 8, 8); paddleMesh.userData.bump = 1;
  }
  for (let i = 0; i < bricks.length; i++) {
    const br = bricks[i]; if (!circleRect(b, br)) continue;
    br.hitT = 0.12; sparks(b.x, b.z, 10, 12);
    if (br.steel) { tone(180, 0.06, 'square', 0.09); shake = Math.max(shake, 0.08); break; }
    br.hp--; combo++;
    if (br.hp <= 0) {
      score += 10 * br.max * Math.min(combo, 10); shatter(br, b.vx / 30, b.vz / 30); spawnDrop(br.x, br.z);
      scene.remove(br.mesh); bricks.splice(i, 1); glass(0.22); tone(500 + Math.min(combo, 12) * 70, 0.07, 'triangle', 0.06); buzz(14);
      shake = Math.max(shake, 0.12); hitStop = 0.025; if (combo >= 5 && combo % 5 === 0) flashMsg(combo + ' COMBO!', '#fb923c');
    } else {
      score += 5; tone(330, 0.05); br.mat.map = crackTex; br.mat.needsUpdate = true; br.mat.emissiveIntensity = 0.1 + 0.25 * (br.hp / br.max);
      br.mat.color.multiplyScalar(0.82);
    }
    hud(); break;
  }
}

function applyDrop(d) {
  score += d.good ? 50 : 0; flashMsg(d.label, d.good ? '#4ade80' : '#f87171'); d.good ? tone(880, 0.12, 'triangle') : tone(140, 0.25, 'sawtooth', 0.08);
  if (d.k === 'W') { setPaddleW(paddle.baseW * 1.5); wideT = 10; }
  if (d.k === 'X') { setPaddleW(Math.max(3.6, paddle.baseW * 0.6)); wideT = 8; }
  if (d.k === 'S') slowT = 7;
  if (d.k === 'F') balls.forEach(b => speedUp(b, 1.3));
  if (d.k === 'L') lives = Math.min(lives + 1, 5);
  if (d.k === 'M') { const src = balls.find(b => !b.stuck) || balls[0]; if (src) { const s = Math.hypot(src.vx, src.vz) || levelSpeed();
    [-0.45, 0.45].forEach(o => { const a = Math.atan2(src.vz, src.vx) + o; newBall(src.x, src.z, Math.cos(a) * s, Math.sin(a) * s, false); }); } }
  hud();
}

function update(dt) {
  timer += dt;
  if (bannerT > 0 && (bannerT -= dt) <= 0) $('banner').style.opacity = 0;
  paddle.x += (paddle.target - paddle.x) * Math.min(1, dt * 22); paddle.x = Math.max(-BW / 2 + paddle.w / 2, Math.min(BW / 2 - paddle.w / 2, paddle.x));
  paddle.target = Math.max(-BW / 2, Math.min(BW / 2, paddle.target));
  if (wideT > 0 && (wideT -= dt) <= 0) setPaddleW(paddle.baseW);
  if (slowT > 0) slowT -= dt;
  // moving rows
  bricks.forEach(b => { if (b.moving) { b.x = b.x0 + Math.sin(timer * (0.8 + level * 0.06) + b.phase) * 2.6; } });
  if (state === 'ready') { const b = balls[0]; b.x = paddle.x; b.z = PADDLE_Z - 1.8; return; }
  if (state !== 'play') return;
  const k = slowT > 0 ? 0.6 : 1;
  balls.forEach(b => { const steps = Math.ceil(Math.hypot(b.vx, b.vz) * k * dt / 0.4); for (let s = 0; s < steps; s++) stepBall(b, dt * k / steps);
    if (Math.abs(b.vz) < 6) b.vz = b.vz < 0 ? -6 : 6; });
  balls = balls.filter(b => { if (b.z > ZBOT + 2) { scene.remove(b.m); sparks(b.x, ZBOT, 20, 10); return false; } return true; });
  drops = drops.filter(d => { d.z += 11 * dt; d.m.position.set(d.x, 1, d.z); d.m.rotation.x += dt * 4;
    if (d.z > PADDLE_Z - 1.4 && d.z < PADDLE_Z + 1.4 && Math.abs(d.x - paddle.x) < paddle.w / 2 + 1) { applyDrop(d); scene.remove(d.m); return false; }
    if (d.z > ZBOT + 4) { scene.remove(d.m); return false; } return true; });
  if (!balls.length) {
    lives--; buzz(150); tone(120, 0.4, 'sawtooth', 0.1); shake = 0.35; hud();
    if (lives <= 0) { state = 'over'; if (score > best) { best = score; save('bb3_best', best); $('bestTxt').textContent = best; }
      $('overText').innerHTML = `Level reached: <b>${level + 1}</b><br>Score: <b>${score}</b><br>Best: <b>${best}</b>`; setTimeout(() => $('over').classList.remove('hidden'), 600); }
    else { setPaddleW(paddle.baseW); wideT = slowT = 0; drops.forEach(d => scene.remove(d.m)); drops = []; resetBall(); state = 'ready'; banner('BALL LOST', lives + ' left'); }
  }
  if (bricks.every(b => b.steel)) { const bonus = 500 + lives * 150; score += bonus; state = 'levelup'; timer = 0; hud();
    if (score > best) { best = score; save('bb3_best', best); }
    banner('LEVEL ' + (level + 1) + ' CLEAR!', '+' + bonus + ' bonus • tap for next'); tone(660, 0.1, 'triangle'); setTimeout(() => tone(990, 0.2, 'triangle'), 130); }
}

function render(dt) {
  paddleMesh.position.x = paddle.x; const bump = paddleMesh.userData.bump || 0; paddleMesh.position.y = 0.8 - bump * 0.25; paddleMesh.userData.bump = Math.max(0, bump - dt * 6);
  pGlow.material.emissive.setHex(wideT > 0 && paddle.w < paddle.baseW ? 0xff2222 : wideT > 0 ? 0x22ff88 : 0xff7a1a);
  bricks.forEach(b => { b.mesh.position.x = b.x; if (b.hitT > 0) { b.hitT -= dt; const s = 1 + b.hitT * 1.2; b.mesh.scale.set(s, 1 - b.hitT * 1.5, s); } else b.mesh.scale.set(1, 1, 1); });
  let ti = 0;
  balls.forEach((b, bi) => { b.m.position.set(b.x, BALL_R + 0.05, b.z); b.hist.unshift([b.x, b.z]); if (b.hist.length > TRAIL) b.hist.pop();
    if (bi < 4) b.hist.forEach((h, i) => { const s = (1 - i / TRAIL) * 0.9; _m.compose(_p.set(h[0], BALL_R, h[1]), _q.identity(), _s.set(s, s, s)); trail.setMatrixAt(ti++, _m); }); });
  for (; ti < 4 * TRAIL; ti++) { _m.makeScale(0, 0, 0); trail.setMatrixAt(ti, _m); } trail.instanceMatrix.needsUpdate = true;
  trailMat.color.setHex(slowT > 0 ? 0x22d3ee : 0x7dd3fc);
  if (balls[0]) ballLight.position.set(balls[0].x, 2.2, balls[0].z);
  danger.material.opacity = 0.35 + Math.sin(performance.now() / 300) * 0.2;
  stepShards(dt); stepSparks(dt);
  shake = Math.max(0, shake - dt); const base = camera.userData.base || (camera.userData.base = camera.position.clone());
  camera.position.copy(base); if (shake > 0) { camera.position.x += (Math.random() - 0.5) * shake * 2; camera.position.z += (Math.random() - 0.5) * shake * 2; }
}
window.addEventListener('resize', () => { camera.userData.base = null; });

// ---------- loop ----------
let last = performance.now();
makeLevel(0); resetBall();
function loop(now) {
  let dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (hitStop > 0) { hitStop -= dt; dt *= 0.15; }
  if (state === 'menu') { timer += dt; bricks.forEach(b => { if (b.moving) b.x = b.x0 + Math.sin(timer + b.phase) * 2.6; }); }
  else update(dt);
  render(dt);
  if (composer) composer.render(); else renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
$('loading').classList.add('hidden');
requestAnimationFrame(loop);
window.__bb = { get state() { return state; }, get score() { return score; }, get bricks() { return bricks.length; }, get balls() { return balls; }, get lives() { return lives; }, launch, newGame };

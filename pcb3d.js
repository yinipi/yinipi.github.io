/* Portfolio — Jospen Ngalamou Yinipi
   Moteur 3D des cartes électroniques (exports KiCad en .glb, optimisés).
   - [data-pcb-viewer] : visionneuse interactive (onglets, vernis, vue éclatée)
   - [data-pcb-scene]  : assemblage du Pico-ordinateur piloté par le défilement
   Three.js (hébergé dans vendor/) n'est téléchargé que lorsque la 3D approche de l'écran.
   Le rendu ne tourne que lorsque l'image change, et à 30 i/s au repos. */

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const MM = 0.001; // les modèles KiCad sont en mètres
const SLOW_MS = 25000; // au-delà, on explique au visiteur pourquoi ça ne vient pas

const MSG = {
  file: "La 3D ne peut pas s'afficher quand la page est ouverte comme un fichier local (adresse en file://). Ouvrez le site en ligne, ou lancez un petit serveur dans le dossier du site : python3 -m http.server, puis http://localhost:8000.",
  fail: "La 3D n'a pas pu se charger sur cet appareil. Le reste de la page fonctionne normalement.",
  slow: "Le chargement de la 3D prend plus de temps que prévu. Vérifiez votre connexion, ou que les fichiers img/models/*.glb sont bien en ligne.",
  raw: "Ce modèle 3D n'est pas la version optimisée : il sera lent. Remplacez-le par le fichier du même nom fourni dans img/models/.",
};

/* ---------- Chargement paresseux des dépendances ---------- */
let depsPromise;
function loadDeps() {
  depsPromise ??= Promise.all([
    import('three'),
    import('three/addons/loaders/GLTFLoader.js'),
    import('three/addons/libs/meshopt_decoder.module.js'),
    import('three/addons/controls/OrbitControls.js'),
    import('three/addons/environments/RoomEnvironment.js'),
  ]).then(([THREE, { GLTFLoader }, { MeshoptDecoder }, { OrbitControls }, { RoomEnvironment }]) => {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    return { THREE, loader, OrbitControls, RoomEnvironment };
  });
  return depsPromise;
}

function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) { return false; }
}

/* ---------- Cache des modèles (onProgress reçoit des octets) ---------- */
const modelCache = new Map();
function loadModel(deps, url, onProgress) {
  if (!modelCache.has(url)) {
    modelCache.set(url, new Promise((resolve, reject) => {
      deps.loader.load(url, (gltf) => resolve(gltf.scene), (e) => onProgress && onProgress(e.loaded, e.total || 0), reject);
    }));
  }
  return modelCache.get(url).then((scene) => scene.clone(true));
}

/* ---------- Rendu commun ---------- */
function makeRenderer(deps, canvas, maxDpr) {
  const { THREE } = deps;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new deps.RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  const key = new THREE.DirectionalLight(0xfff1e0, 1.4); key.position.set(0.3, 0.6, 0.25); scene.add(key);
  const rim = new THREE.DirectionalLight(0x9fd6ff, 0.6); rim.position.set(-0.4, 0.3, -0.5); scene.add(rim);
  return { renderer, scene };
}

function setStatus(el, text) {
  const s = el.querySelector('.pv-status');
  if (!s) return;
  if (text) { s.textContent = text; s.hidden = false; } else s.hidden = true;
}
const mo = (b) => (b / 1e6).toFixed(1).replace('.', ',') + ' Mo';

/* Matériaux retouchés : vernis vert profond, sérigraphie crème, cuivre doré */
function styleBoard(deps, root) {
  const { THREE } = deps;
  const layers = { pcb: [], mask: [], silk: [], copper: [], comp: [] };
  root.traverse((o) => {
    if (!o.isMesh) return;
    let g = o; while (g && !layers[g.name]) g = g.parent;
    const key = g ? g.name : 'comp';
    layers[key].push(o);
    o.material = o.material.clone();
    const m = o.material;
    if (key === 'mask') { m.color.set('#0f4a2c'); m.opacity = 0.86; m.roughness = 0.38; m.depthWrite = false; }
    if (key === 'silk') { m.color.set('#f1ede2'); m.opacity = 1; m.transparent = false; m.roughness = 0.8; }
    if (key === 'pcb') { m.color.set('#b9ad86'); m.roughness = 0.85; }
    if (key === 'copper' && m.metalness > 0.5 && m.color.r > m.color.b * 1.5) { m.color.set('#d9a75a'); m.roughness = 0.32; }
  });
  // un groupe parent par couche, pour la vue éclatée
  const groups = {};
  root.traverse((o) => { if (layers[o.name] && !groups[o.name]) groups[o.name] = o; });
  return { layers, groups };
}

/* ---------- Éléments absents de l'export KiCad, dessinés en code ---------- */
function box(THREE, w, h, d, mat) { return new THREE.Mesh(new THREE.BoxGeometry(w * MM, h * MM, d * MM), mat); }
function std(THREE, color, metal = 0, rough = 0.6, extra = {}) { return new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough, ...extra }); }

// Prise RJ45 Hanrun HR911105A (J3 de la carte Ethernet), ouverture vers le bord gauche
function addRJ45(deps, board) {
  const { THREE } = deps;
  const g = new THREE.Group(); g.name = 'comp';
  const shell = std(THREE, '#c3c7cc', 1, 0.33);
  const dark = std(THREE, '#0b0b0c', 0, 0.9);
  const body = box(THREE, 21.6, 13.3, 16, shell); body.position.set(-32.0 * MM, (1.6 + 6.65) * MM, 0.65 * MM); g.add(body);
  const hole = box(THREE, 6, 8.2, 11.7, dark); hole.position.set(-40.3 * MM, (1.6 + 4.9) * MM, 0.65 * MM); g.add(hole);
  const latch = box(THREE, 6, 2.2, 6, dark); latch.position.set(-40.3 * MM, (1.6 + 9.9) * MM, 0.65 * MM); g.add(latch);
  const gold = std(THREE, '#d4a442', 1, 0.3);
  for (let i = 0; i < 8; i++) {
    const c = box(THREE, 3, 0.4, 0.45, gold); c.position.set(-38.2 * MM, (1.6 + 8.6) * MM, (0.65 - 4.45 + i * 1.27) * MM); g.add(c);
  }
  const ledG = std(THREE, '#45d46f', 0, 0.3, { emissive: '#2bd65c', emissiveIntensity: 0.9 });
  const ledY = std(THREE, '#f0b030', 0, 0.3, { emissive: '#f0a020', emissiveIntensity: 0.9 });
  const l1 = box(THREE, 0.6, 2.4, 3.2, ledG); l1.position.set(-42.85 * MM, (1.6 + 11.6) * MM, (0.65 + 5.6) * MM); g.add(l1);
  const l2 = box(THREE, 0.6, 2.4, 3.2, ledY); l2.position.set(-42.85 * MM, (1.6 + 11.6) * MM, (0.65 - 5.6) * MM); g.add(l2);
  attachToComp(board, g);
}

// Afficheur LCD 16×2 enfiché dans J1 (1×16) de la carte écran
function addLCD(deps, board, opts = {}) {
  const { THREE } = deps;
  const g = new THREE.Group(); g.name = 'comp';
  const y0 = 12.6; // dessous du module, posé sur le connecteur
  const pcb = box(THREE, 36, 1.6, 80, std(THREE, '#1d6a3c', 0, 0.55));
  pcb.position.set(-8.3 * MM, (y0 + 0.8) * MM, -10.4 * MM); g.add(pcb);
  const frame = box(THREE, 26, 7, 71, std(THREE, '#202124', 0.6, 0.45));
  frame.position.set(-6.2 * MM, (y0 + 1.6 + 3.5) * MM, -10.4 * MM); g.add(frame);
  // écran : texture dessinée (rétroéclairage bleu, caractères blancs)
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#2346c8'; ctx.fillRect(0, 0, 1024, 256);
  ctx.fillStyle = 'rgba(255,255,255,.07)';
  for (let c = 0; c < 16; c++) for (let r = 0; r < 2; r++) ctx.fillRect(28 + c * 61.5, 26 + r * 108, 54, 92);
  ctx.fillStyle = '#eef3ff'; ctx.font = 'bold 82px "IBM Plex Mono", monospace'; ctx.textBaseline = 'top';
  const line = (t, r) => { for (let c = 0; c < t.length; c++) ctx.fillText(t[c], 30 + c * 61.5, 30 + r * 108); };
  line('PICO-ORDINATEUR', 0); line('> POLYTECH LILLE', 1);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(64.5 * MM, 16 * MM),
    new THREE.MeshStandardMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.55, roughness: 0.25 }));
  // carte à plat : lisible depuis la visionneuse ; carte debout : texte remis à l'endroit
  screen.rotation.set(-Math.PI / 2, 0, opts.upright ? Math.PI / 2 : -Math.PI / 2);
  screen.position.set(-6.2 * MM, (y0 + 1.6 + 7.02) * MM, -10.4 * MM); g.add(screen);
  // 16 broches du module, visibles entre le module et le connecteur
  const pin = std(THREE, '#d4a442', 1, 0.3);
  for (let i = 0; i < 16; i++) { const p = box(THREE, 0.64, 2.6, 0.64, pin); p.position.set(-23.8 * MM, (10.1 + 1.3) * MM, (21.6 - i * 2.54) * MM); g.add(p); }
  attachToComp(board, g);
}

function attachToComp(board, g) {
  let comp = null;
  board.traverse((o) => { if (!comp && o.name === 'comp' && !o.isMesh) comp = o; });
  (comp || board).add(g);
}

// Écran TFT 1,44 pouce (128 × 128) de la télécommande HaptiPointer, enfiché sur J6 (1×4).
// Repère du module : centre du connecteur à l'origine, le module s'étend vers +x.
const J6 = [-29.9, -25.7];
const NRF_REMOTE = [-0.45, 16.95];   // connecteur 2×4 « nrf24l01 » de la télécommande
const NRF_DONGLE = [-8.15, -5.05];   // connecteur 2×4 « nrf24l01 » du dongle (rangée selon x)
function drawHaptiUI(ctx, slide, on) {
  const W = 256;
  ctx.fillStyle = '#04070b'; ctx.fillRect(0, 0, W, W);
  if (!on) return;
  ctx.fillStyle = '#6cc6ee'; ctx.font = 'bold 19px "IBM Plex Mono", monospace'; ctx.textBaseline = 'top';
  ctx.fillText('HaptiPointer', 14, 14);
  ctx.strokeStyle = '#6cc6ee'; ctx.lineWidth = 2; ctx.strokeRect(206, 15, 30, 15); ctx.fillRect(236, 19, 3, 7); ctx.fillRect(209, 18, 20, 9);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 64px "IBM Plex Mono", monospace'; ctx.textAlign = 'center';
  ctx.fillText('04:3' + (2 + (slide % 8)), W / 2, 62);
  ctx.font = '500 22px "IBM Plex Mono", monospace'; ctx.fillStyle = '#c9d6df';
  ctx.fillText('Diapo ' + slide + ' / 12', W / 2, 140);
  ctx.fillStyle = '#16303c'; ctx.fillRect(22, 180, W - 44, 10);
  ctx.fillStyle = '#6cc6ee'; ctx.fillRect(22, 180, (W - 44) * Math.min(1, slide / 12), 10);
  ctx.fillStyle = '#f2b35b'; ctx.font = '500 17px "IBM Plex Mono", monospace';
  ctx.fillText('Jalon dans 0:28', W / 2, 206);
  ctx.textAlign = 'left';
}
function makeTFT(THREE) {
  const g = new THREE.Group(); g.name = 'comp';
  const y0 = 12.6; // dessous du module, posé sur le connecteur femelle
  const pcb = box(THREE, 38, 1.6, 32, std(THREE, '#b3261e', 0, 0.55)); pcb.position.set(15 * MM, (y0 + 0.8) * MM, 0); g.add(pcb);
  const spacer = box(THREE, 2.5, 2.5, 10.2, std(THREE, '#101112', 0, 0.8)); spacer.position.set(0, (10.1 + 1.25) * MM, 0); g.add(spacer);
  const gold = std(THREE, '#d4a442', 1, 0.3);
  for (let i = 0; i < 4; i++) { const p = box(THREE, 0.9, 0.7, 0.9, gold); p.position.set(0, (y0 + 1.6 + 0.35) * MM, (-3.81 + i * 2.54) * MM); g.add(p); }
  const frame = box(THREE, 30, 1.7, 30, std(THREE, '#0b0c0e', 0.4, 0.35)); frame.position.set(17.5 * MM, (y0 + 1.6 + 0.85) * MM, 0); g.add(frame);
  const fpc = box(THREE, 5, 0.25, 11, std(THREE, '#d98b2b', 0.2, 0.5)); fpc.position.set(34.2 * MM, (y0 + 1.6 + 0.12) * MM, 0); g.add(fpc);
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const ctx = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0, roughness: 0.2 });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(25.5 * MM, 25.5 * MM), mat);
  screen.rotation.set(-Math.PI / 2, 0, 0); // texte lu face à l'avant de la télécommande
  screen.position.set(17.5 * MM, (y0 + 1.6 + 1.72) * MM, 0); g.add(screen);
  let shown = '';
  const draw = (slide, on) => { const k = slide + ':' + on; if (k === shown) return; shown = k; drawHaptiUI(ctx, slide, on); tex.needsUpdate = true; };
  const power = (p) => { mat.emissiveIntensity = 0.85 * p; mat.color.setScalar(0.08 + 0.92 * p); draw(slideNow, p > 0.02); };
  let slideNow = 4;
  draw(slideNow, false);
  return { group: g, power, setSlide(n) { slideNow = n; draw(n, mat.emissiveIntensity > 0.02); } };
}
// Module radio NRF24L01 : connecteur 2×4 à l'origine, le module s'étend vers +x
function makeNRF(THREE) {
  const g = new THREE.Group(); g.name = 'comp';
  const y0 = 12.6, top = y0 + 1.2;
  const pcb = box(THREE, 29, 1.2, 15.2, std(THREE, '#151a24', 0, 0.5)); pcb.position.set(12 * MM, (y0 + 0.6) * MM, 0); g.add(pcb);
  const spacer = box(THREE, 5.1, 2.5, 10.2, std(THREE, '#101112', 0, 0.8)); spacer.position.set(0, (10.1 + 1.25) * MM, 0); g.add(spacer);
  const gold = std(THREE, '#d4a442', 1, 0.3);
  for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) { const p = box(THREE, 0.9, 0.7, 0.9, gold); p.position.set((-1.27 + r * 2.54) * MM, (top + 0.35) * MM, (-3.81 + i * 2.54) * MM); g.add(p); }
  const chip = box(THREE, 4, 0.85, 4, std(THREE, '#0d0d0f', 0, 0.7)); chip.position.set(11 * MM, (top + 0.42) * MM, 1 * MM); g.add(chip);
  const xtal = box(THREE, 3.2, 1, 5, std(THREE, '#c9ccd1', 1, 0.3)); xtal.position.set(5.5 * MM, (top + 0.5) * MM, -3.5 * MM); g.add(xtal);
  for (let i = 0; i < 6; i++) { const c = box(THREE, 1, 0.5, 0.6, std(THREE, '#8a6a3c', 0.2, 0.5)); c.position.set((14.5 + (i % 3) * 1.6) * MM, (top + 0.25) * MM, (-4 + Math.floor(i / 3) * 8) * MM); g.add(c); }
  // antenne imprimée en méandre
  const ant = std(THREE, '#e0b25a', 1, 0.28);
  for (let i = 0; i < 6; i++) {
    const x = 19.5 + i * 1.15;
    const seg = box(THREE, 0.45, 0.06, 11, ant); seg.position.set(x * MM, (top + 0.03) * MM, 0); g.add(seg);
    if (i < 5) { const b = box(THREE, 1.6, 0.06, 0.45, ant); b.position.set((x + 0.575) * MM, (top + 0.03) * MM, (i % 2 ? -5.3 : 5.3) * MM); g.add(b); }
  }
  return { group: g, antenna: new THREE.Vector3(22.4 * MM, (top + 0.5) * MM, 0) };
}
function addRemoteParts(deps, board) {
  const { THREE } = deps;
  const t = makeTFT(THREE); t.group.position.set(J6[0] * MM, 0, J6[1] * MM); t.power(1); attachToComp(board, t.group);
  const n = makeNRF(THREE); n.group.position.set(NRF_REMOTE[0] * MM, 0, NRF_REMOTE[1] * MM); attachToComp(board, n.group);
}
function addDongleParts(deps, board) {
  const n = makeNRF(deps.THREE); n.group.position.set(NRF_DONGLE[0] * MM, 0, NRF_DONGLE[1] * MM); n.group.rotation.y = -Math.PI / 2; attachToComp(board, n.group);
}

const EXTRAS = { network_rj45: addRJ45, display_board: addLCD, main_cart: addRemoteParts, receiver_cart: addDongleParts };

function frameObject(THREE, camera, controls, obj, dir = [0.62, 0.78, 0.92], fill = 0.78) {
  const box3 = new THREE.Box3().setFromObject(obj);
  const center = box3.getCenter(new THREE.Vector3());
  const size = box3.getSize(new THREE.Vector3()).length();
  const d = new THREE.Vector3(...dir).normalize();
  const dist = (size * fill) / (2 * Math.tan((camera.fov * Math.PI) / 360));
  camera.position.copy(center).addScaledVector(d, dist);
  camera.near = dist / 50; camera.far = dist * 20; camera.updateProjectionMatrix();
  if (controls) { controls.target.copy(center); controls.update(); } else camera.lookAt(center);
  return { center, dist };
}

function resizeTo(renderer, camera, el) {
  const w = el.clientWidth, h = el.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}

async function buildBoard(deps, base, key, onProgress, withExtras = true, opts = {}) {
  const root = await loadModel(deps, base + key + '.glb', onProgress);
  if (withExtras && EXTRAS[key]) EXTRAS[key](deps, root, opts);
  const styled = styleBoard(deps, root);
  root.userData.layers = styled;
  // un export brut de KiCad n'a pas les groupes de couches créés à l'optimisation
  root.userData.raw = !styled.groups.pcb;
  return root;
}

/* ======================================================================
   Visionneuse interactive
   ====================================================================== */
async function initViewer(el) {
  const base = el.dataset.base || 'img/models/';
  const models = JSON.parse(el.dataset.models);
  const canvas = el.querySelector('canvas');
  const caption = el.querySelector('.pv-caption');
  const tabs = el.querySelector('.pv-tabs');
  const tools = el.querySelector('.pv-tools');

  let deps;
  try { deps = await loadDeps(); } catch (e) { return fail(el); }
  const { THREE, OrbitControls } = deps;
  const { renderer, scene } = makeRenderer(deps, canvas, window.innerWidth < 700 ? 1.5 : 1.75);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.001, 10);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.enablePan = false; controls.enableZoom = false;
  controls.autoRotate = !REDUCED; controls.autoRotateSpeed = 1.1;
  controls.minPolarAngle = 0.05; controls.maxPolarAngle = Math.PI * 0.92;

  let goal = null, dirty = true, busy = 0;
  const invalidate = () => { dirty = true; };
  controls.addEventListener('start', () => { controls.autoRotate = false; goal = null; busy = 1e9; el.classList.add('touched'); });
  controls.addEventListener('end', () => { busy = 60; });
  controls.addEventListener('change', invalidate);

  let current = null, idx = -1, explode = 0, explodeTarget = 0, maskOn = true;
  const OFF = { pcb: 0, copper: 9, mask: 19, silk: 27, comp: 42 };
  // une carte seule ou toutes les cartes d'un assemblage (chacune s'éclate selon sa propre normale)
  const layerSets = () => current.userData.layerSets || [current.userData.layers];
  const setExplode = (v) => layerSets().forEach((S) => { const G = S.groups; for (const k in OFF) if (G[k]) G[k].position.y = OFF[k] * MM * v; });
  // calcule un cadrage et l'atteint en douceur (ou d'un coup si animations réduites)
  function frameTo(dir, fill) {
    const p = camera.position.clone(), t = controls.target.clone();
    const d = dir || p.clone().sub(t).normalize().toArray();
    frameObject(THREE, camera, controls, current, d, fill);
    goal = { p: camera.position.clone(), t: controls.target.clone() };
    if (REDUCED) { goal = null; invalidate(); return; }
    camera.position.copy(p); controls.target.copy(t); controls.update();
  }

  models.forEach((m, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'pv-tab' + (m.src.startsWith('assembly:') ? ' pv-tab-all' : ''); b.textContent = m.label;
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => show(i));
    tabs.appendChild(b);
  });
  if (models.length < 2) tabs.hidden = true;

  const btnMask = tools.querySelector('[data-act="mask"]');
  const btnExplode = tools.querySelector('[data-act="explode"]');
  const btnTop = tools.querySelector('[data-act="top"]');
  const btnReset = tools.querySelector('[data-act="reset"]');
  btnMask.addEventListener('click', () => { maskOn = !maskOn; btnMask.setAttribute('aria-pressed', String(!maskOn)); applyMask(); invalidate(); });
  btnExplode.addEventListener('click', () => {
    if (!current) return;
    explodeTarget = explodeTarget ? 0 : 1; btnExplode.setAttribute('aria-pressed', String(!!explodeTarget));
    setExplode(explodeTarget); frameTo(null, explodeTarget ? 0.95 : 0.78); setExplode(explode);
    if (REDUCED) { explode = explodeTarget; setExplode(explode); }
    invalidate();
  });
  btnTop.addEventListener('click', () => { if (current) { controls.autoRotate = false; frameTo([0, 1, 0.001], 0.72); } });
  btnReset.addEventListener('click', () => { if (current) { frameTo([0.62, 0.78, 0.92], 0.78); controls.autoRotate = !REDUCED; } });

  function applyMask() {
    if (!current) return;
    layerSets().forEach((S) => [...S.layers.mask, ...S.layers.silk].forEach((m) => { m.visible = maskOn; }));
  }

  const cache = {};
  async function show(i) {
    if (i === idx) return;
    idx = i;
    [...tabs.children].forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    const m = models[i];
    caption.textContent = m.caption || '';
    setStatus(el, 'Chargement de la carte…');
    const slow = setTimeout(() => { if (idx === i && !cache[m.src + ':ok']) setStatus(el, MSG.slow); }, SLOW_MS);
    try {
      const onProg = (l, t) => { if (idx === i) setStatus(el, 'Chargement de la carte… ' + (t ? Math.round((l / t) * 100) + ' %' : mo(l))); };
      cache[m.src] ??= m.src.startsWith('assembly:') ? buildAssembly(deps, base, m.src.slice(9), onProg) : buildBoard(deps, base, m.src, onProg);
      const obj = await cache[m.src];
      cache[m.src + ':ok'] = true; clearTimeout(slow);
      if (idx !== i) return;
      if (current) scene.remove(current);
      current = obj; scene.add(obj);
      if (!obj.userData.centered) {
        obj.userData.centered = true;
        obj.position.sub(new THREE.Box3().setFromObject(obj).getCenter(new THREE.Vector3()));
      }
      applyMask();
      setExplode(explodeTarget); explode = explodeTarget; goal = null;
      frameObject(THREE, camera, controls, obj);
      setStatus(el, obj.userData.raw ? MSG.raw : null);
      canvas.setAttribute('aria-label', 'Modèle 3D : ' + m.label + '. Faites glisser pour tourner la carte.');
      invalidate();
    } catch (e) { clearTimeout(slow); fail(el); }
  }

  new ResizeObserver(() => { resizeTo(renderer, camera, canvas); invalidate(); }).observe(canvas);
  resizeTo(renderer, camera, canvas);

  // La boucle s'arrête entièrement hors écran ou onglet caché, et repart à leur retour
  let visible = true, frame = 0, running = false;
  const kick = () => { if (!running && visible && !document.hidden) { running = true; requestAnimationFrame(loop); } };
  new IntersectionObserver((e) => { visible = e[e.length - 1].isIntersecting; if (visible) { invalidate(); kick(); } }).observe(el);
  document.addEventListener('visibilitychange', kick);
  function loop(now) {
    if (!visible || document.hidden) { running = false; return; }
    requestAnimationFrame(loop);
    if (!current) return;
    frame++;
    let moving = false;
    // assemblage : impulsions sur les pistes et la liaison radio, à 30 images par seconde
    const live = current.userData.tick;
    if (live && frame % 2 === 0) live(now);
    if (Math.abs(explodeTarget - explode) > 1e-4) { explode += (explodeTarget - explode) * 0.14; setExplode(explode); moving = true; }
    else if (explode !== explodeTarget) { explode = explodeTarget; setExplode(explode); moving = true; }
    if (goal) {
      camera.position.lerp(goal.p, 0.14); controls.target.lerp(goal.t, 0.14); moving = true;
      if (camera.position.distanceTo(goal.p) < 1e-5) goal = null;
    }
    if (busy > 0 && busy < 1e9) busy--;
    // rotation automatique seule : 30 images par seconde suffisent
    if (!moving && !busy && (controls.autoRotate || live) && frame % 2) return;
    controls.update();
    if (moving || busy || dirty || live) { renderer.render(scene, camera); dirty = false; }
  }
  kick();

  // synchronisation avec des onglets existants de la page (ex. data-module-btn="memory")
  if (el.dataset.sync) {
    const attr = 'data-' + el.dataset.sync + '-btn';
    document.querySelectorAll('[' + attr + ']').forEach((b) => {
      const go = () => { const i = models.findIndex((m) => m.id === b.getAttribute(attr)); if (i >= 0) show(i); };
      b.addEventListener('click', go);
      b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') go(); });
    });
  }

  el.classList.add('ready');
  show(0);
}

function fail(el, text) {
  el.classList.add('no-webgl');
  setStatus(el, text || MSG.fail);
}

/* ======================================================================
   Assemblage du Pico-ordinateur, piloté par le défilement
   Chaque carte fille s'enfiche debout dans son connecteur de la carte mère
   (broches coudées dans un connecteur femelle 1×8), pendant que la piste
   du bus SPI s'allume depuis le microcontrôleur.
   ====================================================================== */
// Connecteurs femelles 1×8 de la carte mère : centre du haut (mm, repère KiCad exporté)
const SOCKETS = {
  memory_board: [-18.85, 10.1, 24.25],        // J11 « MEMORY »
  display_board: [39.55, 10.1, 20.95],        // J10 « ECRAN »
  network_rj45: [-6.6, 10.1, -36.35],         // J9  « RESEAU »
  network_board_RNDIS: [39.85, 10.1, -3.55],  // J8
};
// Extrémité des broches coudées des cartes filles (mm) et direction des broches
const HEADERS = {
  memory_board: { tip: [-20.7, 3.6, -1.85], dir: [-1, 0, 0] },
  display_board: { tip: [43.2, 3.6, 8.0], dir: [1, 0, 0] },
  network_rj45: { tip: [50.4, 3.6, 0.3], dir: [1, 0, 0] },
  network_board_RNDIS: { tip: [44.5, 3.6, -0.25], dir: [1, 0, 0] },
};
// Côté composants une fois la carte debout
const FACES = { memory_board: [1, 0, 0], display_board: [1, 0, 0], network_rj45: [0, 0, 1] };
// Hauteur au-dessus de la pointe des broches et largeur de chaque carte debout (mm)
const STAND = { memory_board: [33, 33], display_board: [78, 70], network_rj45: [93, 32] };
// Pistes du bus SPI, du microcontrôleur U1 vers chaque connecteur (x, z en mm), sans croisement
const TRACES = {
  memory_board: [[-19, -6], [-19, 8], [-18.85, 13.6]],
  display_board: [[-11.7, -7], [31, -7], [31, 20.95], [36.6, 20.95]],
  network_rj45: [[-14, -18], [-14, -29], [-6.6, -29], [-6.6, -33.4]],
  network_board_RNDIS: [[-11.7, -9], [34, -9], [34, -3.55], [36.9, -3.55]],
};
const INSERT = 5.5; // profondeur d'enfoncement des broches dans le connecteur (mm)
// J8 et J10 sont alignés à 24 mm : une fois l'écran debout dans J10, il recouvre J8.
// La carte réseau USB se pose donc à côté de la carte mère et se raccorde à J8 par une nappe.
const RIBBON_KID = 'network_board_RNDIS';
const RIB_TIP_X = 71; // extrémité des broches de la carte réseau USB, posée à plat (mm)
const KIDS = ['memory_board', 'display_board', 'network_rj45', 'network_board_RNDIS'];

/* ---------- Placement commun à l'animation et à la vue « Assemblage complet » ---------- */
const v3 = (THREE, a) => new THREE.Vector3(...a).multiplyScalar(MM);
// carte fille debout : broches vers le bas, côté composants vers FACES[key], pointe des broches dans le connecteur
function placeStanding(THREE, holder, key) {
  const h = HEADERS[key];
  const d = new THREE.Vector3(...h.dir), n = new THREE.Vector3(0, 1, 0), down = new THREE.Vector3(0, -1, 0), face = new THREE.Vector3(...FACES[key]);
  const src = new THREE.Matrix4().makeBasis(d, n, d.clone().cross(n));
  const dst = new THREE.Matrix4().makeBasis(down, face, down.clone().cross(face));
  holder.quaternion.setFromRotationMatrix(dst.multiply(src.transpose()));
  const tip = v3(THREE, [SOCKETS[key][0], SOCKETS[key][1] - INSERT, SOCKETS[key][2]]);
  holder.position.copy(tip).sub(v3(THREE, h.tip).applyQuaternion(holder.quaternion));
}
// carte réseau USB : à plat à droite de la carte mère, broches tournées vers elle
function placeFlat(THREE, holder, key) {
  holder.rotation.set(0, Math.PI, 0);
  holder.updateMatrixWorld(true);
  const tipW = v3(THREE, HEADERS[key].tip).applyQuaternion(holder.quaternion);
  holder.position.set(RIB_TIP_X * MM - tipW.x, 0, SOCKETS[key][2] * MM - tipW.z);
}
const traceMaterial = (THREE) => new THREE.MeshStandardMaterial({ color: '#f0c07a', emissive: '#e09a4a', emissiveIntensity: 1.1, metalness: 0.5, roughness: 0.35, transparent: true });
// piste du bus SPI sur la carte mère, du microcontrôleur U1 au connecteur de la carte
function makeTrace(THREE, key) {
  const pts = TRACES[key].map(([x, z]) => v3(THREE, [x, 1.78, z]));
  const path = new THREE.CurvePath();
  for (let i = 0; i < pts.length - 1; i++) path.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
  const geo = new THREE.TubeGeometry(path, 160, 0.00042, 5, false);
  return { mesh: new THREE.Mesh(geo, traceMaterial(THREE)), path, total: geo.index.count };
}
// nappe 8 fils : bande plate balayée le long d'une courbe, fil n°1 rouge
function ribbonTexture(THREE) {
  const cv = document.createElement('canvas'); cv.width = 4; cv.height = 64;
  const c = cv.getContext('2d');
  for (let i = 0; i < 8; i++) { c.fillStyle = i === 0 ? '#b8322a' : (i % 2 ? '#9a9fa6' : '#b4b8be'); c.fillRect(0, i * 8, 4, 8); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(0, i * 8 + 7, 4, 1); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function ribbonGeometry(THREE, curve, width, n) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const p = curve.getPointAt(i / n);
    pos.push(p.x, p.y, p.z - width / 2, p.x, p.y, p.z + width / 2);
    uv.push(i / n, 0, i / n, 1);
    if (i < n) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// nappe entre J8 et la carte réseau USB posée à plat, avec ses deux connecteurs
function makeRibbon(THREE, key) {
  const z = SOCKETS[key][2];
  const plugMat = new THREE.MeshStandardMaterial({ color: '#16171a', roughness: 0.7, transparent: true });
  const plugA = new THREE.Mesh(new THREE.BoxGeometry(5.6 * MM, 2.6 * MM, 21 * MM), plugMat);
  plugA.position.copy(v3(THREE, [SOCKETS[key][0], 10.1 + 1.3, z]));
  const plugB = new THREE.Mesh(new THREE.BoxGeometry(5 * MM, 3.6 * MM, 21 * MM), plugMat.clone());
  plugB.position.copy(v3(THREE, [RIB_TIP_X - 2.4, 3.6, z]));
  const curve = new THREE.CatmullRomCurve3([[42.6, 11.3], [49, 12.3], [57, 10.6], [63.5, 6.2], [RIB_TIP_X - 4.9, 3.6]].map(([x, y]) => v3(THREE, [x, y, z])));
  const geo = ribbonGeometry(THREE, curve, 20.3 * MM, 120);
  const ribbon = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: ribbonTexture(THREE), roughness: 0.55, metalness: 0.05, side: THREE.DoubleSide }));
  return { plugA, plugB, plugMat, curve, geo, ribbon, total: geo.index.count };
}

/* ---------- Vue « Assemblage complet » de la visionneuse : l'état final des animations, à faire tourner ---------- */
async function buildAssembly(deps, base, kind, onProgress) {
  const { THREE } = deps;
  const g = new THREE.Group();
  const keys = kind === 'pico' ? ['System_board', ...KIDS] : ['main_cart', 'receiver_cart'];
  const prog = keys.map(() => [0, 0]);
  const report = () => { if (onProgress) onProgress(prog.reduce((a, p) => a + p[0], 0), prog.reduce((a, p) => a + p[1], 0)); };
  const boards = await Promise.all(keys.map((k, i) => buildBoard(deps, base, k, (l, t) => { prog[i] = [l, t]; report(); }, true, { upright: true })));
  const pulses = [];
  const dot = (r, color) => new THREE.Mesh(new THREE.SphereGeometry(r, 12, 12), new THREE.MeshBasicMaterial({ color }));
  if (kind === 'pico') {
    g.add(boards[0]);
    KIDS.forEach((key, j) => {
      const holder = new THREE.Group();
      holder.add(boards[j + 1]);
      if (key === RIBBON_KID) { placeFlat(THREE, holder, key); const r = makeRibbon(THREE, key); g.add(r.plugA, r.plugB, r.ribbon); }
      else placeStanding(THREE, holder, key);
      g.add(holder);
      const tr = makeTrace(THREE, key);
      const p = dot(0.0011, '#fff3d6');
      g.add(tr.mesh, p);
      pulses.push({ mesh: p, curve: tr.path, period: 1500, offset: j * 0.31 });
    });
  } else {
    const [remote, dongle] = boards;
    dongle.position.copy(v3(THREE, DONGLE_AT));
    g.add(remote, dongle);
    // antennes des deux modules radio (voir makeNRF), reliées par l'arc de la liaison 2,4 GHz
    const a0 = v3(THREE, [DONGLE_AT[0] + NRF_DONGLE[0], 14.3, DONGLE_AT[2] + NRF_DONGLE[1] + 22.4]);
    const a1 = v3(THREE, [NRF_REMOTE[0] + 22.4, 14.3, NRF_REMOTE[1]]);
    const mid = a0.clone().lerp(a1, 0.5); mid.y += 0.075;
    const curve = new THREE.CatmullRomCurve3([a0, mid, a1]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 90, 0.00095, 6, false), new THREE.MeshBasicMaterial({ color: '#8fd8f5', transparent: true, opacity: 0.7, depthWrite: false })));
    for (let k = 0; k < 3; k++) { const p = dot(0.0024, '#e6f7ff'); g.add(p); pulses.push({ mesh: p, curve, period: 1700, offset: k / 3 }); }
  }
  g.userData.layerSets = boards.map((b) => b.userData.layers);
  g.userData.raw = boards.some((b) => b.userData.raw);
  if (REDUCED) pulses.forEach((p) => { p.mesh.visible = false; });
  else g.userData.tick = (time) => pulses.forEach((p) => p.curve.getPointAt(((time / p.period) + p.offset) % 1, p.mesh.position));
  return g;
}

async function initScene(el) {
  const canvas = el.querySelector('canvas');
  const steps = [...el.querySelectorAll('.scene-step')];
  const base = el.dataset.base || 'img/models/';

  let deps;
  try { deps = await loadDeps(); } catch (e) { return fail(el); }
  const { THREE } = deps;
  const { renderer, scene } = makeRenderer(deps, canvas, window.innerWidth < 700 ? 1.25 : 1.5);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.001, 20);
  let dirty = true;
  const invalidate = () => { dirty = true; };
  new ResizeObserver(() => { resizeTo(renderer, camera, canvas); invalidate(); }).observe(canvas);
  resizeTo(renderer, camera, canvas);

  // Cadrages fixes, calculés à partir des constantes : ils ne dépendent pas de l'ordre d'arrivée des fichiers
  const V = (a) => new THREE.Vector3(...a).multiplyScalar(MM);
  const motherCenter = new THREE.Vector3(-0.0075, 0.001, -0.0002);
  const motherSize = 0.17;
  const tipY = (k) => SOCKETS[k][1] - INSERT;
  const standCenter = (k) => V([SOCKETS[k][0], tipY(k) + STAND[k][0] * 0.48, SOCKETS[k][2]]);
  const allBox = new THREE.Box3(new THREE.Vector3(-0.064, -0.008, -0.06), new THREE.Vector3(0.049, 0.012, 0.06));
  allBox.expandByPoint(V([RIB_TIP_X + 96, 12, -28])); allBox.expandByPoint(V([RIB_TIP_X, 0, 21]));
  KIDS.forEach((k) => {
    if (k === RIBBON_KID) return;
    const [x, , z] = SOCKETS[k], [h, w] = STAND[k], f = FACES[k];
    const half = f[0] ? [9, w / 2] : [w / 2, 9];
    allBox.expandByPoint(V([x - half[0], tipY(k) + h, z - half[1]]));
    allBox.expandByPoint(V([x + half[0], tipY(k), z + half[1]]));
  });
  const shot = (k, d, f) => ({ t: standCenter(k), d, s: Math.max(...STAND[k]) * MM * f });
  const shots = [
    { t: motherCenter, d: [0.55, 0.95, 0.75], s: motherSize * 1.25 },   // 0 intro
    { t: motherCenter, d: [0.35, 0.8, 0.55], s: motherSize * 0.95 },     // 1 carte mère
    shot('memory_board', [0.9, 0.62, 0.55], 2.5),                        // 2 mémoire
    shot('display_board', [0.95, 0.42, 0.4], 1.7),                       // 3 écran
    shot('network_rj45', [-0.42, 0.78, 0.9], 1.35),                      // 4 Ethernet
    { t: V([(SOCKETS[RIBBON_KID][0] + RIB_TIP_X + 48) / 2, 6, -3.55]), d: [0.3, 0.95, 0.78], s: 0.16 }, // 5 réseau USB et sa nappe
    { t: allBox.getCenter(new THREE.Vector3()), d: [0.7, 0.62, 0.95], s: allBox.getSize(new THREE.Vector3()).length() * 0.9 }, // 6 ensemble
  ];
  const APPEAR = [2, 3, 4, 5]; // étape à laquelle chaque carte fille s'enfiche

  // Chargement : la carte mère d'abord, les cartes filles ensuite, chacune affichée dès qu'elle est prête
  const keys = ['System_board', ...KIDS];
  const prog = keys.map(() => [0, 0]);
  let motherReady = false;
  const report = () => {
    if (motherReady) return;
    const l = prog.reduce((a, p) => a + p[0], 0), t = prog.reduce((a, p) => a + p[1], 0);
    setStatus(el, 'Chargement des cartes 3D… ' + (t ? Math.round((l / t) * 100) + ' %' : mo(l)));
  };
  report();
  const slow = setTimeout(() => { if (!motherReady) setStatus(el, MSG.slow); }, SLOW_MS);

  const kids = [];
  buildBoard(deps, base, 'System_board', (l, t) => { prog[0] = [l, t]; report(); }).then((mother) => {
    motherReady = true; clearTimeout(slow);
    scene.add(mother);
    setStatus(el, mother.userData.raw ? MSG.raw : null);
    el.classList.add('ready');
    invalidate();
    (async () => {
      for (let j = 0; j < KIDS.length; j++) {
        try {
          const board = await buildBoard(deps, base, KIDS[j], (l, t) => { prog[j + 1] = [l, t]; }, true, { upright: true });
          kids[j] = makeKid(board, KIDS[j]);
          if (board.userData.raw) setStatus(el, MSG.raw);
          invalidate();
        } catch (e) { /* une carte fille manquante n'empêche pas les autres */ }
      }
    })();
  }).catch(() => { clearTimeout(slow); fail(el); });

  function fadeMats(mats, op) {
    mats.forEach((m) => {
      m.opacity = (m.userData.baseOpacity ?? 1) * op;
      m.transparent = op < 0.999 || m.userData.baseTransparent;
      m.depthWrite = op > 0.999 && !m.userData.baseTransparent;
    });
  }
  const collectMats = (board) => {
    const mats = [];
    board.traverse((o) => { if (o.isMesh) { o.material.userData.baseOpacity = o.material.opacity; o.material.userData.baseTransparent = o.material.transparent; mats.push(o.material); } });
    return mats;
  };
  // carte réseau USB : posée à plat à droite de la carte mère, nappe vers J8
  function makeRibbonKid(board, key) {
    const holder = new THREE.Group();
    holder.add(board);
    placeFlat(THREE, holder, key);
    const { plugA, plugB, plugMat, curve, geo, ribbon, total } = makeRibbon(THREE, key);
    geo.setDrawRange(0, 0);
    const flashMat = new THREE.MeshBasicMaterial({ color: '#fff1d2', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const flash = new THREE.Mesh(new THREE.BoxGeometry(7 * MM, 0.6 * MM, 23 * MM), flashMat);
    flash.position.copy(V([SOCKETS[key][0], 13, SOCKETS[key][2]]));
    const pulse = new THREE.Mesh(new THREE.SphereGeometry(0.0011, 10, 10), new THREE.MeshBasicMaterial({ color: '#fff3d6' }));
    const tr = makeTrace(THREE, key);
    const trace = tr.mesh, tgeo = trace.geometry, ttotal = tr.total;
    tgeo.setDrawRange(0, 0);
    scene.add(holder, plugA, plugB, ribbon, flash, pulse, trace);
    const mats = collectMats(board);
    const rest = holder.position.clone();
    const st = { a: -1, plugged: false, flashT: -1e9 };
    return {
      update(a, time, j) {
        if (a !== st.a) {
          st.a = a;
          const arrive = smooth(clamp01(a / 0.5));
          holder.visible = arrive > 0.001;
          holder.position.copy(rest); holder.position.x += (1 - arrive) * 0.05;
          fadeMats(mats, arrive);
          const pa = smooth(clamp01((a - 0.3) / 0.25));
          plugA.visible = pa > 0.001; plugA.position.y = (10.1 + 1.3 + (1 - pa) * 9) * MM; plugMat.opacity = pa;
          const tb = smooth(clamp01((a - 0.1) / 0.45));
          trace.visible = tb > 0.001;
          tgeo.setDrawRange(0, Math.floor((ttotal * tb) / 3) * 3);
          trace.material.opacity = Math.min(1, tb * 1.6);
          const b = smooth(clamp01((a - 0.45) / 0.45));
          ribbon.visible = b > 0.001;
          geo.setDrawRange(0, Math.floor((total * b) / 6) * 6);
          plugB.visible = b > 0.97;
        }
        let busy = false;
        const plugged = a >= 0.99;
        if (plugged && !st.plugged && !REDUCED) st.flashT = time;
        st.plugged = plugged;
        const fl = Math.max(0, 1 - (time - st.flashT) / 700);
        flash.material.opacity = fl * 0.9; flash.visible = fl > 0;
        if (fl > 0) busy = true;
        pulse.visible = plugged && !REDUCED;
        if (pulse.visible) { busy = true; curve.getPointAt((time / 1500 + j * 0.31) % 1, pulse.position); pulse.position.y += 0.0007; }
        return busy;
      },
    };
  }

  function makeKid(board, key) {
    if (key === RIBBON_KID) return makeRibbonKid(board, key);
    const holder = new THREE.Group();
    holder.add(board);
    placeStanding(THREE, holder, key);
    const tr = makeTrace(THREE, key);
    const tube = tr.mesh, path = tr.path;
    tube.geometry.setDrawRange(0, 0);
    // éclair au moment où les broches entrent dans le connecteur
    const flashMat = new THREE.MeshBasicMaterial({ color: '#fff1d2', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const along = FACES[key][0] ? [5.6, 0.6, 21] : [21, 0.6, 5.6];
    const flash = new THREE.Mesh(new THREE.BoxGeometry(...along.map((v) => v * MM)), flashMat);
    flash.position.copy(V(SOCKETS[key])).add(new THREE.Vector3(0, 0.0004, 0));
    const pulse = new THREE.Mesh(new THREE.SphereGeometry(0.0011, 10, 10), new THREE.MeshBasicMaterial({ color: '#fff3d6' }));
    scene.add(holder, tube, flash, pulse);
    const mats = collectMats(board);
    const k = { holder, restPos: holder.position.clone(), path, tube, flash, pulse, mats, total: tr.total, a: -1, plugged: false, flashT: -1e9 };
    k.update = (a, time, j) => updateStanding(k, a, time, j);
    return k;
  }

  const smooth = (x) => x * x * (3 - 2 * x);
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const easeOut = (x) => 1 - (1 - x) ** 3;
  const tmp = new THREE.Vector3(), p0 = new THREE.Vector3(), g0 = new THREE.Vector3(), p1 = new THREE.Vector3(), g1 = new THREE.Vector3();

  // carte debout : approche au-dessus du connecteur, enfoncement, éclair puis impulsions sur la piste
  function updateStanding(k, a, time, j) {
    let busy = false;
    // 0 → 0,85 : la carte descend au-dessus de son connecteur ; 0,85 → 1 : les broches s'enfoncent
    const drop = a < 0.85 ? 0.012 + (1 - easeOut(a / 0.85)) * 0.07 : 0.012 * (1 - smooth((a - 0.85) / 0.15));
    const op = clamp01(a / 0.3);
    if (a !== k.a) {
      k.a = a;
      k.holder.visible = op > 0.001;
      k.holder.position.copy(k.restPos); k.holder.position.y += drop;
      k.mats.forEach((m) => {
        m.opacity = (m.userData.baseOpacity ?? 1) * op;
        m.transparent = op < 0.999 || m.userData.baseTransparent;
        m.depthWrite = op > 0.999 && !m.userData.baseTransparent;
      });
    }
    const b = smooth(clamp01((a - 0.1) / 0.75));
    k.tube.visible = b > 0.001;
    k.tube.geometry.setDrawRange(0, Math.floor((k.total * b) / 3) * 3);
    k.tube.material.opacity = Math.min(1, b * 1.6);
    const plugged = a >= 0.99;
    if (plugged && !k.plugged && !REDUCED) k.flashT = time;
    k.plugged = plugged;
    const fl = Math.max(0, 1 - (time - k.flashT) / 700);
    k.flash.material.opacity = fl * 0.9;
    k.flash.visible = fl > 0;
    if (fl > 0) busy = true;
    k.pulse.visible = plugged && !REDUCED;
    if (k.pulse.visible) { busy = true; k.path.getPointAt((time / 1500 + j * 0.31) % 1, k.pulse.position); }
    return busy;
  }

  function shotPose(i, outPos, outTgt) {
    const s = shots[Math.max(0, Math.min(shots.length - 1, i))];
    const dir = tmp.set(...s.d).normalize();
    const dist = s.s / (2 * Math.tan((camera.fov * Math.PI) / 360));
    const aspectFix = camera.aspect < 1 ? 1 / Math.max(camera.aspect, 0.55) : 1;
    outTgt.copy(s.t);
    outPos.copy(s.t).addScaledVector(dir, dist * aspectFix * 0.86);
  }

  function scrollProgress() {
    const vh = window.innerHeight;
    let f = 0;
    for (let i = 1; i < steps.length; i++) f += clamp01((vh * 0.8 - steps[i].getBoundingClientRect().top) / (vh * 0.55));
    return f;
  }

  function apply(f, time) {
    const i = Math.floor(f), t = smooth(f - i);
    shotPose(i, p0, g0); shotPose(i + 1, p1, g1);
    camera.position.copy(p0).lerp(p1, t);
    const target = g0.lerp(g1, t);
    const dd = camera.position.distanceTo(target);
    camera.near = dd / 60; camera.far = dd * 30; camera.updateProjectionMatrix(); camera.lookAt(target);

    let busy = false;
    kids.forEach((k, j) => { if (k && k.update(clamp01(f - (APPEAR[j] - 1)), time, j)) busy = true; });
    return busy;
  }

  let fShown = -1, visible = true, frame = 0, kidsSeen = 0, running = false;
  const kick = () => { if (!running && visible && !document.hidden) { running = true; lastNow = performance.now(); requestAnimationFrame(loop); } };
  new IntersectionObserver((e) => { visible = e[e.length - 1].isIntersecting; if (visible) { invalidate(); kick(); } }, { rootMargin: '100px' }).observe(el);
  document.addEventListener('visibilitychange', kick);
  const t0 = performance.now();
  let pulsing = false, lastNow = performance.now();
  function loop(now) {
    if (!visible || document.hidden) { running = false; return; }
    requestAnimationFrame(loop);
    if (!motherReady) return;
    frame++;
    const target = scrollProgress();
    const moving = Math.abs(target - fShown) > 1e-3;
    // rattrapage du défilement en ~0,15 s, quelle que soit la fréquence d'images de l'appareil
    const k = 1 - Math.exp(-Math.min(100, now - lastNow) / 150); lastNow = now;
    fShown = REDUCED || fShown < 0 ? target : fShown + (target - fShown) * k;
    const nKids = kids.filter(Boolean).length;
    if (nKids !== kidsSeen) { kidsSeen = nKids; dirty = true; }
    // au repos : on ne redessine que si quelque chose bouge (impulsions à 30 i/s)
    if (!moving && !dirty && !(pulsing && frame % 2 === 0)) return;
    pulsing = apply(fShown, now - t0);
    steps.forEach((s, k) => s.classList.toggle('is-active', k === Math.round(target)));
    renderer.render(scene, camera);
    dirty = false;
  }
  kick();
}

/* ======================================================================
   Assemblage d'HaptiPointer, piloté par le défilement
   L'écran et le module radio s'enfichent sur la télécommande, le dongle arrive,
   puis la liaison radio s'établit : à chaque trame reçue, la télécommande vibre.
   ====================================================================== */
const DONGLE_AT = [128, 0, -18]; // position du dongle dans la scène (mm)
async function initHapti(el) {
  const canvas = el.querySelector('canvas');
  const steps = [...el.querySelectorAll('.scene-step')];
  const base = el.dataset.base || '../img/models/';
  let deps;
  try { deps = await loadDeps(); } catch (e) { return fail(el); }
  const { THREE } = deps;
  const { renderer, scene } = makeRenderer(deps, canvas, window.innerWidth < 700 ? 1.25 : 1.5);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.001, 20);
  let dirty = true;
  const invalidate = () => { dirty = true; };
  new ResizeObserver(() => { resizeTo(renderer, camera, canvas); invalidate(); }).observe(canvas);
  resizeTo(renderer, camera, canvas);

  const V = (a) => new THREE.Vector3(...a).multiplyScalar(MM);
  const D = V(DONGLE_AT);
  const shots = [
    { t: V([6, 0, 0]), d: [0.45, 0.95, 0.72], s: 0.15 },                         // 0 intro
    { t: V([-14, 2, -6]), d: [0.35, 0.95, 0.62], s: 0.07 },                      // 1 télécommande
    { t: V([-12.4, 14, -25.7]), d: [0.12, 1, 0.5], s: 0.064 },                   // 2 écran
    { t: V([10.5, 13, 16.95]), d: [0.62, 0.85, 0.7], s: 0.058 },                 // 3 module radio
    { t: D.clone().add(V([4, 4, 2])), d: [0.42, 0.95, 0.72], s: 0.125 },         // 4 dongle
    { t: V([(6 + DONGLE_AT[0] + 7) / 2, 12, -8]), d: [0.12, 0.95, 0.78], s: 0.3 }, // 5 liaison
  ];

  setStatus(el, 'Chargement des cartes 3D…');
  let remote = null, dongle = null, tft = null, nrfR = null, nrfD = null, link = null;
  const mats = (obj) => { const m = []; obj.traverse((o) => { if (o.isMesh) { o.material.userData.baseOpacity = o.material.opacity; o.material.userData.baseTransparent = o.material.transparent; m.push(o.material); } }); return m; };
  const fade = (list, op) => list.forEach((m) => {
    m.opacity = (m.userData.baseOpacity ?? 1) * op;
    m.transparent = op < 0.999 || m.userData.baseTransparent;
    m.depthWrite = op > 0.999 && !m.userData.baseTransparent;
  });
  try {
    const board = await buildBoard(deps, base, 'main_cart', (l, t) => setStatus(el, 'Chargement des cartes 3D… ' + (t ? Math.round((l / t) * 100) + ' %' : mo(l))), false);
    remote = new THREE.Group(); remote.add(board); scene.add(remote);
    tft = makeTFT(THREE); tft.group.position.set(J6[0] * MM, 0, J6[1] * MM); remote.add(tft.group);
    tft.rest = tft.group.position.clone(); tft.mats = mats(tft.group);
    nrfR = makeNRF(THREE); nrfR.group.position.set(NRF_REMOTE[0] * MM, 0, NRF_REMOTE[1] * MM); remote.add(nrfR.group);
    nrfR.rest = nrfR.group.position.clone(); nrfR.mats = mats(nrfR.group);
    setStatus(el, board.userData.raw ? MSG.raw : null);
    el.classList.add('ready');
    invalidate();
  } catch (e) { return fail(el); }
  buildBoard(deps, base, 'receiver_cart', null, false).then((board) => {
    dongle = new THREE.Group(); dongle.add(board); dongle.position.copy(D); scene.add(dongle);
    dongle.rest = dongle.position.clone(); dongle.mats = mats(board);
    nrfD = makeNRF(THREE); nrfD.group.position.set(NRF_DONGLE[0] * MM, 0, NRF_DONGLE[1] * MM); nrfD.group.rotation.y = -Math.PI / 2; dongle.add(nrfD.group);
    nrfD.rest = nrfD.group.position.clone(); nrfD.mats = mats(nrfD.group);
    // liaison radio : arc entre les deux antennes
    remote.updateMatrixWorld(true); dongle.updateMatrixWorld(true);
    const a0 = nrfD.antenna.clone().applyMatrix4(nrfD.group.matrixWorld);
    const a1 = nrfR.antenna.clone().applyMatrix4(nrfR.group.matrixWorld);
    const mid = a0.clone().lerp(a1, 0.5); mid.y += 0.075;
    const curve = new THREE.CatmullRomCurve3([a0, mid, a1]);
    const geo = new THREE.TubeGeometry(curve, 90, 0.00095, 6, false);
    const tube = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#8fd8f5', transparent: true, opacity: 0.7, depthWrite: false }));
    geo.setDrawRange(0, 0);
    const pulses = [0, 1, 2].map(() => new THREE.Mesh(new THREE.SphereGeometry(0.0024, 12, 12), new THREE.MeshBasicMaterial({ color: '#e6f7ff' })));
    scene.add(tube, ...pulses);
    link = { curve, tube, pulses, total: geo.index.count, hits: 0 };
    invalidate();
  }).catch(() => { /* sans dongle, la télécommande reste visible */ });

  const smooth = (x) => x * x * (3 - 2 * x);
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const easeOut = (x) => 1 - (1 - x) ** 3;
  const tmp = new THREE.Vector3(), p0 = new THREE.Vector3(), g0 = new THREE.Vector3(), p1 = new THREE.Vector3(), g1 = new THREE.Vector3();
  function shotPose(i, outPos, outTgt) {
    const s = shots[Math.max(0, Math.min(shots.length - 1, i))];
    const dir = tmp.set(...s.d).normalize();
    const dist = s.s / (2 * Math.tan((camera.fov * Math.PI) / 360));
    const aspectFix = camera.aspect < 1 ? 1 / Math.max(camera.aspect, 0.55) : 1;
    outTgt.copy(s.t);
    outPos.copy(s.t).addScaledVector(dir, dist * aspectFix * 0.86);
  }
  function scrollProgress() {
    const vh = window.innerHeight;
    let f = 0;
    for (let i = 1; i < steps.length; i++) f += clamp01((vh * 0.8 - steps[i].getBoundingClientRect().top) / (vh * 0.55));
    return f;
  }
  // un module qui descend puis s'enfiche : 0 → 0,85 approche, 0,85 → 1 enfoncement
  const plug = (part, a, high = 0.05) => {
    const drop = a < 0.85 ? 0.008 + (1 - easeOut(a / 0.85)) * high : 0.008 * (1 - smooth((a - 0.85) / 0.15));
    part.group.visible = a > 0.001;
    part.group.position.copy(part.rest); part.group.position.y += drop;
    fade(part.mats, clamp01(a / 0.3));
  };
  let powerT = -1e9, wasOn = false, lastHit = -1e9;
  function apply(f, time) {
    const i = Math.floor(f), t = smooth(f - i);
    shotPose(i, p0, g0); shotPose(i + 1, p1, g1);
    camera.position.copy(p0).lerp(p1, t);
    const target = g0.lerp(g1, t);
    const dd = camera.position.distanceTo(target);
    camera.near = dd / 60; camera.far = dd * 30; camera.updateProjectionMatrix(); camera.lookAt(target);
    let busy = false;
    const aT = clamp01(f - 1), aN = clamp01(f - 2), aD = clamp01(f - 3), aL = clamp01(f - 4);
    if (tft) {
      plug(tft, aT, 0.055);
      const on = aT >= 0.99;
      if (on && !wasOn) powerT = REDUCED ? time - 1000 : time;
      wasOn = on;
      const p = on ? clamp01((time - powerT) / 450) : 0;
      tft.power(p);
      if (on && p < 1) busy = true;
    }
    if (nrfR) plug(nrfR, aN, 0.05);
    if (dongle) {
      const arrive = smooth(clamp01(aD / 0.55));
      dongle.visible = arrive > 0.001;
      dongle.position.copy(dongle.rest); dongle.position.x += (1 - arrive) * 0.06;
      fade(dongle.mats, arrive);
      plug(nrfD, clamp01((aD - 0.45) / 0.55), 0.045);
    }
    if (remote) remote.position.set(0, 0, 0);
    if (link) {
      const b = smooth(clamp01(aL / 0.6));
      link.tube.visible = b > 0.001;
      link.tube.geometry.setDrawRange(0, Math.floor((link.total * b) / 3) * 3);
      const live = aL >= 0.99 && !REDUCED;
      link.pulses.forEach((p, k) => {
        p.visible = live;
        if (live) link.curve.getPointAt(((time / 1700) + k / 3) % 1, p.position);
      });
      if (live) {
        busy = true;
        // une trame arrive à la télécommande toutes les 1,7 s / 3 : elle vibre et passe à la diapositive suivante
        const hit = Math.floor(time / (1700 / 3));
        if (hit !== link.hits) { link.hits = hit; lastHit = time; if (tft) tft.setSlide(4 + (hit % 9)); }
        const shake = Math.max(0, 1 - (time - lastHit) / 220);
        if (remote && shake > 0) remote.position.set(Math.sin(time * 0.9) * 0.0006 * shake, 0, Math.cos(time * 1.3) * 0.0006 * shake);
      }
    }
    return busy;
  }

  let fShown = -1, visible = true, frame = 0, running = false, pulsing = false;
  const kick = () => { if (!running && visible && !document.hidden) { running = true; lastNow = performance.now(); requestAnimationFrame(loop); } };
  new IntersectionObserver((e) => { visible = e[e.length - 1].isIntersecting; if (visible) { invalidate(); kick(); } }, { rootMargin: '100px' }).observe(el);
  document.addEventListener('visibilitychange', kick);
  const t0 = performance.now();
  let seen = 0, lastNow = performance.now();
  function loop(now) {
    if (!visible || document.hidden) { running = false; return; }
    requestAnimationFrame(loop);
    frame++;
    const target = scrollProgress();
    const moving = Math.abs(target - fShown) > 1e-3;
    // rattrapage du défilement en ~0,15 s, quelle que soit la fréquence d'images de l'appareil
    const k = 1 - Math.exp(-Math.min(100, now - lastNow) / 150); lastNow = now;
    fShown = REDUCED || fShown < 0 ? target : fShown + (target - fShown) * k;
    const n = (dongle ? 1 : 0) + (link ? 1 : 0);
    if (n !== seen) { seen = n; dirty = true; }
    if (!moving && !dirty && !(pulsing && frame % 2 === 0)) return;
    pulsing = apply(fShown, now - t0);
    steps.forEach((s, k) => s.classList.toggle('is-active', k === Math.round(target)));
    renderer.render(scene, camera);
    dirty = false;
  }
  kick();
}

/* ---------- Démarrage à l'approche de l'écran ---------- */
function bindSkip() {
  document.querySelectorAll('[data-skip-assembly]').forEach((b) => b.addEventListener('click', () => {
    const steps = b.closest('.scrolly') && b.closest('.scrolly').querySelectorAll('.scene-step');
    if (steps && steps.length) steps[steps.length - 1].scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'start' });
  }));
}
function boot() {
  bindSkip();
  const targets = [...document.querySelectorAll('[data-pcb-viewer], [data-pcb-scene], [data-hapti-scene]')];
  if (!targets.length) return;
  if (location.protocol === 'file:') { targets.forEach((el) => fail(el, MSG.file)); return; }
  if (!webglAvailable()) { targets.forEach((el) => fail(el)); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      (e.target.hasAttribute('data-pcb-scene') ? initScene : e.target.hasAttribute('data-hapti-scene') ? initHapti : initViewer)(e.target);
    });
  }, { rootMargin: '500px 0px' });
  targets.forEach((t) => io.observe(t));
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

/*
  Logo 3D de balletfit que acompaña el scroll.
  Un solo objeto en un lienzo fijo: grande en la portada y, al bajar, se encoge, gira
  una vuelta completa y se acomoda en el espacio libre de cada sección (llega de frente).
  Se compila con tools/build_logo3d.sh a assets/js/logo3d.js (three.js va dentro).
*/
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

const MODEL = "assets/3d/figura.glb?v=1";
const INK = "#2d2d2e", MAUVE = "#af909f";

// Pose por sección: x, y = centro del logo en fracción de la pantalla; h = alto del logo
// en fracción del alto de la pantalla; ry = giro de reposo (radianes). y > 1 = fuera, abajo.
const WIDE = {
  // Portada: aparece justo donde termina la intro (el mismo muñeco plano), con las letras gigantes detrás
  inicio:          { mark: true, ry: 0 },
  "inicio>":       { mark: true, ry: 0 },
  metodo:          { x: 0.82, y: 0.52, h: 0.52, ry: -0.42 },  // a un lado de las disciplinas, como la piedra de daiki
  andy:            { x: 0.92, y: 0.15, h: 0.17, ry: -0.3 },   // chiquito en la esquina mientras se lee la frase y corre la galería
  andyGal:         { x: 0.92, y: -0.3, h: 0.17, ry: -0.3 },   // se esconde arriba mientras corren las fotos
  "andyGal>":      { x: 0.92, y: -0.3, h: 0.17, ry: -0.3 },
  andyMore:        { x: 0.92, y: 0.15, h: 0.17, ry: 0.3 },
  clases:          { x: 0.52, y: 0.30, h: 0.38, ry: 0.2 },    // al centro, entre el título y las clases
  planes:          { x: 0.87, y: 0.19, h: 0.2, ry: -0.3 },
  "planes>":       { x: 0.13, y: 0.19, h: 0.2, ry: 0.3 },     // mientras Planes corre de lado, el logo lo acompaña
  "como-funciona": { x: 0.82, y: 0.22, h: 0.30, ry: -0.3 },
  agendar:         { x: 0.21, y: 0.66, h: 0.36, ry: 0.36 },
  preguntas:       { x: 0.78, y: 0.52, h: 0.50, ry: -0.4 },
  contacto:        { x: 0.84, y: 0.40, h: 0.26, ry: -0.3 },
};
// En celular no hay un costado libre: el logo vive en la portada y al bajar se va hacia abajo
const NARROW = {
  inicio:          { mark: true, ry: 0 },
  "inicio>":       { mark: true, ry: 0 },
  metodo:          { x: 0.62, y: 1.45, h: 0.30, ry: 0 },
  clases:          { x: 0.62, y: 1.45, h: 0.30, ry: 0 },   // sigue escondido sobre las fotos de Andy
  planes:          { x: 0.82, y: 0.17, h: 0.14, ry: -0.3 },
  "planes>":       { x: 0.18, y: 0.17, h: 0.14, ry: 0.3 },
  "como-funciona": { x: 0.62, y: 1.45, h: 0.30, ry: 0 },
};

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const canvas = document.createElement("canvas");
canvas.className = "logo3d";
canvas.setAttribute("aria-hidden", "true");
document.body.appendChild(canvas);

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
} catch (e) { canvas.remove(); throw e; }
renderer.setClearColor(0x000000, 0);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.22;
const key = new THREE.DirectionalLight(0xffffff, 0.8);
key.position.set(-2, 3, 4);
scene.add(key, new THREE.HemisphereLight(0xffffff, 0xd9ccd2, 0.9));

const FOV = 28, DIST = 6;
const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 50);
camera.position.set(0, 0, DIST);
const viewH = 2 * DIST * Math.tan(THREE.MathUtils.degToRad(FOV / 2)); // alto visible en z = 0

const rig = new THREE.Group();   // posición y escala en pantalla
const spin = new THREE.Group();  // giro
rig.add(spin);
scene.add(rig);
let modelH = 1;

// ---------- estado ----------
let vw = 0, vh = 0, anchors = [], ready = false, shown = false;
const cur = { x: 0.5, y: -0.4, h: 0.5, ry: 0, rx: 0, rz: 0 };
let shownAt = 0;
let lastY = window.scrollY, vel = 0, t0 = performance.now();

const INTRO_MARK = { h: { W: 1920, H: 1080, x: 678, y: 156, w: 552, h: 762 }, v: { W: 1080, H: 1920, x: 156, y: 438, w: 753, h: 1037 } };
function markPose() {
  const cw = document.documentElement.clientWidth || vw;
  const im = INTRO_MARK[matchMedia("(max-aspect-ratio: 1/1)").matches ? "v" : "h"];
  const s = Math.max(cw / im.W, vh / im.H), ox = (cw - im.W * s) / 2, oy = (vh - im.H * s) / 2;
  // ajuste medido contra el último cuadro de la intro: el 3D encaja con el muñeco plano (1 % más chico y un poco más abajo)
  const h = im.h * s / vh * 0.99;
  return { x: (ox + (im.x + im.w / 2) * s) / vw + 0.003 * h * vh / vw, y: (oy + (im.y + im.h / 2) * s) / vh + 0.013 * h, h };
}
function resolve(pose) {
  if (pose.mark) return { ...markPose(), ry: pose.ry, rz: 0.035 }; // con 2° de inclinación, como el muñeco plano
  if (pose.above) { const m = markPose(); return { x: m.x, y: -0.6, h: m.h, ry: pose.ry }; }
  return pose;
}
function layout() {
  vw = window.innerWidth; vh = window.innerHeight;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(vw, vh, false);
  camera.aspect = vw / vh; camera.updateProjectionMatrix();
  const poses = vw >= 1024 ? WIDE : NARROW;
  const sy = window.scrollY, maxY = Math.max(0, document.documentElement.scrollHeight - vh);
  anchors = Object.keys(poses).map((key) => {
    // "id>" = el final de una sección fija; "id@.5" = a media sección fija
    const at = key.indexOf("@"), frac = at > 0 ? parseFloat(key.slice(at + 1)) : null;
    const end = key.endsWith(">"), id = at > 0 ? key.slice(0, at) : end ? key.slice(0, -1) : key;
    const el = document.getElementById(id) || document.querySelector("." + id);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    // la pose queda completa cuando la sección llega al 12 % de la pantalla
    const y = frac !== null ? r.top + sy + frac * Math.max(0, r.height - vh)
      : end ? r.bottom + sy - vh : (id === "inicio" ? 0 : r.top + sy - vh * 0.12);
    return { y: Math.min(maxY, Math.max(0, y)), pose: resolve(poses[key]) };
  }).filter(Boolean).sort((a, b) => a.y - b.y);
  // solo da una vuelta cuando de verdad cambia de lugar (en los tramos quietos se queda quieto)
  let k = 0;
  anchors.forEach((a, i) => {
    const b = anchors[i - 1];
    if (b && (a.pose.x !== b.pose.x || a.pose.y !== b.pose.y || a.pose.h !== b.pose.h)) k++;
    a.k = k;
  });
}

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const lerp = (a, b, t) => a + (b - a) * t;

// Pose objetivo para un scroll dado (con un tramo de reposo en cada sección)
function target(sy) {
  if (!anchors.length) return { x: 0.5, y: 0.5, h: 0.5, ry: 0, rz: 0, turns: 0 };
  let i = 0;
  while (i < anchors.length - 1 && sy >= anchors[i + 1].y) i++;
  const a = anchors[i], b = anchors[i + 1];
  if (!b) return { ...a.pose, rz: a.pose.rz || 0, turns: a.k };
  const raw = clamp((sy - a.y) / Math.max(1, b.y - a.y));
  const t = smooth(clamp((raw - 0.12) / 0.76));
  return {
    x: lerp(a.pose.x, b.pose.x, t), y: lerp(a.pose.y, b.pose.y, t), h: lerp(a.pose.h, b.pose.h, t),
    ry: lerp(a.pose.ry, b.pose.ry, t), rz: lerp(a.pose.rz || 0, b.pose.rz || 0, t), turns: lerp(a.k, b.k, t),
  };
}

function apply() {
  const s = (cur.h * viewH) / modelH;
  rig.scale.setScalar(s);
  rig.position.set((cur.x - 0.5) * viewH * camera.aspect, (0.5 - cur.y) * viewH, 0);
  rig.rotation.z = cur.rz;
  spin.rotation.set(cur.rx, cur.ry, 0);
}

function frame(now) {
  requestAnimationFrame(frame);
  if (!ready) return;
  const intro = document.body.classList.contains("is-intro");
  if (intro || document.hidden) return;
  if (!shown) { shown = true; shownAt = now; canvas.classList.add("is-on"); document.dispatchEvent(new Event("logo3d:on")); }

  const sy = window.scrollY;
  const dt = Math.min(0.05, (now - t0) / 1000); t0 = now;
  vel = lerp(vel, (sy - lastY) / Math.max(dt, 0.001), 0.15); lastY = sy;

  const g = target(sy);
  // vaivén suave que arranca en 0 al aparecer (así aparece de frente, igual que el muñeco plano)
  const idle = reduce ? 0 : Math.sin((now - shownAt) / 2400) * 0.12;
  const goal = { x: g.x, y: g.y, h: g.h, ry: g.ry + (reduce ? 0 : g.turns * Math.PI * 2) + idle, rx: reduce ? 0 : clamp(vel / 9000, -0.18, 0.18), rz: g.rz };
  // inercia: el logo sigue al scroll con un poco de retraso, como si flotara
  const k = reduce ? 1 : 1 - Math.pow(0.0009, dt);
  for (const p in goal) cur[p] = lerp(cur[p], goal[p], p === "ry" ? k * 0.8 : k);
  apply();
  renderer.render(scene, camera);
}

// Matcap hecho a mano: blanco al centro (color tal cual), gris suave hacia el borde (volumen), sin brillos
const MATCAP = (() => {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d"), r = g.createRadialGradient(116, 100, 0, 128, 128, 132);
  r.addColorStop(0, "#ffffff"); r.addColorStop(0.5, "#fcfcfc"); r.addColorStop(0.78, "#e2e2e2"); r.addColorStop(1, "#a9a9a9");
  g.fillStyle = r; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
function tint(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material;
    const isInk = /grafito/i.test(m.name || "") || /grafito/i.test(o.name || "");
    // mate y con el color EXACTO del logo: el frente se ve tal cual (#2d2d2e / #af909f) y solo los bordes se sombrean
    o.material = new THREE.MeshMatcapMaterial({ color: new THREE.Color(isInk ? INK : MAUVE), matcap: MATCAP, name: m.name });
    o.material.toneMapped = false;
    m.dispose();
  });
}

new GLTFLoader().load(MODEL, (gltf) => {
  const model = gltf.scene;
  tint(model);
  const box = new THREE.Box3().setFromObject(model);
  const c = box.getCenter(new THREE.Vector3());
  model.position.sub(c);           // gira sobre su centro
  modelH = box.max.y - box.min.y;
  spin.add(model);
  layout();
  const g = target(window.scrollY);
  // primera aparición: justo encima del muñeco plano con que termina la intro (mismo lugar, mismo tamaño, de frente)
  Object.assign(cur, { x: g.x, y: g.y, h: g.h, ry: g.ry + g.turns * Math.PI * 2, rx: 0, rz: g.rz });
  apply();
  ready = true;
}, undefined, () => canvas.remove());

let rt = 0;
const relayout = () => { clearTimeout(rt); rt = setTimeout(layout, 120); };
window.addEventListener("resize", relayout);
window.addEventListener("load", layout);
if ("ResizeObserver" in window) new ResizeObserver(relayout).observe(document.body);
layout();
requestAnimationFrame(frame);

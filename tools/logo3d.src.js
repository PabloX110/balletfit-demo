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
// en fracción del alto de la pantalla; ry = giro de reposo (radianes). x > 1.2 = escondido a la derecha.
// glide: true = llega deslizándose, sin dar la vuelta.
// Claves: "id" = la sección llega arriba; "id>" = el final de la sección; "id+.3" = 0.3 pantallas después de que empieza.
// Solo sale donde hay un costado libre: nunca encima del texto ni de las fotos.
const OUT = { x: 1.38, y: 0.52, h: 0.46, ry: -0.22 };
const WIDE = {
  inicio:          { x: 0.72, y: 0.53, h: 0.6, ry: -0.2 },      // portada: a la derecha de la frase
  metodo:          { x: 0.82, y: 0.52, h: 0.62, ry: -0.22 },    // a un lado de las destrezas
  "metodo>":       { x: 0.82, y: 0.52, h: 0.62, ry: -0.22 },
  andy:            OUT,                                          // desde Andy hasta Agendar no estorba
  "agendar>":      OUT,
  preguntas:       { x: 0.8, y: 0.5, h: 0.5, ry: -0.2 },        // vuelve junto a las preguntas
  "preguntas>":    { x: 0.8, y: 0.5, h: 0.5, ry: -0.2 },
  contacto:        OUT,                                          // en el pie gris ya no sale
};
// Celular: no hay costado libre. Queda abajo a la derecha de la portada, sube con ella
// y se va por la derecha antes de que llegue el título de las destrezas
const OUTN = { x: 1.45, y: 0.3, h: 0.27, ry: -0.2 };
const NARROW = {
  inicio:          { x: 0.66, y: 0.78, h: 0.27, ry: -0.2 },
  "inicio+.35":    { x: 0.66, y: 0.43, h: 0.27, ry: -0.2, glide: true },
  "inicio+.56":    OUTN,
};
// El último cuadro de la intro (muñeco plano al centro): el 3D aparece ahí mismo y luego se va a su lugar
const INTRO_MARK = { h: { W: 1920, H: 1080, x: 678, y: 156, w: 552, h: 762 }, v: { W: 1080, H: 1920, x: 156, y: 438, w: 753, h: 1037 } };
function markPose() {
  const cw = document.documentElement.clientWidth || vw;
  const im = INTRO_MARK[matchMedia("(max-aspect-ratio: 1/1)").matches ? "v" : "h"];
  const s = Math.max(cw / im.W, vh / im.H), ox = (cw - im.W * s) / 2, oy = (vh - im.H * s) / 2;
  // ajuste medido contra el último cuadro: 1 % más chico, un poco más abajo y con 2° de inclinación
  const h = im.h * s / vh * 0.99;
  return { x: (ox + (im.x + im.w / 2) * s) / vw + 0.003 * h * vh / vw, y: (oy + (im.y + im.h / 2) * s) / vh + 0.013 * h, h, ry: 0, rz: 0.035 };
}
const HOLD = 350, MOVE = 1400; // ms quieto en el centro y ms de viaje a la derecha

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
const cur = { x: 1.4, y: 0.5, h: 0.5, ry: 0, rx: 0, rz: 0 };
let shownAt = 0, drawnOut = false, intro = null, spinExtra = 0;
let lastY = window.scrollY, vel = 0, t0 = performance.now();

function resolve(pose) {
  return { rz: 0, ...pose };
}
function layout() {
  vw = window.innerWidth; vh = window.innerHeight;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(vw, vh, false);
  camera.aspect = vw / vh; camera.updateProjectionMatrix();
  const poses = vw >= 1024 ? WIDE : NARROW;
  const sy = window.scrollY, maxY = Math.max(0, document.documentElement.scrollHeight - vh);
  anchors = Object.keys(poses).map((key) => {
    // "id>" = el final de una sección; "id@.5" = a media sección fija; "id+.3" = 0.3 pantallas después de su inicio
    const at = key.indexOf("@"), frac = at > 0 ? parseFloat(key.slice(at + 1)) : null;
    const pl = key.indexOf("+"), add = pl > 0 ? parseFloat(key.slice(pl + 1)) : null;
    const end = key.endsWith(">");
    const id = at > 0 ? key.slice(0, at) : pl > 0 ? key.slice(0, pl) : end ? key.slice(0, -1) : key;
    const el = document.getElementById(id) || document.querySelector("." + id);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    // la pose queda completa cuando la sección llega al 12 % de la pantalla
    const y = frac !== null ? r.top + sy + frac * Math.max(0, r.height - vh)
      : add !== null ? r.top + sy + add * vh
      : end ? r.bottom + sy - vh : (id === "inicio" ? 0 : r.top + sy - vh * 0.12);
    return { y: Math.min(maxY, Math.max(0, y)), pose: resolve(poses[key]) };
  }).filter(Boolean).sort((a, b) => a.y - b.y);
  // solo da una vuelta cuando de verdad cambia de lugar (en los tramos quietos se queda quieto)
  let k = 0;
  anchors.forEach((a, i) => {
    const b = anchors[i - 1];
    if (b && !a.pose.glide && (a.pose.x !== b.pose.x || a.pose.y !== b.pose.y || a.pose.h !== b.pose.h)) k++;
    a.k = k;
  });
}

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const lerp = (a, b, t) => a + (b - a) * t;

// Pose objetivo para un scroll dado (con un tramo de reposo en cada sección)
function target(sy) {
  if (!anchors.length) return { ...OUT, rz: 0, turns: 0 };
  let i = 0;
  while (i < anchors.length - 1 && sy >= anchors[i + 1].y) i++;
  const a = anchors[i], b = anchors[i + 1];
  if (!b || sy < a.y) return { ...a.pose, turns: a.k };
  const raw = clamp((sy - a.y) / Math.max(1, b.y - a.y));
  const t = smooth(clamp((raw - 0.12) / 0.76));
  return {
    x: lerp(a.pose.x, b.pose.x, t), y: lerp(a.pose.y, b.pose.y, t), h: lerp(a.pose.h, b.pose.h, t),
    ry: lerp(a.pose.ry, b.pose.ry, t), rz: lerp(a.pose.rz, b.pose.rz, t), turns: lerp(a.k, b.k, t),
  };
}

function apply() {
  const s = (cur.h * viewH) / modelH;
  rig.scale.setScalar(s);
  rig.position.set((cur.x - 0.5) * viewH * camera.aspect, (0.5 - cur.y) * viewH, 0);
  rig.rotation.z = cur.rz;
  spin.rotation.set(cur.rx, cur.ry, 0);
}
// escondido fuera de la pantalla: no hace falta dibujar
const isOut = () => cur.x - cur.h * 0.4 * vh / vw > 1.02 || cur.x + cur.h * 0.4 * vh / vw < -0.02;

function frame(now) {
  requestAnimationFrame(frame);
  if (!ready) return;
  if (document.body.classList.contains("is-intro") || document.hidden) return;
  if (!shown) {
    shown = true; shownAt = now;
    // recién terminó la intro: arranca encima del muñeco plano del centro y de ahí viaja a la derecha
    if (document.body.classList.contains("from-intro") && window.scrollY < 40 && !reduce) intro = { t0: now, from: markPose(), moved: false };
    else document.dispatchEvent(new Event("logo3d:move"));
    canvas.classList.add("is-on");
    document.dispatchEvent(new Event("logo3d:on"));
  }

  const sy = window.scrollY;
  const dt = Math.min(0.05, (now - t0) / 1000); t0 = now;
  vel = lerp(vel, (sy - lastY) / Math.max(dt, 0.001), 0.15); lastY = sy;

  const g = target(sy);
  if (intro) {
    // motion de entrada: quieto un instante, luego se desliza a su lugar dando una vuelta
    const t = now - intro.t0, e = smooth(clamp((t - HOLD) / MOVE)), f = intro.from;
    // las letras entran cuando el muñeco ya pasó la mitad del camino (así no se cruzan)
    if (!intro.moved && e >= 0.5) { intro.moved = true; document.dispatchEvent(new Event("logo3d:move")); }
    Object.assign(cur, { x: lerp(f.x, g.x, e), y: lerp(f.y, g.y, e), h: lerp(f.h, g.h, e), rx: 0, rz: lerp(f.rz, g.rz, e),
      ry: lerp(f.ry, g.ry + g.turns * Math.PI * 2 + Math.PI * 2, e) });
    if (t >= HOLD + MOVE) { intro = null; spinExtra = Math.PI * 2; shownAt = now; }
    drawnOut = false;
    apply();
    renderer.render(scene, camera);
    return;
  }
  // vaivén suave que arranca en 0 al aparecer (así aparece de frente, igual que el muñeco plano)
  const idle = reduce ? 0 : Math.sin((now - shownAt) / 2400) * 0.12;
  const goal = { x: g.x, y: g.y, h: g.h, ry: g.ry + spinExtra + (reduce ? 0 : g.turns * Math.PI * 2) + idle, rx: reduce ? 0 : clamp(vel / 9000, -0.18, 0.18), rz: g.rz };
  // inercia: el logo sigue al scroll con un poco de retraso, como si flotara
  const k = reduce ? 1 : 1 - Math.pow(0.0009, dt);
  for (const p in goal) cur[p] = lerp(cur[p], goal[p], p === "ry" ? k * 0.8 : k);
  const out = isOut();
  if (out && drawnOut) return;
  drawnOut = out;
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
  // arranca ya en su lugar para el scroll actual (en la portada, escondido a la derecha)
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

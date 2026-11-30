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
  // Portada: escondido arriba mientras el logo-ventana se abre; baja al centro cuando los videos se acomodan
  inicio:          { x: 0.50, y: -0.45, h: 0.56, ry: 0 },
  "inicio@.36":    { x: 0.50, y: -0.45, h: 0.56, ry: 0 },
  "inicio@.62":    { x: 0.50, y: 0.50, h: 0.56, ry: 0 },
  "inicio>":       { x: 0.50, y: 0.50, h: 0.56, ry: 0 },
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
  inicio:          { x: 0.50, y: -0.40, h: 0.40, ry: 0 },
  "inicio@.36":    { x: 0.50, y: -0.40, h: 0.40, ry: 0 },
  "inicio@.62":    { x: 0.50, y: 0.50, h: 0.40, ry: 0 },
  "inicio>":       { x: 0.50, y: 0.50, h: 0.40, ry: 0 },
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
const cur = { x: 0.5, y: -0.4, h: 0.5, ry: 0, rx: 0 };
let lastY = window.scrollY, vel = 0, t0 = performance.now();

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
    return { y: Math.min(maxY, Math.max(0, y)), pose: poses[key] };
  }).filter(Boolean).sort((a, b) => a.y - b.y);
}

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const lerp = (a, b, t) => a + (b - a) * t;

// Pose objetivo para un scroll dado (con un tramo de reposo en cada sección)
function target(sy) {
  if (!anchors.length) return { x: 0.5, y: 0.5, h: 0.5, ry: 0, turns: 0 };
  let i = 0;
  while (i < anchors.length - 1 && sy >= anchors[i + 1].y) i++;
  const a = anchors[i], b = anchors[i + 1];
  if (!b) return { ...a.pose, turns: i };
  const raw = clamp((sy - a.y) / Math.max(1, b.y - a.y));
  const t = smooth(clamp((raw - 0.12) / 0.76));
  return {
    x: lerp(a.pose.x, b.pose.x, t), y: lerp(a.pose.y, b.pose.y, t), h: lerp(a.pose.h, b.pose.h, t),
    ry: lerp(a.pose.ry, b.pose.ry, t), turns: i + t,
  };
}

function apply() {
  const s = (cur.h * viewH) / modelH;
  rig.scale.setScalar(s);
  rig.position.set((cur.x - 0.5) * viewH * camera.aspect, (0.5 - cur.y) * viewH, 0);
  spin.rotation.set(cur.rx, cur.ry, 0);
}

function frame(now) {
  requestAnimationFrame(frame);
  if (!ready) return;
  const intro = document.body.classList.contains("is-intro");
  if (intro || document.hidden) return;
  if (!shown) { shown = true; canvas.classList.add("is-on"); }

  const sy = window.scrollY;
  const dt = Math.min(0.05, (now - t0) / 1000); t0 = now;
  vel = lerp(vel, (sy - lastY) / Math.max(dt, 0.001), 0.15); lastY = sy;

  const g = target(sy);
  const idle = reduce ? 0 : Math.sin(now / 2400) * 0.12;
  const goal = { x: g.x, y: g.y, h: g.h, ry: g.ry + (reduce ? 0 : g.turns * Math.PI * 2) + idle, rx: reduce ? 0 : clamp(vel / 9000, -0.18, 0.18) };
  // inercia: el logo sigue al scroll con un poco de retraso, como si flotara
  const k = reduce ? 1 : 1 - Math.pow(0.0009, dt);
  for (const p in goal) cur[p] = lerp(cur[p], goal[p], p === "ry" ? k * 0.8 : k);
  apply();
  renderer.render(scene, camera);
}

function tint(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material;
    const isInk = /grafito/i.test(m.name || "") || /grafito/i.test(o.name || "");
    // mate: material solo difuso (Lambert), sin reflejos del entorno ni brillo especular
    o.material = new THREE.MeshLambertMaterial({ color: new THREE.Color(isInk ? INK : MAUVE), name: m.name });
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
  // primera aparición: baja desde arriba hasta su lugar
  Object.assign(cur, { x: g.x, y: reduce ? g.y : -0.45, h: g.h, ry: g.ry - (reduce ? 0 : Math.PI * 2) + g.turns * Math.PI * 2, rx: 0 });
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

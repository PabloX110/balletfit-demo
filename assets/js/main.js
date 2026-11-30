(function () {
  "use strict";

  /* =========================================================
     CONFIGURACIÓN: edita aquí los datos del estudio
     ========================================================= */
  var CONFIG = {
    whatsapp: "50200000000",   // número con código de país, sin + ni espacios
    formEndpoint: "",          // opcional: URL de Formspree (https://formspree.io/f/xxxx)
    daysAhead: 14,

    classes: [
      { id: "grupal", name: "Clase grupal", level: "Todos los niveles", when: "Martes y jueves a las 10:00",
        text: "Barra, centro y tonificación con música." },
      { id: "privada", name: "Clase privada", level: "Uno a uno", when: "Con cita, Q450",
        text: "Solo para ti, a tu ritmo." }
    ],

    // Horario semanal (2 = martes, 4 = jueves). Cada clase: [hora, id de clase]
    week: {
      2: [["10:00", "grupal"]],
      4: [["10:00", "grupal"]]
    },

    plans: [
      { name: "1 vez por semana", desc: "4 clases al mes, martes o jueves", price: 700, sessions: 4,
        perks: ["4 clases al mes", "Martes o jueves a las 10:00", "Panel con tus sesiones"] },
      { name: "2 veces por semana", desc: "8 clases al mes, martes y jueves", price: 1000, sessions: 8, featured: true,
        perks: ["8 clases al mes", "Martes y jueves a las 10:00", "Panel con tus sesiones"] },
      { name: "Clase privada", desc: "Uno a uno, horario a convenir", price: 450, unit: "sesión",
        perks: ["Horario a convenir", "Rutina a tu medida", "Correcciones personales"] }
    ]
  };

  var DAY = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
  var DAY_LONG = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
  var MONTH = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var classById = {};
  CONFIG.classes.forEach(function (c) { classById[c.id] = c; });
  function money(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
  function wa(msg) { return "https://wa.me/" + CONFIG.whatsapp + (msg ? "?text=" + encodeURIComponent(msg) : ""); }

  /* ---------- Intro del logo ---------- */
  var io = null; // observador del revelado (se declara antes de usarse en la intro)
  var intro = $("#intro");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var seen = false;
  try { seen = sessionStorage.getItem("bf_intro") === "1"; } catch (e) {}
  if (/[?&]sinintro\b/.test(location.search)) seen = true; // enlace directo sin animación
  var introDone = false;
  // keepAudio: la imagen se va pero la música termina su último acorde
  function endIntro(fast, keepAudio) {
    if (introDone) return;
    introDone = true;
    try { sessionStorage.setItem("bf_intro", "1"); } catch (e) {}
    document.body.classList.remove("is-intro");
    document.body.classList.add("is-open");
    var v = $("#introVideo");
    function gone() {
      intro.classList.add("is-gone");
      if (v) { v.pause(); v.removeAttribute("src"); v.load(); }
    }
    // setTimeout 0: espera a que se pinten clases y planes antes de observarlos
    if (fast) { if (intro) gone(); setTimeout(kickReveal, 0); return; }
    intro.classList.add("is-leaving");
    if (keepAudio && v && !v.paused) {
      v.addEventListener("ended", gone);
      setTimeout(gone, 3200);
    } else {
      if (v) v.pause();
      setTimeout(gone, 400);
    }
    setTimeout(kickReveal, 350);
  }
  if (!intro || seen || reduce) { endIntro(true); }
  else {
    // Video de la marca con música: vertical en celular, horizontal en pantallas anchas
    var iv = $("#introVideo");
    var base = "assets/video/intro_" + (window.matchMedia("(max-aspect-ratio: 1/1)").matches ? "v" : "h");
    var started = false;
    iv.poster = base + ".jpg?v=7";
    iv.src = base + ".mp4?v=7";
    iv.addEventListener("playing", function () { started = true; });
    iv.addEventListener("error", function () { endIntro(false); });
    // La imagen dura 3.47 s: el logo, el muñeco se acerca, da la vuelta en 3D y queda quieto donde la portada lo tiene:
    // se abre la página justo ahí mientras el último acorde sigue sonando
    var END = 3.43, HOLD = 0;
    function watch() {
      if (introDone) return;
      if (iv.currentTime >= END + HOLD || iv.ended) { endIntro(false, true); return; }
      requestAnimationFrame(watch);
    }
    iv.addEventListener("play", function () { requestAnimationFrame(watch); });
    function play(muted) {
      iv.muted = muted;
      var pr = iv.play();
      return pr && pr.then ? pr : Promise.resolve();
    }
    // Arranca de una vez con sonido. Si el navegador no deja sonar sin un toque,
    // el video sigue igual (sin pausa ni botón) y el sonido entra al primer toque o tecla
    // Solo estos eventos cuentan como toque para el navegador (touchstart no: en celular pausaría el video)
    var gestures = ["pointerdown", "pointerup", "touchend", "click", "keydown"], snd = $("#introSound");
    function listen(on) {
      gestures.forEach(function (g) { (on ? window.addEventListener : window.removeEventListener).call(window, g, unmute, true); });
    }
    function paintSound() {
      snd.classList.toggle("is-muted", iv.muted);
      snd.setAttribute("aria-pressed", iv.muted ? "true" : "false");
      snd.setAttribute("aria-label", iv.muted ? "Activar sonido" : "Quitar sonido");
    }
    iv.addEventListener("volumechange", paintSound);
    // Intenta poner la música; si el navegador todavía no la deja, el video sigue mudo sin pausarse
    function soundOn(keepListening) {
      iv.muted = false;
      iv.play().then(function () {
        if (iv.paused || iv.muted) throw 0;
        listen(false);
      }).catch(function () {
        if (introDone) return;
        iv.muted = true; iv.play().catch(function () {});
        if (keepListening) listen(true);
      });
    }
    function unmute(e) {
      // el botón de sonido de la esquina decide por sí mismo
      if (e && e.target && e.target.closest && e.target.closest("#introSound")) return;
      // con el dedo, el toque cuenta al levantarlo (pointerup / touchend), no al apoyarlo
      if (e && e.type === "pointerdown" && e.pointerType && e.pointerType !== "mouse") return;
      if (introDone) { listen(false); return; }
      if (iv.muted) soundOn(true);
    }
    snd.addEventListener("click", function (e) {
      e.stopPropagation();
      listen(false);
      if (iv.muted) soundOn(false); else iv.muted = true;
    });
    play(false).catch(function () {
      if (introDone) return;
      listen(true);
      return play(true);
    }).then(paintSound, function () { endIntro(false); });
    // Con conexión lenta no se hace esperar: si no arranca en 4 s, abre la página
    setTimeout(function () { if (!started) endIntro(false); }, 4000);
    setTimeout(function () { endIntro(false); }, 12000);
  }

  /* ---------- Scroll horizontal por capítulos (solo computadora) ---------- */
  // La rueda (o el trackpad, o las flechas) baja la página y la pista avanza de lado.
  // El alto del documento = ancho de la pista, así el scroll nativo, el teclado y la barra siguen funcionando.
  var H = { on: false, cur: 0, tgt: 0, max: 0, panels: [], tone: "", chap: -1 };
  var hwrap = $("#hwrap"), track = $("#htrack"), chapLinks = $$("#chapters a"), chapFill = $("#chapFill"), chapNow = $("#chapNow");
  var mqH = window.matchMedia("(min-width: 1024px) and (min-height: 620px) and (hover: hover) and (pointer: fine)");
  // Celular y tableta (pantalla táctil): la pista se desliza de lado con el dedo, con imán por capítulo
  var mqS = window.matchMedia("(hover: none) and (pointer: coarse)");
  var S = { on: false, raf: 0 };
  var SIDEWAYS = false;
  var themeMeta = document.querySelector('meta[name="theme-color"]');
  function panelsNow() {
    return $$("#htrack > main > section, #htrack > footer").map(function (el) {
      return { el: el, left: el.offsetLeft, w: el.offsetWidth, tone: el.getAttribute("data-tone"), id: el.id };
    });
  }
  function hLayout() {
    // Scroll vertical (como la referencia): los modos de lado quedan apagados. Para volver: SIDEWAYS = true
    var on = SIDEWAYS && mqH.matches, son = SIDEWAYS && !on && mqS.matches;
    document.documentElement.classList.toggle("hmode", on);
    document.documentElement.classList.toggle("smode", son);
    H.on = on; S.on = son;
    if (!on) {
      hwrap.style.height = ""; track.style.transform = "";
      if (son) { H.panels = panelsNow(); H.max = Math.max(0, track.scrollWidth - track.clientWidth); H.cur = track.scrollLeft; chapPaint(true); }
      return;
    }
    H.max = Math.max(0, track.scrollWidth - window.innerWidth);
    hwrap.style.height = (H.max + window.innerHeight) + "px";
    H.panels = panelsNow();
    H.tgt = H.cur = Math.min(H.max, window.scrollY);
    hPaint(true);
  }
  function hPaint(force) {
    track.style.transform = "translate3d(" + (-H.cur).toFixed(2) + "px,0,0)";
    chapPaint(force);
  }
  // Capítulo actual, color del encabezado y barra de progreso (computadora y celular)
  function chapPaint(force) {
    var mid = H.cur + window.innerWidth * 0.5, at = H.panels[0];
    H.panels.forEach(function (pn) { if (pn.left <= mid) at = pn; });
    if (at && (force || at.tone !== H.tone)) {
      H.tone = at.tone; document.body.setAttribute("data-tone", at.tone);
      if (themeMeta && S.on) themeMeta.setAttribute("content", at.tone === "ink" ? "#2d2d2e" : "#ffffff");
    }
    var ci = -1;
    chapLinks.forEach(function (a, i) { if (at && a.getAttribute("href") === "#" + at.id) ci = i; });
    if (force || ci !== H.chap) {
      H.chap = ci;
      chapLinks.forEach(function (a, i) { a.classList.toggle("is-on", i === ci); if (i === ci) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
      chapNow.textContent = ci >= 0 ? chapLinks[ci].textContent : "Inicio";
    }
    chapFill.style.setProperty("--prog", H.max ? (H.cur / H.max).toFixed(4) : 0);
  }
  // Movimiento al deslizar: imágenes que crecen al llegar al centro y texto que se enciende
  var growEls = $$("[data-grow]"), scrubWords = [];
  $$(".scrub").forEach(function (el) {
    el.innerHTML = el.textContent.trim().split(/\s+/).map(function (w) { return '<span class="w">' + w + "</span>"; }).join(" ");
    scrubWords.push({ el: el, words: $$(".w", el) });
  });
  var lastKey = "";
  function motion() {
    var side = H.on || S.on;
    var key = side ? Math.round(H.cur) : Math.round(window.scrollY);
    if (key === lastKey || reduce) return;
    lastKey = key;
    var vw = window.innerWidth, vh = window.innerHeight;
    growEls.forEach(function (el) {
      var r = el.getBoundingClientRect();
      var d = side ? Math.abs(r.left + r.width / 2 - vw / 2) / (vw * 0.8) : Math.abs(r.top + r.height / 2 - vh / 2) / (vh * 0.9);
      var t = 1 - Math.min(1, d), e = 1 - Math.pow(1 - t, 3);
      el.style.scale = (0.88 + 0.12 * e).toFixed(4);
    });
    scrubWords.forEach(function (sw) {
      var r = sw.el.getBoundingClientRect();
      // 0 cuando el párrafo entra por la orilla, 1 cuando llega al 40 % de la pantalla
      var prog = H.on ? (vw - r.left) / (vw * 0.6) : (vh - r.top) / (vh * 0.55);
      prog = Math.max(0, Math.min(1, prog));
      var n = sw.words.length;
      sw.words.forEach(function (w, i) {
        var o = Math.max(0, Math.min(1, prog * n * 1.15 - i));
        w.style.opacity = (0.18 + 0.82 * o).toFixed(3);
      });
    });
  }

  function hTick() {
    motion();
    if (H.on) {
      H.tgt = Math.min(H.max, Math.max(0, window.scrollY));
      var d = H.tgt - H.cur;
      if (Math.abs(d) > 0.4) { H.cur += reduce ? d : d * 0.11; hPaint(false); }
      else if (d !== 0) { H.cur = H.tgt; hPaint(false); }
    }
    requestAnimationFrame(hTick);
  }
  // Ir a una sección (enlaces del menú, capítulos, botones)
  function goTo(el) {
    if (!el) return;
    if (!H.on && !S.on) { el.scrollIntoView({ behavior: reduce ? "auto" : "smooth" }); return; }
    var pn = null;
    H.panels.forEach(function (x) { if (x.el === el || x.el.contains(el)) pn = x; });
    if (!pn) return;
    if (S.on) {
      var how = reduce ? "auto" : "smooth";
      track.scrollTo({ left: pn.left, behavior: how });
      var y = el === pn.el ? 0 : el.getBoundingClientRect().top - pn.el.getBoundingClientRect().top + pn.el.scrollTop - 90;
      pn.el.scrollTo({ top: Math.max(0, y), behavior: how });
      return;
    }
    window.scrollTo({ top: Math.min(H.max, pn.left), behavior: reduce ? "auto" : "smooth" });
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || !(H.on || S.on)) return;
    var id = a.getAttribute("href").slice(1), el = id && document.getElementById(id);
    if (!el || !track.contains(el)) return;
    e.preventDefault();
    goTo(el);
  });
  // Trackpad: deslizar de lado también avanza
  window.addEventListener("wheel", function (e) {
    if (H.on && Math.abs(e.deltaX) > Math.abs(e.deltaY)) window.scrollBy(0, e.deltaX);
  }, { passive: true });
  // Con Tab: si el foco cae en un capítulo fuera de pantalla, la pista lo trae
  document.addEventListener("focusin", function (e) {
    if (!H.on || !track.contains(e.target)) return;
    var r = e.target.getBoundingClientRect();
    if (r.left < 0 || r.right > window.innerWidth) window.scrollTo(0, Math.min(H.max, Math.max(0, H.cur + r.left - window.innerWidth * 0.35)));
  });
  track.addEventListener("scroll", function () {
    if (!S.on) return;
    H.cur = track.scrollLeft;
    if (!S.raf) S.raf = requestAnimationFrame(function () { S.raf = 0; chapPaint(false); });
  }, { passive: true });
  var hT = 0;
  function hRelayout() { clearTimeout(hT); hT = setTimeout(hLayout, 80); }
  window.addEventListener("resize", hRelayout);
  if (mqH.addEventListener) { mqH.addEventListener("change", hLayout); mqS.addEventListener("change", hLayout); }
  if ("ResizeObserver" in window) new ResizeObserver(hRelayout).observe(track);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(hLayout);
  window.addEventListener("load", function () {
    hLayout();
    var h = location.hash && document.getElementById(location.hash.slice(1));
    if (H.on && h && track.contains(h)) { var pn = null; H.panels.forEach(function (x) { if (x.el === h || x.el.contains(h)) pn = x; }); if (pn) window.scrollTo(0, Math.min(H.max, pn.left)); }
    else if (S.on && h && track.contains(h)) { var was = reduce; reduce = true; goTo(h); reduce = was; }
  });
  hLayout();
  requestAnimationFrame(hTick);

  /* ---------- Scroll suave con inercia (computadora con mouse o trackpad) ---------- */
  // La rueda mueve un objetivo y la página lo alcanza poco a poco; teclado, barra y enlaces siguen nativos.
  var SM = { on: !reduce && window.matchMedia("(hover: hover) and (pointer: fine)").matches, y: window.scrollY, t: window.scrollY, raf: 0 };
  function smMax() { return Math.max(0, document.documentElement.scrollHeight - window.innerHeight); }
  function smStep() {
    var d = SM.t - SM.y;
    if (Math.abs(d) < 0.5) { SM.y = SM.t; window.scrollTo(0, SM.y); SM.raf = 0; return; }
    SM.y += d * 0.1;
    window.scrollTo(0, SM.y);
    SM.raf = requestAnimationFrame(smStep);
  }
  window.addEventListener("wheel", function (e) {
    if (!SM.on || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    if (nav.classList.contains("is-open") || document.body.classList.contains("is-intro")) return;
    var el = e.target.closest && e.target.closest("textarea, select, .intro");
    if (el) return;
    e.preventDefault();
    if (!SM.raf) SM.y = SM.t = window.scrollY;
    var d = e.deltaMode === 1 ? e.deltaY * 40 : e.deltaMode === 2 ? e.deltaY * window.innerHeight : e.deltaY;
    SM.t = Math.max(0, Math.min(smMax(), SM.t + d));
    if (!SM.raf) SM.raf = requestAnimationFrame(smStep);
  }, { passive: false });
  // Si algo más mueve la página (teclado, barra, enlaces), el scroll suave se pone al día
  window.addEventListener("scroll", function () {
    if (SM.raf && Math.abs(window.scrollY - SM.y) > 60) { cancelAnimationFrame(SM.raf); SM.raf = 0; }
    if (!SM.raf) SM.y = SM.t = window.scrollY;
  }, { passive: true });
  document.documentElement.classList.toggle("smooth", SM.on);

  /* ---------- Portada: logo transparente con videos (como podium) → logo 3D con letras (como daiki) ---------- */
  var heroEl = $("#inicio"), heroPin = $("#heroPin"), media = $("#heroMedia"), glass = $("#heroGlass"), rim = $("#heroRim"), heroMark = $("#heroMark"), marq = $("#heroMarq");
  var tiles = $$("#heroMedia .tile");
  // Dónde queda el logo en el último cuadro de la intro (en píxeles del video) para que empate exacto
  var INTRO_MARK = { h: { W: 1920, H: 1080, x: 678, y: 156, w: 552, h: 762 }, v: { W: 1080, H: 1920, x: 156, y: 438, w: 753, h: 1037 } };
  // Recuadros sueltos dentro del logo, como en podium (fracción del recuadro del logo): no lo llenan todo
  var INSIDE = {
    b1: [.40, .08, .27, .38], a2: [.04, .31, .30, .2], c2: [.56, .5, .36, .15],
    a1: [.33, .63, .2, .3], b2: [.12, .5, .16, .12], c1: [.62, .0, .17, .12]
  };
  var FALL = [0.05, 0, 0.09, 0.03, 0.12, 0.07]; // orden en que se van los recuadros
  var DEPTH = [1, 0.75, 1.25, 0.9, 1.1, 0.7];      // qué tan "cerca" está cada uno (velocidad al acercarse)
  var FOCUS = [0.415, 0.4];                         // punto del logo (vidrio gris del cuerpo) por donde se entra
  var deepEl = $("#heroDeep"), tint = $("#heroTint"), veil = $("#heroVeil");
  var PAD = { x: 10 / 277.2, y: 10 / 396.7 }; // la máscara de borde suave tiene 10 unidades de margen
  var HP = { m: null, len: 1, vw: 0, vh: 0 };
  var clamp01 = function (v) { return Math.min(1, Math.max(0, v)); };
  var ease = function (t) { return t * t * t * (t * (t * 6 - 15) + 10); };
  function heroLayout() {
    if (!heroPin) return;
    var vw = heroPin.clientWidth, vh = window.innerHeight;
    var portrait = window.matchMedia("(max-aspect-ratio: 1/1)").matches, im = INTRO_MARK[portrait ? "v" : "h"];
    // el video de la intro llena la pantalla recortando (cover): mismo cálculo aquí
    var s = Math.max(vw / im.W, vh / im.H), ox = (vw - im.W * s) / 2, oy = (vh - im.H * s) / 2;
    HP.m = { x: ox + im.x * s, y: oy + im.y * s, w: im.w * s, h: im.h * s };
    HP.vw = vw; HP.vh = vh;
    // la portada arranca con el ÚLTIMO CUADRO EXACTO del video (mismo encuadre cover), y desde ahí se disuelve en el vidrio
    var endSrc = "assets/video/intro_" + (portrait ? "v" : "h") + "_end.jpg?v=2";
    if (heroMark.getAttribute("src") !== endSrc) heroMark.setAttribute("src", endSrc);
    heroMark.style.cssText = "";
    HP.len = Math.max(1, heroEl.offsetHeight - heroPin.offsetHeight);
    if (marq) marq.style.animationDuration = Math.max(18, marq.scrollWidth / 2 / 95).toFixed(1) + "s";
    heroPaint();
  }
  function heroPaint() {
    if (!HP.m) return;
    var m = HP.m;
    var p = reduce ? 0 : clamp01(window.scrollY / HP.len);
    var vw = HP.vw, vh = HP.vh;
    // Como podium.global al bajar, en 4 tiempos:
    // 1) ENTRAR (p 0 → .30): la cámara se mete en el logo: la silueta crece muchísimo y su vidrio llena la pantalla;
    //    los videos crecen más lento (están "más cerca"), así se sienten flotando adentro
    var z = clamp01(p / 0.30), zi = Math.pow(z, 2.2), ks = 1 + 15 * zi;
    var fx = m.x + FOCUS[0] * m.w, fy = m.y + FOCUS[1] * m.h;               // punto del logo al que se entra
    var pe = ease(z), sx = fx + (vw * 0.5 - fx) * pe, sy = fy + (vh * 0.5 - fy) * pe; // y se va al centro
    var S = function (x, y, w, h, k) { return [sx + (x - fx) * k, sy + (y - fy) * k, w * k, h * k]; };
    var r = S(m.x - PAD.x * m.w, m.y - PAD.y * m.h, m.w * (1 + 2 * PAD.x), m.h * (1 + 2 * PAD.y), ks);
    media.style.webkitMaskPosition = media.style.maskPosition = r[0].toFixed(1) + "px " + r[1].toFixed(1) + "px, 0 0";
    media.style.webkitMaskSize = media.style.maskSize = r[2].toFixed(1) + "px " + r[3].toFixed(1) + "px, 100% 100%";
    var g = S(m.x, m.y, m.w, m.h, ks);
    glass.style.cssText = "left:" + g[0].toFixed(1) + "px;top:" + g[1].toFixed(1) + "px;width:" + g[2].toFixed(1) + "px;height:" + g[3].toFixed(1) + "px";
    glass.style.visibility = p > 0.31 ? "hidden" : "";
    // el mismo vidrio va también ENCIMA de los videos: así se ven al fondo, adentro del logo
    if (tint) { tint.style.cssText = glass.style.cssText; tint.style.visibility = glass.style.visibility; }
    if (rim) { rim.style.cssText = glass.style.cssText; rim.style.opacity = (1 - ease(clamp01((z - 0.3) / 0.35))).toFixed(3); rim.style.visibility = z >= 0.65 ? "hidden" : ""; }
    // ya adentro, el vidrio (color del logo) es el fondo de la pantalla
    var deep = 0.64 * ease(clamp01((p - 0.12) / 0.16)) + 0.3 * ease(clamp01((p - 0.28) / 0.12));
    // 4) SALIR: el fondo se aclara a blanco mientras los videos se van para abajo
    deep *= 1 - ease(clamp01((p - 0.6) / 0.14));
    if (deepEl) { deepEl.style.opacity = deep.toFixed(3); deepEl.style.visibility = deep <= 0.001 ? "hidden" : "visible"; }
    // ya adentro, un velo del mismo vidrio queda sobre los videos (siguen viéndose al fondo)
    if (veil) { veil.style.opacity = (deep * 0.34).toFixed(3); veil.style.visibility = deep <= 0.001 ? "hidden" : "visible"; }
    DT.on = p < 0.05;
    document.body.classList.toggle("is-deep", deep > 0.45);
    media.classList.toggle("is-in", z >= 1);
    media.style.setProperty("--open", ease(clamp01((z - 0.45) / 0.4)).toFixed(3));
    // 2) ACERCARSE (p 0 → .62): cada video se acerca a su propia velocidad y se abre hacia los lados
    var near = ease(clamp01(p / 0.62)), allDown = true;
    tiles.forEach(function (el, i) {
      var c = INSIDE[el.getAttribute("data-tile")], d = DEPTH[i % DEPTH.length];
      // en celular se acercan menos para que no se salgan de la pantalla
      var gain = vw < 700 ? 0.85 : 1.5, kt = 1 + near * gain * d, spread = kt * (1 + (vw < 700 ? 0.12 : 0.35) * near * d);
      var x0 = m.x + c[0] * m.w, y0 = m.y + c[1] * m.h, w0 = c[2] * m.w, h0 = c[3] * m.h;
      // el centro del recuadro se aleja del punto de entrada; el tamaño crece con kt
      var ccx = sx + (x0 + w0 / 2 - fx) * spread, ccy = sy + (y0 + h0 / 2 - fy) * spread;
      var w = w0 * kt, h = h0 * kt, L = ccx - w / 2, T = ccy - h / 2;
      el.style.left = L.toFixed(1) + "px"; el.style.top = T.toFixed(1) + "px";
      el.style.width = w.toFixed(1) + "px"; el.style.height = h.toFixed(1) + "px";
      // 3) BAJAR (p .48 → .74): se van para abajo uno tras otro
      var f = clamp01((p - 0.48 - FALL[i % FALL.length] * 0.6) / 0.2);
      if (f < 1) allDown = false;
      var dy = Math.pow(f, 2) * (vh - T + 80);
      el.style.transform = f > 0 ? "translate3d(0," + dy.toFixed(1) + "px,0)" : "";
    });
    media.style.visibility = allDown ? "hidden" : "";
    // 5) el logo 3D baja desde arriba (logo3d.js) y detrás entran las letras gigantes
    if (marq) {
      var w = ease(clamp01((p - 0.68) / 0.12));
      marq.parentNode.style.opacity = w.toFixed(3);
      marq.parentNode.style.transform = "translate3d(0," + ((1 - w) * 40).toFixed(1) + "px,0)";
    }
  }
  /* ---------- Pixeles que se deshacen al pasar el mouse por el logo (como podium) ---------- */
  var DT = { el: $("#heroDither"), on: true, pts: [], raf: 0, cell: 3, w: 0, h: 0, ctx: null, img: null, buf: null, last: null, seed: 1 };
  var INK32 = 0, WHITE32 = 0;
  (function () {
    if (!DT.el || reduce || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) { DT.el = null; return; }
    DT.ctx = DT.el.getContext("2d");
    var le = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;
    WHITE32 = 0xffffffff >>> 0;
    INK32 = le ? ((255 << 24) | (0x2e << 16) | (0x2d << 8) | 0x2d) >>> 0 : ((0x2d << 24) | (0x2d << 16) | (0x2e << 8) | 255) >>> 0;
  })();
  function dtSize() {
    if (!DT.el) return;
    DT.w = Math.ceil(window.innerWidth / DT.cell); DT.h = Math.ceil(window.innerHeight / DT.cell);
    DT.el.width = DT.w; DT.el.height = DT.h;
    DT.img = DT.ctx.createImageData(DT.w, DT.h); DT.buf = new Uint32Array(DT.img.data.buffer);
  }
  function dtRand() { var x = DT.seed; x ^= x << 13; x ^= x >>> 17; x ^= x << 5; DT.seed = x >>> 0; return DT.seed / 4294967296; }
  var LIFE = 750, RAD = 17;
  function dtFrame(now) {
    DT.raf = 0;
    if (!DT.el) return;
    DT.pts = DT.pts.filter(function (q) { return now - q.t < LIFE; });
    DT.buf.fill(0);
    DT.seed = (now * 7919) >>> 0 || 1;
    DT.pts.forEach(function (q) {
      var life = 1 - (now - q.t) / LIFE, r = RAD * (0.5 + 0.5 * life), r2 = r * r;
      var x0 = Math.max(0, Math.floor(q.x - r)), x1 = Math.min(DT.w - 1, Math.ceil(q.x + r));
      var y0 = Math.max(0, Math.floor(q.y - r)), y1 = Math.min(DT.h - 1, Math.ceil(q.y + r));
      for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
        var dx = x - q.x, dy = y - q.y, d2 = dx * dx + dy * dy;
        if (d2 > r2) continue;
        var pr = Math.pow(1 - Math.sqrt(d2) / r, 0.7) * life;
        var rr = dtRand();
        if (rr < pr * 0.85) DT.buf[y * DT.w + x] = rr < pr * 0.12 ? INK32 : WHITE32;
      }
    });
    DT.ctx.putImageData(DT.img, 0, 0);
    if (DT.pts.length) DT.raf = requestAnimationFrame(dtFrame);
  }
  if (DT.el) {
    dtSize();
    window.addEventListener("resize", dtSize);
    window.addEventListener("pointermove", function (e) {
      if (!DT.on || e.pointerType !== "mouse") { DT.last = null; return; }
      var x = e.clientX / DT.cell, y = e.clientY / DT.cell, now = performance.now();
      // rellena el camino entre un movimiento y otro para que la estela sea continua
      if (DT.last) {
        var dx = x - DT.last.x, dy = y - DT.last.y, n = Math.min(20, Math.floor(Math.sqrt(dx * dx + dy * dy) / 4));
        for (var i = 1; i <= n; i++) DT.pts.push({ x: DT.last.x + dx * i / (n + 1), y: DT.last.y + dy * i / (n + 1), t: now });
      }
      DT.pts.push({ x: x, y: y, t: now });
      if (DT.pts.length > 140) DT.pts.splice(0, DT.pts.length - 140);
      DT.last = { x: x, y: y };
      if (!DT.raf) DT.raf = requestAnimationFrame(dtFrame);
    }, { passive: true });
    document.documentElement.addEventListener("pointerleave", function () { DT.last = null; });
  }

  /* ---------- Disciplinas (como daikifujita.com): la fila activa se oscurece ---------- */
  var discRows = $$(".disc__row"), discHover = null;
  function discSet(row) { discRows.forEach(function (r) { r.classList.toggle("is-on", r === row); }); }
  function discPaint() {
    if (discHover || !discRows.length) return;
    var mid = window.innerHeight * 0.5, best = discRows[0], bd = 1e9;
    discRows.forEach(function (r) { var b = r.getBoundingClientRect(), d = Math.abs(b.top + b.height / 2 - mid); if (d < bd) { bd = d; best = r; } });
    if (!best.classList.contains("is-on")) discSet(best);
  }
  discRows.forEach(function (r) {
    r.addEventListener("mouseenter", function () { discHover = r; discSet(r); });
    r.addEventListener("mouseleave", function () { discHover = null; discPaint(); });
    r.addEventListener("focus", function () { discHover = r; discSet(r); });
    r.addEventListener("blur", function () { discHover = null; });
  });

  /* ---------- Conoce a Andy: frase que se llena al bajar, galería de lado y biografía completa ---------- */
  var sayEl = $(".andy__big"), sayW = $$(".andy__big .w");
  function sayPaint() {
    if (!sayEl || !sayW.length) return;
    var r = sayEl.getBoundingClientRect(), vh = window.innerHeight;
    var p = reduce ? 1 : Math.min(1, Math.max(0, (vh * 0.82 - r.top) / (r.height + vh * 0.32)));
    var n = Math.round(p * sayW.length);
    sayW.forEach(function (w, i) { w.classList.toggle("is-on", i < n); });
  }
  var AG = { el: $("#andyGal"), tr: $("#andyTrack"), dist: 0, top: 0, its: [] };
  function agLayout() {
    if (!AG.el || !AG.tr) return;
    AG.el.style.height = "";
    AG.dist = Math.max(0, AG.tr.offsetWidth - window.innerWidth);
    AG.el.style.height = (AG.dist + window.innerHeight) + "px";
    AG.top = AG.el.getBoundingClientRect().top + window.scrollY;
    AG.its = $$(".gal__it", AG.tr).map(function (el) { return { el: el, s: parseFloat(el.getAttribute("data-s")) || 0 }; });
  }
  function agPaint() {
    if (!AG.tr) return;
    var q = AG.dist ? Math.min(1, Math.max(0, (window.scrollY - AG.top) / AG.dist)) : 0;
    AG.tr.style.transform = "translate3d(" + (-q * AG.dist).toFixed(1) + "px,0,0)";
    // cada foto corre a su propia velocidad, como en la galería de Lando
    if (!reduce) AG.its.forEach(function (it) { it.el.style.transform = "translate3d(" + (it.s * (0.5 - q) * 150).toFixed(1) + "px,0,0)"; });
  }
  var bio = $("#andyBio");
  $$("[data-open-bio]").forEach(function (b) {
    b.addEventListener("click", function () { if (bio && bio.showModal) { bio.showModal(); bio.scrollTop = 0; } });
  });
  $$("[data-close-bio]").forEach(function (b) { b.addEventListener("click", function () { bio.close(); }); });
  if (bio) bio.addEventListener("click", function (e) { if (e.target === bio) bio.close(); });

  var HS = { dist: 0, top: 0, raf: 0 }, hs = $("#planes"), hsTrack = $("#plansTrack");
  function hsLayout() {
    var vw = window.innerWidth, vh = window.innerHeight;
    heroLayout();
    agLayout();
    if (hs && hsTrack) {
      hs.style.height = "";
      HS.dist = Math.max(0, hsTrack.offsetWidth - vw);
      hs.style.height = (HS.dist + vh) + "px";
      HS.top = hs.getBoundingClientRect().top + window.scrollY;
    }
    hsPaint();
  }
  function hsPaint() {
    HS.raf = 0;
    var y = window.scrollY;
    heroPaint();
    agPaint(); sayPaint(); discPaint();
    if (hsTrack) {
      var q = HS.dist ? Math.min(1, Math.max(0, (y - HS.top) / HS.dist)) : 0;
      hsTrack.style.transform = "translate3d(" + (-q * HS.dist).toFixed(1) + "px,0,0)";
    }
  }
  window.addEventListener("scroll", function () { if (!HS.raf) HS.raf = requestAnimationFrame(hsPaint); }, { passive: true });
  var hsT = 0;
  window.addEventListener("resize", function () { clearTimeout(hsT); hsT = setTimeout(hsLayout, 100); });
  window.addEventListener("load", hsLayout);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(hsLayout);
  setTimeout(hsLayout, 0);

  /* ---------- Color de fondo por sección (blanco, malva o carbón) ---------- */
  // La sección que cruza el centro de la pantalla decide el color de toda la página
  var toned = $$("[data-tone]");
  if ("IntersectionObserver" in window && toned.length) {
    var tio = new IntersectionObserver(function (es) {
      if (H.on || S.on) return;
      es.forEach(function (e) { if (e.isIntersecting) document.body.setAttribute("data-tone", e.target.getAttribute("data-tone")); });
    }, { rootMargin: "-48% 0px -48% 0px" });
    toned.forEach(function (sec) { tio.observe(sec); });
  }

  /* ---------- Revelado al hacer scroll ---------- */
  function kickReveal() {
    var items = $$(".reveal");
    if (!("IntersectionObserver" in window)) { items.forEach(function (el) { el.classList.add("is-in"); }); return; }
    if (io) return;
    io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.add("is-in");
        var ring = en.target.querySelector(".ring");
        if (ring) setTimeout(function () { ring.classList.add("is-on"); }, 250);
        io.unobserve(en.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    items.forEach(function (el) {
      // Cascada entre hermanos (tarjetas, pasos): 60 ms cada uno, máximo 4.
      // Va en --d para que solo retrase la aparición, no el hover.
      var sibs = el.parentElement ? Array.prototype.filter.call(el.parentElement.children, function (c) { return c.classList.contains("reveal"); }) : [];
      el.style.setProperty("--d", (sibs.length > 1 ? Math.min(sibs.indexOf(el), 4) * 60 : 0) + "ms");
      io.observe(el);
    });
  }

  /* ---------- Header y menú ---------- */
  var top = $("#top"), nav = $("#nav"), menuBtn = $("#menuBtn");
  window.addEventListener("scroll", function () {
    top.classList.toggle("is-scrolled", window.scrollY > 10);
    top.classList.toggle("is-past", !!heroEl && window.scrollY > heroEl.offsetHeight - window.innerHeight * 0.9);
  }, { passive: true });
  menuBtn.addEventListener("click", function () {
    var open = nav.classList.toggle("is-open");
    menuBtn.setAttribute("aria-expanded", String(open));
  });
  $$("#nav a").forEach(function (a) {
    a.addEventListener("click", function () { nav.classList.remove("is-open"); menuBtn.setAttribute("aria-expanded", "false"); });
  });
  if ("IntersectionObserver" in window) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        if (H.on) return;
        $$("#nav a").forEach(function (a) { a.classList.toggle("is-active", a.getAttribute("href") === "#" + en.target.id); });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    $$("main section[id]").forEach(function (s) { spy.observe(s); });
  }

  /* ---------- Acordeón del método ---------- */
  $$(".acc__item").forEach(function (it) {
    function open() { $$(".acc__item").forEach(function (o) { o.classList.toggle("is-open", o === it); }); }
    it.addEventListener("click", open);
    it.addEventListener("mouseenter", open);
    it.addEventListener("focus", open);
    it.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
  });

  /* ---------- Clases ---------- */
  $("#classGrid").innerHTML = CONFIG.classes.map(function (c) {
    return '<article class="class-card reveal">' +
      (c.video ? '<video class="clip class-card__clip" src="' + c.video + '.mp4" poster="' + c.video + '.jpg" muted loop playsinline preload="none" aria-label="' + c.alt + '"></video>' : "") +
      '<div class="class-card__top"><span class="class-card__lvl">' + c.level + '</span><span class="class-card__time">' + c.when + '</span></div>' +
      '<h3>' + c.name + '</h3><p>' + c.text + '</p>' +
      '</article>';
  }).join("");

  /* ---------- Horario semanal ---------- */
  var weekHtml = "";
  for (var d = 1; d <= 6; d++) {
    var list = CONFIG.week[d] || [];
    if (!list.length) continue; // solo los días que abre el estudio
    weekHtml += '<div class="day" role="row"><h3 role="columnheader">' + DAY_LONG[d] + '</h3>' +
      list.map(function (s) {
        var c = classById[s[1]];
        return '<div class="slot" role="cell"><strong>' + s[0] + '</strong><span>' + c.name + '</span></div>';
      }).join("") + '</div>';
  }
  if ($("#week")) $("#week").innerHTML = weekHtml;

  /* ---------- Planes ---------- */
  $("#planGrid").innerHTML = CONFIG.plans.map(function (p, i) {
    var per = p.sessions ? "Q" + money(Math.round(p.price / p.sessions)) + " por clase" : "Pago por sesión";
    return '<article class="plan reveal' + (p.featured ? " plan--featured" : "") + '">' +
      '<h3>' + p.name + '</h3>' +
      '<p class="plan__price">Q' + money(p.price) + ' <small>/ ' + (p.unit || "mes") + '</small></p>' +
      '<p class="plan__per">' + per + '</p><p class="plan__desc">' + p.desc + '</p>' +
      '<a class="btn btn--block" href="' +
      wa("Hola, me interesa el plan " + p.name + " (Q" + money(p.price) + ") de balletfit.") +
      '" target="_blank" rel="noopener" data-plan="' + i + '">Quiero este plan</a>' +
      '</article>';
  }).join("");

  /* ---------- Panel de ejemplo ---------- */
  var due = new Date(); due.setDate(due.getDate() + 12);
  if ($("#demoDue")) $("#demoDue").textContent = due.getDate() + " " + MONTH[due.getMonth()] + " (en 12 días)";
  $$(".chk").forEach(function (b) {
    b.addEventListener("click", function () {
      var on = b.getAttribute("aria-pressed") !== "true";
      b.setAttribute("aria-pressed", String(on));
      b.textContent = on ? "Asistió" : "Marcar";
    });
  });

  /* ---------- WhatsApp ---------- */
  $$("[data-wa]").forEach(function (a) {
    a.href = wa("Hola, quiero información sobre las clases de balletfit.");
    a.target = "_blank"; a.rel = "noopener";
  });
  $("#year").textContent = new Date().getFullYear();

  /* ---------- Videos del estudio ---------- */
  var clips = $$("video.clip");
  if (!reduce && "IntersectionObserver" in window) {
    var vio = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        var v = en.target;
        if (en.isIntersecting) { v.preload = "auto"; var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); }
        else v.pause();
      });
    }, { threshold: 0.25 });
    clips.forEach(function (v) { vio.observe(v); });
  }

  /* ---------- Clase de prueba (lógica de la base) ---------- */
  var daysEl = $("#days"), timesEl = $("#times"), form = $("#form"), statusEl = $("#status");
  var picked = { date: null, label: "", time: null };
  var levelSel = $("#levelSelect");
  CONFIG.classes.forEach(function (c) {
    var o = document.createElement("option"); o.textContent = c.name; levelSel.appendChild(o);
  });

  function iso(dt) { return dt.getFullYear() + "-" + String(dt.getMonth() + 1).padStart(2, "0") + "-" + String(dt.getDate()).padStart(2, "0"); }
  function chip(html, onClick) {
    var b = document.createElement("button");
    b.type = "button"; b.className = "chip"; b.innerHTML = html;
    b.setAttribute("aria-pressed", "false");
    b.addEventListener("click", function () { onClick(b); });
    return b;
  }
  function select(container, btn) {
    container.querySelectorAll(".chip").forEach(function (c) { c.setAttribute("aria-pressed", "false"); });
    btn.setAttribute("aria-pressed", "true");
  }
  function showTimes(slots) {
    timesEl.innerHTML = ""; picked.time = null;
    slots.forEach(function (s) {
      var label = s[0] + "<small>" + classById[s[1]].name + "</small>";
      timesEl.appendChild(chip(label, function (b) {
        picked.time = s[0]; select(timesEl, b);
        levelSel.value = classById[s[1]].name;
      }));
    });
  }
  var today = new Date();
  for (var k = 0; k < CONFIG.daysAhead; k++) {
    (function (dt) {
      var slots = CONFIG.week[dt.getDay()] || [];
      // Hoy: solo las clases que aún no empiezan (con 30 min de margen)
      if (iso(dt) === iso(today)) {
        var now = today.getHours() * 60 + today.getMinutes() + 30;
        slots = slots.filter(function (s) { var hm = s[0].split(":"); return +hm[0] * 60 + +hm[1] >= now; });
      }
      if (!slots.length) return;
      var label = DAY[dt.getDay()] + " " + dt.getDate() + " " + MONTH[dt.getMonth()];
      daysEl.appendChild(chip(DAY[dt.getDay()] + "<small>" + dt.getDate() + " " + MONTH[dt.getMonth()] + "</small>", function (b) {
        picked.date = iso(dt); picked.label = label; select(daysEl, b); showTimes(slots);
      }));
    })(new Date(today.getFullYear(), today.getMonth(), today.getDate() + k));
  }
  function say(el, html) { el.innerHTML = html; }

  /* Errores junto a cada campo: se anuncian, se enlazan al campo y se van al corregirlo */
  var ERR = { student: "Escribe tu nombre.", age: "Escribe tu edad, de 12 a 99 años.", level: "Elige una clase.", phone: "Escribe tu teléfono o WhatsApp." };
  function errFor(field, id, text) {
    var box = document.getElementById(id);
    if (!box) {
      box = document.createElement("span"); box.id = id; box.className = "field-err";
      field.insertAdjacentElement("afterend", box);
    }
    box.textContent = text || "";
    if (field.matches && field.matches("input, select")) {
      if (text) { field.setAttribute("aria-invalid", "true"); field.setAttribute("aria-describedby", id); }
      else { field.removeAttribute("aria-invalid"); field.removeAttribute("aria-describedby"); }
    }
  }
  $$("#form input, #form select").forEach(function (el) {
    ["input", "change"].forEach(function (ev) {
      el.addEventListener(ev, function () { if (el.checkValidity()) errFor(el, "err-" + el.name, ""); });
    });
  });
  daysEl.addEventListener("click", function () { errFor(daysEl, "err-days", ""); });
  timesEl.addEventListener("click", function () { errFor(timesEl, "err-times", ""); });
  var sendBtn = form.querySelector('button[type="submit"]');

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    say(statusEl, "");
    var first = null;
    if (!picked.date) { errFor(daysEl, "err-days", "Elige un día."); first = first || daysEl.querySelector(".chip"); }
    else if (!picked.time) { errFor(timesEl, "err-times", "Elige una hora."); first = first || timesEl.querySelector(".chip"); }
    $$("#form input, #form select").forEach(function (el) {
      var bad = !el.checkValidity();
      errFor(el, "err-" + el.name, bad ? ERR[el.name] : "");
      if (bad && !first) first = el;
    });
    if (first) { first.focus(); say(statusEl, "Revisa lo que falta."); return; }
    var f = new FormData(form);
    var data = { nombre: f.get("student"), edad: f.get("age"), clase: f.get("level"), telefono: f.get("phone"), fecha: picked.label, hora: picked.time };
    var msg = "Hola, quiero agendar una clase de prueba de balletfit.\n" +
      "Nombre: " + data.nombre + " (" + data.edad + " años)\n" +
      "Clase: " + data.clase + "\n" +
      "Día y hora: " + data.fecha + ", " + data.hora + "\n" +
      "Teléfono: " + data.telefono;
    var link = wa(msg);
    if (CONFIG.formEndpoint) {
      say(statusEl, "Enviando solicitud...");
      sendBtn.disabled = true; sendBtn.setAttribute("aria-busy", "true");
      fetch(CONFIG.formEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify(data)
      }).then(function (r) {
        if (!r.ok) throw new Error("fail");
        say(statusEl, "Solicitud enviada para " + data.fecha + ", " + data.hora + ". Te confirmaremos pronto.");
        form.reset();
      }).catch(function () {
        say(statusEl, 'No se pudo enviar. <a href="' + link + '" target="_blank" rel="noopener">Envíala por WhatsApp</a>.');
      }).then(function () { sendBtn.disabled = false; sendBtn.removeAttribute("aria-busy"); });
    } else {
      window.open(link, "_blank", "noopener");
      say(statusEl, "Se abrió WhatsApp con tu solicitud. Envía el mensaje para terminar.");
    }
  });

  /* ---------- Ingresar / crear cuenta (demostración) ---------- */
  var dlg = $("#login"), lf = $("#loginForm"), lStatus = $("#loginStatus"), lSubmit = $("#loginSubmit");
  $$('[data-open="login"]').forEach(function (b) {
    b.addEventListener("click", function (e) {
      e.preventDefault();
      if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", "");
    });
  });
  $$(".tabs button").forEach(function (t) {
    t.addEventListener("click", function () {
      var up = t.dataset.tab === "up";
      $$(".tabs button").forEach(function (o) { o.setAttribute("aria-selected", String(o === t)); });
      $(".only-up", lf).hidden = !up;
      lSubmit.textContent = up ? "Crear cuenta" : "Ingresar";
      say(lStatus, "");
    });
  });
  lf.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!lf.checkValidity()) { lf.reportValidity(); return; }
    say(lStatus, "Versión de demostración: así se verá tu panel.");
    setTimeout(function () {
      dlg.close();
      goTo(document.getElementById("como-funciona"));
    }, 900);
  });
})();

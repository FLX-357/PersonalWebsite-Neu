/* ==========================================================================
   Felix Bettenworth – Website, Neuentwurf 2 vom 16.12.2026
   --------------------------------------------------------------------------
   Inhalt:
     1  Helfer
     2  Sprache (Deutsch im HTML, Englisch aus texts.js)
     3  Pixel: schweben im Hintergrund und formen beim Scrollen Bilder
     4  Scroll-Motor: rechnet für jeden Abschnitt aus, wie weit man ist
     5  Start: Name, Sätze, Formen
     6  So entsteht eine Website: Beispielseite, tippender Code, Prüfung, Consent
     7  Ausprobieren: Abschnitte umsortieren, Fenster schmaler ziehen
     8  Leistungen: fahren seitlich vorbei
     9  Start des Ganzen
   Ohne Framework, ohne Bibliothek. Läuft so auf GitHub Pages.
   ========================================================================== */
(function () {
  "use strict";

  /* ---------- 1 Helfer ---------- */
  const ruhig = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const klemm = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const sanft = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const glatt = t => { t = klemm(t); return t * t * (3 - 2 * t); };
  // Jedes Pixel startet etwas versetzt: so läuft eine Welle durch die Form
  const versetzt = (m, r) => sanft(klemm(m * 1.6 - r * .6));
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));

  /* ---------- 2 Sprache ---------- */
  const T = window.TEXTE;
  let sprache = "de";
  const js = () => T.js[sprache];
  const deText = new Map(), deAlt = new Map(), deAria = new Map();
  $$("[data-i18n]").forEach(el => deText.set(el, el.innerHTML));
  $$("[data-i18n-alt]").forEach(el => deAlt.set(el, el.alt));
  $$("[data-i18n-aria]").forEach(el => deAria.set(el, el.getAttribute("aria-label")));
  const sprachKnopf = $("#sprache");
  const nachSprachwechsel = [];

  function spracheSetzen(l) {
    sprache = l;
    const en = l === "en";
    document.documentElement.lang = l;
    deText.forEach((de, el) => { const t = T.en[el.dataset.i18n]; el.innerHTML = en && t != null ? t : de; });
    deAlt.forEach((de, el) => { const t = T.en[el.dataset.i18nAlt]; el.alt = en && t ? t : de; });
    deAria.forEach((de, el) => { const t = T.en[el.dataset.i18nAria]; el.setAttribute("aria-label", en && t ? t : de); });
    sprachKnopf.textContent = js().sprachKnopf;
    sprachKnopf.setAttribute("aria-label", js().sprachLabel);
    sprachKnopf.lang = en ? "de" : "en";
    try { localStorage.setItem("sprache", l); } catch (e) { /* privates Fenster */ }
    nachSprachwechsel.forEach(f => f());
  }
  sprachKnopf.addEventListener("click", () => {
    spracheSetzen(sprache === "de" ? "en" : "de");
    messen();
    rahmen();
  });

  /* ---------- 3 Pixel ----------
     Ein <canvas> über die ganze Seite. Jedes Pixel hat einen Ruheplatz,
     um den es langsam treibt. Beim Scrollen durch den Start bekommen die
     meisten ein Ziel in einer Form (Code, Browser, Handy, Warenkorb,
     Tempo) und wandern von Form zu Form. Am Ende sagen sie "Hallo!".
     Die Maus schiebt sie zur Seite.                                     */
  const Pixel = (function () {
    const cv = $("#pixel");
    const g = cv.getContext("2d");
    const abtast = document.createElement("canvas");
    const ag = abtast.getContext("2d", { willReadFrequently: true });
    const FARBEN = ["rgba(242,244,243,.92)", "rgba(169,182,194,.6)", "rgba(111,168,220,.9)", "rgba(244,180,0,.95)", "rgba(242,244,243,.32)"];
    const ANTEIL_FORM = [.58, 0, .3, .12, 0];
    const ANTEIL_STERN = [0, .55, .12, .03, .3];
    let B = 0, H = 0, dpr = 1, N = 0, M = 0, schmal = false;
    let hx, hy, vx, vy, px, py, ox, oy, groesse, rang, reihen = [];
    let formen = [];
    let bereit = false, schriftDa = false, introStart = 0;
    const zustand = { start: 0, kontakt: 0 };
    const zeiger = { x: -9999, y: -9999, an: false };

    function anlegen() {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      const altB = B, altH = H;
      const nurLeiste = altB && altB === window.innerWidth && Math.abs(altH - window.innerHeight) < 140;
      B = window.innerWidth; H = window.innerHeight; schmal = B < 900;
      cv.width = Math.round(B * dpr); cv.height = Math.round(H * dpr);
      if (!N) {
        N = Math.round(klemm(B * Math.max(H, 700) / (schmal ? 210 : 500), 600, schmal ? 1600 : 3000));
        M = Math.round(N * .78);
        hx = new Float32Array(N); hy = new Float32Array(N); vx = new Float32Array(N); vy = new Float32Array(N);
        px = new Float32Array(N); py = new Float32Array(N); ox = new Float32Array(N); oy = new Float32Array(N);
        groesse = new Float32Array(N); rang = new Float32Array(N);
        const farbe = new Uint8Array(N);
        for (let i = 0; i < N; i++) {
          hx[i] = px[i] = Math.random() * B;
          hy[i] = py[i] = Math.random() * H;
          const w = Math.random() * Math.PI * 2, v = ruhig ? 0 : .04 + Math.random() * .1;
          vx[i] = Math.cos(w) * v; vy[i] = Math.sin(w) * v;
          groesse[i] = i < M ? 2.2 : 1.1 + Math.random() * .9;
          rang[i] = (i / M) * .55 + Math.random() * .45;
          // Form-Pixel hell und kräftig, die übrigen leise wie Sterne
          const anteil = i < M ? ANTEIL_FORM : ANTEIL_STERN;
          let r = Math.random(), f = 0;
          while (f < anteil.length - 1 && r > anteil[f]) { r -= anteil[f]; f++; }
          farbe[i] = f;
        }
        reihen = FARBEN.map((_, f) => Int32Array.from({ length: N }, (_, i) => i).filter(i => farbe[i] === f));
      } else if (altB) {
        for (let i = 0; i < N; i++) { hx[i] *= B / altB; hy[i] *= H / altH; }
      }
      if (!nurLeiste) formenBauen();
    }

    // Wo die Formen stehen: am Rechner rechts neben dem Text, am Handy oben
    const startFeld = () => B >= 900 ? { x: B * .5, y: H * .13, w: B * .45, h: H * .64 } : { x: B * .06, y: H * .1, w: B * .88, h: H * .4 };
    const kontaktFeld = () => B >= 900 ? { x: B * .56, y: H * .2, w: B * .38, h: H * .5 } : { x: B * .08, y: H * .09, w: B * .84, h: H * .24 };

    // Hilfen zum Zeichnen der Formen auf eine unsichtbare Fläche
    const passend = (w, h, ar) => { let b = w, hh = w / ar; if (hh > h) { hh = h; b = h * ar; } return { x: (w - b) / 2, y: (h - hh) / 2, b, h: hh }; };
    function rund(c, x, y, w, h, r) { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); }
    function linie(c, x1, y1, x2, y2) { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); }
    function berg(c, x, y, w, h) {
      c.beginPath(); c.moveTo(x + w * .08, y + h * .82); c.lineTo(x + w * .38, y + h * .4); c.lineTo(x + w * .56, y + h * .64);
      c.lineTo(x + w * .7, y + h * .5); c.lineTo(x + w * .92, y + h * .82); c.stroke();
      c.beginPath(); c.arc(x + w * .74, y + h * .26, Math.min(w, h) * .09, 0, Math.PI * 2); c.stroke();
    }
    function text(c, w, h, t, hoehe = 1) {
      c.textAlign = "center"; c.textBaseline = "middle";
      c.font = '800 100px "Big Shoulders", "Arial Narrow", sans-serif';
      const fs = Math.min(h * hoehe, 100 * w * .94 / c.measureText(t).width);
      c.font = `800 ${fs}px "Big Shoulders", "Arial Narrow", sans-serif`;
      c.fillText(t, w / 2, h / 2 + fs * .05);
    }
    const ZEICHNER = [
      (c, w, h) => {                                    // </> als klare Winkel
        const r = passend(w, h, 1.5), X = r.x, Y = r.y, b = r.b, hh = r.h;
        c.lineWidth = Math.max(3, b * .03);
        c.beginPath(); c.moveTo(X + b * .3, Y + hh * .14); c.lineTo(X + b * .05, Y + hh * .5); c.lineTo(X + b * .3, Y + hh * .86); c.stroke();
        c.beginPath(); c.moveTo(X + b * .7, Y + hh * .14); c.lineTo(X + b * .95, Y + hh * .5); c.lineTo(X + b * .7, Y + hh * .86); c.stroke();
        linie(c, X + b * .59, Y + hh * .04, X + b * .41, Y + hh * .96);
      },
      (c, w, h) => {                                    // Browser
        const r = passend(w, h, 1.42), lw = Math.max(2.5, r.b * .009), X = r.x, Y = r.y, b = r.b, hh = r.h;
        c.lineWidth = lw;
        rund(c, X + lw / 2, Y + lw / 2, b - lw, hh - lw, b * .03); c.stroke();
        linie(c, X, Y + hh * .11, X + b, Y + hh * .11);
        for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(X + b * (.05 + k * .035), Y + hh * .056, lw * 1.6, 0, 7); c.fill(); }
        rund(c, X + b * .07, Y + hh * .19, b * .86, hh * .36, 4); c.stroke();
        berg(c, X + b * .07, Y + hh * .19, b * .86, hh * .36);
        linie(c, X + b * .07, Y + hh * .635, X + b * .5, Y + hh * .635);
        const kw = (b * .86 - b * .06) / 3;
        for (let k = 0; k < 3; k++) { rund(c, X + b * .07 + k * (kw + b * .03), Y + hh * .72, kw, hh * .2, 4); c.stroke(); }
      },
      (c, w, h) => {                                    // Handy
        const r = passend(w, h, .5), lw = Math.max(2.5, r.b * .02), X = r.x, Y = r.y, b = r.b, hh = r.h;
        c.lineWidth = lw;
        rund(c, X + lw / 2, Y + lw / 2, b - lw, hh - lw, b * .16); c.stroke();
        rund(c, X + b * .36, Y + hh * .035, b * .28, hh * .03, hh * .015); c.fill();
        rund(c, X + b * .12, Y + hh * .11, b * .76, hh * .3, 6); c.stroke();
        berg(c, X + b * .12, Y + hh * .11, b * .76, hh * .3);
        linie(c, X + b * .14, Y + hh * .49, X + b * .8, Y + hh * .49);
        linie(c, X + b * .14, Y + hh * .545, X + b * .6, Y + hh * .545);
        rund(c, X + b * .12, Y + hh * .62, b * .5, hh * .065, hh * .033); c.stroke();
        rund(c, X + b * .12, Y + hh * .74, b * .34, hh * .14, 5); c.stroke();
        rund(c, X + b * .54, Y + hh * .74, b * .34, hh * .14, 5); c.stroke();
        linie(c, X + b * .38, Y + hh * .95, X + b * .62, Y + hh * .95);
      },
      (c, w, h) => {                                    // Warenkorb
        const r = passend(w, h, 1.2), lw = Math.max(2.5, r.b * .016), X = r.x, Y = r.y, b = r.b, hh = r.h;
        c.lineWidth = lw;
        c.beginPath();
        c.moveTo(X + b * .04, Y + hh * .3); c.lineTo(X + b * .17, Y + hh * .3);
        c.lineTo(X + b * .3, Y + hh * .74); c.lineTo(X + b * .84, Y + hh * .74);
        c.lineTo(X + b * .94, Y + hh * .4); c.lineTo(X + b * .22, Y + hh * .4);
        c.stroke();
        linie(c, X + b * .27, Y + hh * .57, X + b * .89, Y + hh * .57);
        for (const k of [.42, .58, .74]) linie(c, X + b * k, Y + hh * .42, X + b * k, Y + hh * .72);
        c.beginPath(); c.arc(X + b * .36, Y + hh * .88, b * .05, 0, 7); c.stroke();
        c.beginPath(); c.arc(X + b * .78, Y + hh * .88, b * .05, 0, 7); c.stroke();
        rund(c, X + b * .5, Y + hh * .02, b * .22, hh * .22, 4); c.stroke();
        linie(c, X + b * .61, Y + hh * .02, X + b * .61, Y + hh * .24);
      },
      (c, w, h) => {                                    // Tempo: Ring und 100
        const r = passend(w, h, 1), cx = r.x + r.b / 2, cy = r.y + r.h / 2, R = r.b * .42;
        c.lineWidth = r.b * .03;
        c.beginPath(); c.arc(cx, cy, R, Math.PI * .75, Math.PI * 2.25); c.stroke();
        c.textAlign = "center"; c.textBaseline = "middle";
        c.font = `800 ${R * .95}px "Big Shoulders", "Arial Narrow", sans-serif`;
        c.fillText("100", cx, cy + R * .06);
      }
    ];
    const HALLO = (c, w, h) => text(c, w, h, "Hallo!", 1);

    // Fester Zufall: dieselbe Form ergibt immer dieselbe Verteilung,
    // damit nichts durcheinanderfliegt, wenn sie neu berechnet wird
    function zufall(saat) {
      return () => { saat |= 0; saat = saat + 0x6D2B79F5 | 0; let t = Math.imul(saat ^ saat >>> 15, 1 | saat);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    }
    // Zeichnet eine Form und verteilt genau M Pixel darauf
    function abtasten(zeichne, feld, saat) {
      const rnd = zufall(saat);
      const q = Math.min(1, 560 / feld.w);
      const w = Math.max(20, Math.round(feld.w * q)), h = Math.max(20, Math.round(feld.h * q));
      abtast.width = w; abtast.height = h;
      ag.clearRect(0, 0, w, h);
      ag.fillStyle = ag.strokeStyle = "#fff"; ag.lineCap = ag.lineJoin = "round";
      zeichne(ag, w, h);
      const d = ag.getImageData(0, 0, w, h).data;
      const kand = [];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 127) kand.push(x, y);
      const n = kand.length / 2, ziel = new Float32Array(M * 2);
      const wahl = Array.from({ length: n }, (_, i) => i);
      for (let i = 0; i < Math.min(n, M); i++) { const j = i + Math.floor(rnd() * (n - i)); [wahl[i], wahl[j]] = [wahl[j], wahl[i]]; }
      const cx = feld.x + feld.w / 2, cy = feld.y + feld.h / 2;
      const pkt = [];
      for (let i = 0; i < M; i++) {
        const k = n ? (i < n ? wahl[i] : Math.floor(rnd() * n)) : 0;
        const x = n ? feld.x + (kand[k * 2] + rnd() - .5) / q : cx;
        const y = n ? feld.y + (kand[k * 2 + 1] + rnd() - .5) / q : cy;
        pkt.push([x, y, Math.atan2(y - cy, x - cx)]);
      }
      // Nach Winkel sortieren: Pixel i sitzt in jeder Form an einer ähnlichen Stelle
      pkt.sort((a, b) => a[2] - b[2]);
      pkt.forEach((p, i) => { ziel[i * 2] = p[0]; ziel[i * 2 + 1] = p[1]; });
      return ziel;
    }

    function formenBauen() {
      if (!schriftDa || !N) return;
      const f = startFeld();
      formen = ZEICHNER.map((z, k) => abtasten(z, f, 357 + k * 101));
      formen.push(abtasten(HALLO, kontaktFeld(), 9001));
      bereit = true;
    }

    function schritt(t) {
      const intro = ruhig ? 1 : (bereit ? klemm((t - introStart) / 1600) : 0);
      const p = zustand.start;
      const SEG = .19;
      let a = null, b = null, m = 0;
      if (bereit) {
        if (p < SEG * 4) {
          const k = Math.floor(p / SEG), tt = (p - k * SEG) / SEG;
          a = formen[k]; b = formen[k + 1]; m = glatt((tt - .3) / .5);
        } else {
          a = formen[4]; b = null; m = glatt((p - SEG * 4 - .02) / .15);
        }
      }
      const mk = bereit ? glatt((zustand.kontakt - .3) / .45) : 0;
      const hallo = formen[5];
      const folgen = ruhig ? 1 : .14;
      const R = B < 900 ? 80 : 120, R2 = R * R;
      const zx = zeiger.x, zy = zeiger.y, zan = zeiger.an && !ruhig;

      for (let i = 0; i < N; i++) {
        let x0 = hx[i] + vx[i], y0 = hy[i] + vy[i];
        if (x0 < -10) x0 = B + 10; else if (x0 > B + 10) x0 = -10;
        if (y0 < -10) y0 = H + 10; else if (y0 > H + 10) y0 = -10;
        hx[i] = x0; hy[i] = y0;
        let tx = x0, ty = y0;

        if (bereit && i < M) {
          const r = rang[i], j = i * 2;
          const mi = versetzt(m, r);
          const ax = a[j], ay = a[j + 1];
          const bx = b ? b[j] : x0, by = b ? b[j + 1] : y0;
          let sx = ax + (bx - ax) * mi, sy = ay + (by - ay) * mi;
          if (mi > 0 && mi < 1) {
            // kleiner Bogen statt gerader Linie: wirkt lebendiger
            const w = Math.sin(mi * Math.PI) * (r > .5 ? .2 : -.2);
            sx += -(by - ay) * w; sy += (bx - ax) * w;
          }
          const ii = versetzt(intro, r);
          tx = x0 + (sx - x0) * ii; ty = y0 + (sy - y0) * ii;
          if (!ruhig) { tx += Math.sin(t * .0012 + i * 1.7) * .7; ty += Math.cos(t * .001 + i * 2.3) * .7; }
          if (mk > 0) {
            const ki = versetzt(mk, r);
            tx += (hallo[j] - tx) * ki; ty += (hallo[j + 1] - ty) * ki;
          }
        }

        if (zan) {
          const dx = px[i] - zx, dy = py[i] - zy, d2 = dx * dx + dy * dy;
          if (d2 < R2 && d2 > .01) {
            const d = Math.sqrt(d2), f = (1 - d / R) * (1 - d / R) * R * .6;
            ox[i] += (dx / d * f - ox[i]) * .22; oy[i] += (dy / d * f - oy[i]) * .22;
          } else { ox[i] *= .93; oy[i] *= .93; }
        } else { ox[i] *= .93; oy[i] *= .93; }

        px[i] += (tx + ox[i] - px[i]) * folgen;
        py[i] += (ty + oy[i] - py[i]) * folgen;
      }
    }

    function malen() {
      g.clearRect(0, 0, cv.width, cv.height);
      // Außerhalb von Start und Kontakt treten die Pixel zurück
      const p = zustand.start;
      const ruhe = schmal ? .3 : .5;
      g.globalAlpha = p < .97 ? 1 : ruhe + (1 - ruhe) * glatt((zustand.kontakt - .2) / .4);
      for (let f = 0; f < reihen.length; f++) {
        g.fillStyle = FARBEN[f];
        const reihe = reihen[f];
        for (let k = 0; k < reihe.length; k++) {
          const i = reihe[k], s = Math.round(groesse[i] * dpr);
          g.fillRect(Math.round(px[i] * dpr - s / 2), Math.round(py[i] * dpr - s / 2), s, s);
        }
      }
    }

    function schleife(t) {
      schritt(t);
      malen();
      if (!ruhig) requestAnimationFrame(schleife);
    }

    window.addEventListener("pointermove", e => { zeiger.x = e.clientX; zeiger.y = e.clientY; zeiger.an = true; }, { passive: true });
    document.addEventListener("pointerleave", () => { zeiger.an = false; });
    window.addEventListener("touchmove", e => { const t = e.touches[0]; if (t) { zeiger.x = t.clientX; zeiger.y = t.clientY; zeiger.an = true; } }, { passive: true });
    window.addEventListener("touchend", () => { zeiger.an = false; }, { passive: true });

    return {
      anlegen,
      zustand,
      start() {
        anlegen();
        // Sofort loslegen. Ist die Schrift da, werden "100" und "Hallo!" neu gesetzt.
        schriftDa = true; formenBauen(); introStart = performance.now();
        if (document.fonts && document.fonts.load) {
          document.fonts.load('800 100px "Big Shoulders"').then(() => { formenBauen(); if (ruhig) schleife(0); }, () => {});
        }
        if (!ruhig) requestAnimationFrame(schleife); else schleife(0);
      },
      // ohne Animation (Bewegung reduzieren): nur nach dem Scrollen neu malen
      neuMalen() { if (ruhig) schleife(0); }
    };
  })();

  /* ---------- 4 Scroll-Motor ----------
     data-scene: hoher Abschnitt mit stehender Bühne. --p läuft von 0
                 (Abschnitt beginnt oben) bis 1 (Abschnitt ist durch).
     data-view:  normales Element. --v läuft von 0 (taucht unten auf)
                 bis 1 (steht bei gut einem Drittel der Fensterhöhe).   */
  const nav = $("#nav");
  const szenen = $$("[data-scene]").map(el => ({ el, name: el.dataset.scene, oben: 0, laenge: 1, p: -1 }));
  const ansichten = $$("[data-view]").map(el => ({ el, v: -1 }));
  const arbeit = {};
  const zeitleiste = $(".zeitleiste");
  const wegPunkte = $$(".zeitleiste li");
  const kontakt = $("#kontakt");
  let tickt = false;

  function messen() {
    const y = window.scrollY;
    szenen.forEach(s => {
      s.oben = s.el.getBoundingClientRect().top + y;
      s.laenge = Math.max(1, s.el.offsetHeight - window.innerHeight);
      s.p = -1;
    });
    ansichten.forEach(a => { a.v = -1; });
    leistMessen();
  }

  function rahmen() {
    tickt = false;
    const y = window.scrollY, h = window.innerHeight;
    for (const s of szenen) {
      const p = klemm((y - s.oben) / s.laenge);
      if (p !== s.p) {
        s.p = p;
        s.el.style.setProperty("--p", p.toFixed(4));
        if (arbeit[s.name]) arbeit[s.name](p, s.el);
      }
    }
    for (const a of ansichten) {
      const r = a.el.getBoundingClientRect();
      if (r.bottom < -200 || r.top > h + 200) continue;
      const v = klemm((h - r.top) / (h * .7));
      if (Math.abs(v - a.v) > .0005) {
        a.v = v;
        a.el.style.setProperty("--v", v.toFixed(4));
        if (a.el === kontakt) Pixel.zustand.kontakt = v;
      }
    }
    // Werdegang: die Linie wächst mit, erreichte Jahre leuchten auf
    const zr = zeitleiste.getBoundingClientRect();
    if (zr.bottom > -100 && zr.top < h + 100) {
      zeitleiste.style.setProperty("--lauf", klemm((h * .6 - zr.top) / zr.height).toFixed(4));
      wegPunkte.forEach(li => li.classList.toggle("erreicht", li.getBoundingClientRect().top < h * .6));
    }
    nav.classList.toggle("fest", y > 40);
    Pixel.neuMalen();
  }
  function anstossen() { if (!tickt) { tickt = true; requestAnimationFrame(rahmen); } }
  window.addEventListener("scroll", anstossen, { passive: true });
  let groesseTimer = 0;
  window.addEventListener("resize", () => {
    messen(); anstossen();
    clearTimeout(groesseTimer);
    groesseTimer = setTimeout(() => { Pixel.anlegen(); messen(); rahmen(); }, 200);
  });

  /* ---------- 5 Start ---------- */
  const saetze = $$(".start-satz");
  arbeit.start = (p, el) => {
    Pixel.zustand.start = p;
    el.style.setProperty("--weg", glatt((p - .05) / .08).toFixed(4));
    const k = p < .12 ? 0 : Math.min(4, Math.floor((p + .07) / .19));
    saetze.forEach(s => s.classList.toggle("aktiv", +s.dataset.i === k && p < .9));
  };

  /* ---------- 6 So entsteht eine Website ---------- */
  const vorlage = $("#demoVorlage");
  const bauInhalt = $("#bauInhalt");
  bauInhalt.append(vorlage.content.cloneNode(true));
  const demo = $(".demo", bauInhalt);
  // Der Banner soll am Fenster kleben, nicht an der Seite darin
  const banner = $(".d-consent", demo);
  bauInhalt.append(banner);

  const buehne = $(".bau-buehne");
  const schrittTexte = $$(".schritt-text");
  const schrittKnoepfe = $$(".schritte button");
  const bauBrowser = $("#bauBrowser");
  const bauBreite = $("#bauBreite");
  const vorschau = $(".bau-vorschau");
  const codeEl = $("#code");
  const dateiname = $("#dateiname");
  const pruefung = $(".pruefung");
  const ringZahlen = $$(".ring b");
  const ereignisse = $$("#ereignisse li");

  // Der Code, der in jedem Schritt "getippt" wird
  const CODE = [
    ["index.html", `<header>
  <a class="logo" href="/">Elbhang Kaffee</a>
  <nav>
    <a href="#karte">Karte</a>
    <a href="#roesterei">Rösterei</a>
    <a href="#anfahrt">Anfahrt</a>
  </nav>
</header>
<main>
  <section class="start">
    <h1>Kaffee mit Blick auf die Elbe.</h1>
    <a class="knopf" href="#karte">Zur Karte</a>
  </section>
  <section id="karte" class="karte">…</section>
</main>`],
    ["style.css", `:root {
  --espresso: #2B1D16;
  --hafer: #F4EEE6;
  --rhabarber: #B8475F;
}
body {
  background: var(--hafer);
  color: var(--espresso);
}
h1, h2 { font-family: Georgia, serif; }
.knopf {
  background: var(--espresso);
  color: var(--hafer);
  border-radius: 999px;
}`],
    ["index.html", `<img src="elbe.avif"
     alt="Blick aus dem Café auf die Elbe"
     width="1600" height="900">

<article class="gericht">
  <img src="flat-white.avif" loading="lazy"
       alt="Flat White und Franzbrötchen">
  <h3>Flat White und Franzbrötchen</h3>
  <p class="preis">6,90 €</p>
</article>`],
    ["style.css", `.gerichte {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 2rem;
}
/* Wird das Fenster schmal, stapelt sich alles */
@container (width < 640px) {
  nav { display: none; }
  .start { aspect-ratio: 4 / 5; }
  .gerichte { grid-template-columns: 1fr; }
}`],
    ["index.html", `<head>
  <title>Elbhang Kaffee | Café in Wedel</title>
  <meta name="description"
    content="Frisch gerösteter Kaffee mit
             Blick auf die Elbe.">
  <link rel="preload" href="elbe.avif" as="image">
  <script type="application/ld+json">
    { "@type": "CafeOrCoffeeShop",
      "name": "Elbhang Kaffee" }
  </script>
</head>`],
    ["consent.js", `// Erst mal nichts erlauben
gtag('consent', 'default', {
  analytics_storage: 'denied',
  ad_storage: 'denied'
});

erlauben.addEventListener('click', () => {
  gtag('consent', 'update', {
    analytics_storage: 'granted'
  });
});`]
  ];

  // Kleiner Farbgeber für den Code: zerlegt den Text in Stücke mit Klasse
  const MUSTER = /(<!--[\s\S]*?-->|\/\*[\s\S]*?\*\/|\/\/[^\n]*)|("[^"\n]*"|'[^'\n]*')|(<\/?[A-Za-z][\w-]*|\/?>)|(\b(?:const|let|function|return|true|false|null)\b|=>)|(#[0-9A-Fa-f]{3,8}\b|\b\d+(?:[.,]\d+)?(?:px|rem|em|fr|svh|vw|%|s)?\b)|([A-Za-z_-]+(?==)|[A-Za-z_-]+(?=\s*:(?!\/)))/g;
  const KLASSE = [null, "t-kom", "t-str", "t-tag", "t-key", "t-zahl", "t-attr"];
  function zerlegen(code) {
    const teile = [];
    let zuletzt = 0, m;
    MUSTER.lastIndex = 0;
    while ((m = MUSTER.exec(code))) {
      if (m.index > zuletzt) teile.push([code.slice(zuletzt, m.index), null]);
      const gruppe = m.findIndex((x, k) => k > 0 && x !== undefined);
      teile.push([m[0], KLASSE[gruppe]]);
      zuletzt = m.index + m[0].length;
    }
    if (zuletzt < code.length) teile.push([code.slice(zuletzt), null]);
    return teile;
  }
  const schutz = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const ZERLEGT = CODE.map(([, c]) => ({ teile: zerlegen(c), laenge: c.length }));
  let codeStand = -1;
  function codeZeigen(i, anzahl) {
    if (anzahl === codeStand) return;
    codeStand = anzahl;
    let rest = anzahl, html = "";
    for (const [t, k] of ZERLEGT[i].teile) {
      if (rest <= 0) break;
      const stueck = schutz(t.slice(0, rest));
      html += k ? `<span class="${k}">${stueck}</span>` : stueck;
      rest -= t.length;
    }
    codeEl.innerHTML = html + '<span class="cursor"></span>';
  }

  // Einwilligung im Beispiel: null = noch nicht gefragt
  let einwilligung = null;
  let ereignisLp = 0;
  function protokollZeigen() {
    ereignisse.forEach(li => {
      const da = ereignisLp >= parseFloat(li.dataset.ab);
      li.classList.toggle("da", da);
      li.classList.toggle("gesendet", da && einwilligung === true);
      li.classList.toggle("blockiert", da && einwilligung !== true);
      li.querySelector("em").textContent = !da ? "" : einwilligung === true ? js().gesendet : einwilligung === false ? js().blockiert : js().wartet;
    });
  }
  $(".d-ja", banner).addEventListener("click", () => { einwilligung = true; banner.classList.remove("offen"); protokollZeigen(); });
  $(".d-nein", banner).addEventListener("click", () => { einwilligung = false; banner.classList.remove("offen"); protokollZeigen(); });
  $("#consentNeu").addEventListener("click", () => { einwilligung = null; banner.classList.add("offen"); protokollZeigen(); });
  nachSprachwechsel.push(protokollZeigen);

  let bauI = -1;
  const karteEl = $(".d-karte", demo);
  arbeit.bau = p => {
    const x = p * 6;
    const i = Math.min(5, Math.floor(x));
    const lp = ruhig ? 1 : klemm((x - i) / .8);
    if (i !== bauI) {
      bauI = i;
      buehne.dataset.schritt = i;
      schrittTexte.forEach((s, k) => s.classList.toggle("aktiv", k === i));
      schrittKnoepfe.forEach((b, k) => (k === i ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current")));
      demo.dataset.stufe = i === 0 ? 1 : i === 1 ? 2 : 3;
      dateiname.textContent = CODE[i][0];
      codeStand = -1;
      if (i !== 3) { bauBrowser.style.transition = ""; bauBrowser.style.width = ""; bauBreite.textContent = ""; }
      if (i !== 2) demo.style.setProperty("--hoch", 0);
      if (i !== 5) banner.classList.remove("offen");
    }
    codeZeigen(i, Math.round(ZERLEGT[i].laenge * klemm(lp / .6)));

    if (i === 2) {
      // Beim Einfügen der Inhalte fährt die Beispielseite bis zur Karte
      const max = Math.max(0, demo.scrollHeight - bauInhalt.clientHeight);
      const ziel = Math.min(max, karteEl.offsetTop - 12);
      demo.style.setProperty("--hoch", Math.round(sanft(klemm((lp - .2) / .6)) * ziel));
    }
    if (i === 3) {
      // Das Fenster wird mit dem Scrollen zum Handy
      const voll = vorschau.clientWidth;
      const w = Math.round(voll - (voll - Math.min(375, voll)) * sanft(klemm((lp - .08) / .6)));
      bauBrowser.style.transition = "none";
      bauBrowser.style.width = w + "px";
      bauBreite.textContent = w + " px";
    }
    if (i === 4) {
      const z = sanft(klemm((lp - .05) / .55));
      pruefung.style.setProperty("--zaehl", z.toFixed(3));
      ringZahlen.forEach(b => { b.textContent = Math.round(+b.closest(".ring").style.getPropertyValue("--wert") * z); });
    }
    if (i === 5) {
      if (einwilligung === null && lp > .08) banner.classList.add("offen");
      ereignisLp = lp;
      protokollZeigen();
    }
  };
  schrittKnoepfe.forEach((b, k) => b.addEventListener("click", () => {
    const s = szenen.find(x => x.name === "bau");
    window.scrollTo({ top: s.oben + s.laenge * (k + .62) / 6, behavior: ruhig ? "auto" : "smooth" });
  }));

  /* ---------- 7 Ausprobieren ---------- */
  const spielInhalt = $("#spielInhalt");
  spielInhalt.append(vorlage.content.cloneNode(true));
  const demo2 = $(".demo", spielInhalt);
  demo2.dataset.stufe = 3;
  $(".d-consent", demo2).remove();
  $$("img", demo2).forEach(im => { im.loading = "lazy"; });
  const liste = $("#bloecke");
  const sektion = name => $(`[data-block="${name}"]`, demo2);

  function anwenden() {
    $$("li", liste).forEach((li, k) => {
      const s = sektion(li.dataset.block);
      const an = $("input", li).checked;
      s.style.order = k + 1;
      s.hidden = !an;
      li.classList.toggle("aus", !an);
    });
    $(".d-fuss", demo2).style.order = 99;
  }
  function verschieben(li, richtung) {
    const nachbar = richtung < 0 ? li.previousElementSibling : li.nextElementSibling;
    if (!nachbar) return false;
    const vorher = nachbar.getBoundingClientRect().top;
    if (richtung < 0) liste.insertBefore(li, nachbar); else liste.insertBefore(nachbar, li);
    // Der Nachbar rutscht weich an seinen neuen Platz
    const nachher = nachbar.getBoundingClientRect().top;
    nachbar.style.transition = "none";
    nachbar.style.transform = `translateY(${vorher - nachher}px)`;
    requestAnimationFrame(() => requestAnimationFrame(() => { nachbar.style.transition = ""; nachbar.style.transform = ""; }));
    anwenden();
    return true;
  }
  function zeigeAbschnitt(li) {
    const s = sektion(li.dataset.block);
    if (!s.hidden) spielInhalt.scrollTo({ top: Math.max(0, s.offsetTop - 60), behavior: ruhig ? "auto" : "smooth" });
  }
  let zug = null;
  liste.addEventListener("pointerdown", e => {
    const griffEl = e.target.closest(".greifer");
    if (!griffEl || e.button > 0) return;
    e.preventDefault();
    const li = griffEl.closest("li");
    griffEl.setPointerCapture(e.pointerId);
    zug = { li, y0: e.clientY };
    li.classList.add("zieht");
  });
  liste.addEventListener("pointermove", e => {
    if (!zug) return;
    const { li } = zug;
    let dy = e.clientY - zug.y0;
    const schritt = li.offsetHeight + 8;
    while (dy > schritt / 2 && verschieben(li, 1)) { zug.y0 += schritt; dy -= schritt; }
    while (dy < -schritt / 2 && verschieben(li, -1)) { zug.y0 -= schritt; dy += schritt; }
    li.style.transform = `translateY(${dy}px)`;
  });
  function zugEnde() {
    if (!zug) return;
    const { li } = zug;
    zug = null;
    li.classList.remove("zieht");
    li.style.transform = "";
    zeigeAbschnitt(li);
  }
  liste.addEventListener("pointerup", zugEnde);
  liste.addEventListener("pointercancel", zugEnde);
  liste.addEventListener("keydown", e => {
    const griffEl = e.target.closest(".greifer");
    if (!griffEl || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
    e.preventDefault();
    const li = griffEl.closest("li");
    if (verschieben(li, e.key === "ArrowUp" ? -1 : 1)) { griffEl.focus(); zeigeAbschnitt(li); }
  });
  liste.addEventListener("change", e => {
    anwenden();
    const li = e.target.closest("li");
    if (li && e.target.checked) zeigeAbschnitt(li);
  });
  anwenden();

  // Fenster schmaler und breiter ziehen
  const spielFeld = $("#spielFeld");
  const spielBrowser = $("#spielBrowser");
  const griff = $("#griff");
  const spielBreite = $("#spielBreite");
  const geraete = $$(".geraete button");
  const MIN = 320;
  function breiteSetzen(w, sofort) {
    const max = spielFeld.clientWidth;
    w = Math.round(klemm(w, Math.min(MIN, max), max));
    spielBrowser.classList.toggle("zieht", !!sofort);
    spielFeld.style.setProperty("--breite", w + "px");
    spielBrowser.style.setProperty("--breite", w + "px");
    griff.setAttribute("aria-valuemax", max);
  }
  function breiteZeigen() {
    const w = Math.round(spielBrowser.offsetWidth);
    const art = w < 640 ? js().handy : w < 1000 ? js().tablet : js().desktop;
    spielBreite.textContent = `${w} px, ${art}`;
    griff.setAttribute("aria-valuenow", w);
    griff.setAttribute("aria-valuetext", `${w} px, ${art}`);
    const max = spielFeld.clientWidth;
    geraete.forEach(b => {
      const z = Math.min(+b.dataset.breite, max);
      b.setAttribute("aria-pressed", Math.abs(z - w) < 4 ? "true" : "false");
    });
  }
  new ResizeObserver(breiteZeigen).observe(spielBrowser);
  nachSprachwechsel.push(breiteZeigen);
  let ziehen = null;
  griff.addEventListener("pointerdown", e => {
    if (e.button > 0) return;
    e.preventDefault();
    griff.setPointerCapture(e.pointerId);
    ziehen = { x0: e.clientX, w0: spielBrowser.offsetWidth };
  });
  griff.addEventListener("pointermove", e => { if (ziehen) breiteSetzen(ziehen.w0 + e.clientX - ziehen.x0, true); });
  const ziehenEnde = () => { ziehen = null; spielBrowser.classList.remove("zieht"); };
  griff.addEventListener("pointerup", ziehenEnde);
  griff.addEventListener("pointercancel", ziehenEnde);
  griff.addEventListener("keydown", e => {
    const s = e.shiftKey ? 80 : 20;
    const d = { ArrowLeft: -s, ArrowDown: -s, ArrowRight: s, ArrowUp: s }[e.key];
    if (d) { e.preventDefault(); breiteSetzen(spielBrowser.offsetWidth + d, false); }
    if (e.key === "Home") { e.preventDefault(); breiteSetzen(MIN, false); }
    if (e.key === "End") { e.preventDefault(); breiteSetzen(9999, false); }
  });
  geraete.forEach(b => b.addEventListener("click", () => breiteSetzen(+b.dataset.breite, false)));

  /* ---------- 8 Leistungen ---------- */
  const spur = $("#leistSpur");
  const leistungen = $$(".leistung", spur);
  const korbZahl = $("#korbZahl");
  let leistMax = 0, korbStand = -1;
  function leistMessen() { leistMax = Math.max(0, spur.scrollWidth - document.documentElement.clientWidth); }
  arbeit.leistungen = p => {
    const x = p * leistMax;
    spur.style.setProperty("--x", x.toFixed(1));
    const b = document.documentElement.clientWidth;
    leistungen.forEach(l => {
      const links = l.offsetLeft - x;
      l.style.setProperty("--v", klemm((b - links) / (b * .55)).toFixed(3));
    });
    // Warenkorb füllt sich, wenn die Shop-Karte hereinfährt
    const shop = leistungen[1];
    const n = Math.round(klemm(((b - (shop.offsetLeft - x)) / (b * .55) - .45) * 2) * 3);
    if (n !== korbStand) {
      korbStand = n;
      korbZahl.textContent = n;
      korbZahl.style.setProperty("--puls", 1.35);
      setTimeout(() => korbZahl.style.setProperty("--puls", 1), 180);
    }
  };

  /* ---------- 9 Start ---------- */
  $("#jahr").textContent = new Date().getFullYear();
  let gespeichert = null;
  try { gespeichert = localStorage.getItem("sprache"); } catch (e) { /* egal */ }
  spracheSetzen(gespeichert || ((navigator.language || "de").toLowerCase().startsWith("de") ? "de" : "en"));

  Pixel.start();
  messen();
  breiteSetzen(9999, true);
  requestAnimationFrame(() => spielBrowser.classList.remove("zieht"));
  rahmen();
  window.addEventListener("load", () => { messen(); rahmen(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { messen(); anstossen(); });
})();

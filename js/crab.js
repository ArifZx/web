/* Pixel crab for the footer, rendered with PixiJS (MIT).
   Loaded lazily by js/main.js when the footer comes near the viewport.
   Tap the sand to drop a fish; the crab runs over and eats it. Tap the crab to make it hop. */
import { Application, Container, Graphics } from "./vendor/pixi/pixi.js?v=8.24.0";

const PX = 4; // screen pixels per crab pixel
const FPX = 3; // screen pixels per fish/heart pixel
const W = 20; // crab sprite width (sprite pixels)
const H = 11; // crab sprite height
const COLORS = { O: 0xf74c00, o: 0xb83300, K: 0x18181b, B: 0x5b8cff, b: 0x3a63d8, R: 0xff6b5b };

const CLAW_OPEN = [".O.O............O.O.", ".OOO............OOO."];
const CLAW_SHUT = ["..O..............O..", ".OOO............OOO."];
const BODY = [
  "..O....O....O....O..",
  "..O....O....O....O..",
  "...O.OOOOOOOOOO.O...",
  "....OOOOOOOOOOOO....",
  "...OOOOOOOOOOOOOO...",
  "...OOOOOooooOOOOO...",
  "....OOOOOOOOOOOO....",
];
const EYES = [".......K....K......."];
const LEGS_A = ["...O.O.O....O.O.O...", "..O.O.O......O.O.O.."];
const LEGS_B = ["....O.O.O..O.O.O....", "....O.O.O..O.O.O...."];

const FISH = [".BB..b", "BKBBBb", "BBBBBb", ".BB..b"];
const HEART = ["RR.RR", "RRRRR", ".RRR.", "..R.."];

const MAX_FOOD = 6;
const BITES = 3;

function sprite(rows, y0 = 0) {
  const g = new Graphics();
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const c = row[x];
      if (c === ".") { x++; continue; }
      let e = x;
      while (e < row.length && row[e] === c) e++;
      g.rect(x, y + y0, e - x, 1).fill(COLORS[c]);
      x = e;
    }
  });
  return g;
}

const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export async function mountCrab(host) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const app = new Application();
  await app.init({
    resizeTo: host,
    backgroundAlpha: 0,
    antialias: false,
    autoDensity: true,
    resolution: Math.min(window.devicePixelRatio || 1, 2),
    // WebGPU when the browser supports it; Pixi falls back to WebGL otherwise.
    preference: "webgpu",
    roundPixels: true,
  });
  app.canvas.setAttribute("aria-hidden", "true");
  host.appendChild(app.canvas);
  host.classList.add("ready");
  host.dataset.renderer = app.renderer.name; // "webgpu" or "webgl" (handy in DevTools)

  const ground = () => app.screen.height - 18;

  /* ---- HUD (plain HTML over the canvas) ---- */
  const hud = document.createElement("div");
  hud.className = "crab-hud pixel";
  hud.setAttribute("aria-hidden", "true");
  hud.innerHTML = '<span class="crab-hint">Tap to feed the crab</span><span class="crab-fed" hidden>Fed <b>0</b></span>';
  host.appendChild(hud);
  const hint = hud.querySelector(".crab-hint");
  const fedEl = hud.querySelector(".crab-fed");
  const fedNum = fedEl.querySelector("b");
  let fed = 0;
  try { fed = parseInt(localStorage.getItem("arifz-crab-fed") || "0", 10) || 0; } catch (e) { fed = 0; }
  if (fed > 0) { fedNum.textContent = fed; fedEl.hidden = false; }

  /* ---- scene ---- */
  const crab = new Container();
  const foodLayer = new Container();
  const fx = new Container();
  const shadow = new Graphics().ellipse(0, 0, 34, 5).fill({ color: 0x18181b, alpha: 0.12 });
  const art = new Container();
  art.scale.set(PX);
  art.position.set((-W * PX) / 2, -H * PX);

  const clawOpen = sprite(CLAW_OPEN);
  const clawShut = sprite(CLAW_SHUT);
  const body = sprite(BODY, 2);
  const eyes = sprite(EYES, 2);
  const legsA = sprite(LEGS_A, 9);
  const legsB = sprite(LEGS_B, 9);
  art.addChild(legsA, legsB, body, eyes, clawOpen, clawShut);
  crab.addChild(shadow, art);
  app.stage.addChild(crab, foodLayer, fx);

  /* ---- state ---- */
  const s = {
    x: app.screen.width * 0.25,
    dir: 1,
    mode: "walk", // walk | idle | eat
    timer: rand(1.5, 3.5),
    legT: 0,
    step: false,
    blink: rand(2, 5),
    snap: 0,
    snapT: 0,
    hop: 0,
    vy: 0,
    meal: null,
    biteT: 0,
    chew: 0,
  };
  const foods = [];

  function pose() {
    legsA.visible = !s.step;
    legsB.visible = s.step;
    const shut = s.snap > 0 && Math.floor(s.snapT / 0.14) % 2 === 1;
    clawOpen.visible = !shut;
    clawShut.visible = shut;
    eyes.visible = s.blink > 0.12;
    const bob = (s.step && s.mode === "walk" ? 2 : 0) + (s.chew > 0 ? 2 : 0);
    crab.position.set(Math.round(s.x), Math.round(ground() - s.hop - bob));
    shadow.scale.set(1 - Math.min(s.hop, 60) / 120);
    shadow.y = s.hop + bob;
  }

  /* ---- particles ---- */
  function particle(g, x, y, vx, vy, life) {
    g.position.set(x, y);
    g.vx = vx; g.vy = vy; g.life = life;
    fx.addChild(g);
  }
  function spawnBubbles(x) {
    for (let i = 0; i < 6; i++) {
      const g = new Graphics().circle(0, 0, rand(2.5, 5)).stroke({ width: 2, color: COLORS.B, alpha: 0.9 });
      particle(g, x + rand(-26, 26), ground() - H * PX - rand(4, 16), rand(-12, 12), rand(-70, -40), rand(0.8, 1.3));
    }
  }
  function spawnHearts(x) {
    for (let i = 0; i < 3; i++) {
      const g = sprite(HEART);
      g.scale.set(FPX);
      g.pivot.set(2.5, 2);
      particle(g, x + (i - 1) * 22 + rand(-4, 4), ground() - H * PX - 8 - i * 6, rand(-8, 8), rand(-60, -45), 1 + i * 0.15);
    }
  }
  function spawnCrumbs(x, y) {
    for (let i = 0; i < 4; i++) {
      const g = new Graphics().rect(-1.5, -1.5, 3, 3).fill(COLORS.B);
      particle(g, x + rand(-8, 8), y - rand(4, 10), rand(-50, 50), rand(-90, -40), 0.45);
      g.gravity = true;
    }
  }

  /* ---- food ---- */
  function dropFood(x, y) {
    if (foods.length >= MAX_FOOD) return;
    const c = new Container();
    const stages = [6, 4, 2].map((n) => {
      const g = sprite(FISH.map((r) => r.slice(0, n)));
      g.scale.set(FPX);
      g.position.set(-3 * FPX, -4 * FPX);
      c.addChild(g);
      return g;
    });
    stages.forEach((g, i) => { g.visible = i === 0; });
    const f = { c, stages, x, x0: x, y, vy: 0, landed: false, bites: 0, t: rand(0, 6) };
    c.position.set(x, y);
    foodLayer.addChild(c);
    foods.push(f);
    hint.hidden = true;
  }
  function removeFood(f) {
    const i = foods.indexOf(f);
    if (i >= 0) foods.splice(i, 1);
    f.c.destroy({ children: true });
  }
  function nearestFood() {
    let best = null, bd = Infinity;
    for (const f of foods) {
      const d = Math.abs(f.x - s.x) + (f.landed ? 0 : 40); // prefer food that already landed
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  }
  function addFed() {
    fed++;
    fedNum.textContent = fed;
    fedEl.hidden = false;
    try { localStorage.setItem("arifz-crab-fed", String(fed)); } catch (e) { /* private mode */ }
  }

  function hop(power = 300) {
    if (s.hop > 0) return;
    s.vy = power;
  }

  /* ---- input: tap the crab = hop, tap elsewhere = drop a fish ---- */
  app.stage.eventMode = "static";
  app.stage.hitArea = app.screen;
  app.stage.cursor = "pointer";
  if (!reduce) {
    app.stage.on("pointerdown", (e) => {
      const p = e.global;
      if (Math.abs(p.x - s.x) < 46 && p.y > ground() - 64) {
        hop();
        s.snap = 0.9;
        s.snapT = 0;
        spawnBubbles(s.x);
      } else {
        dropFood(clamp(p.x, 40, app.screen.width - 40), clamp(p.y, 8, ground() - 12));
      }
    });
  }

  /* ---- loop ---- */
  app.ticker.add((t) => {
    const dt = Math.min(t.deltaMS / 1000, 0.05);
    const w = app.screen.width;
    const gy = ground();

    s.blink -= dt;
    if (s.blink < 0) s.blink = rand(2.5, 5.5);
    if (s.snap > 0) { s.snap -= dt; s.snapT += dt; }
    if (s.chew > 0) s.chew -= dt;

    if (s.vy !== 0 || s.hop > 0) {
      s.hop += s.vy * dt;
      s.vy -= 1100 * dt;
      if (s.hop <= 0) { s.hop = 0; s.vy = 0; }
    }

    // falling fish
    for (const f of foods) {
      if (f.landed) continue;
      f.t += dt;
      f.vy = Math.min(f.vy + 700 * dt, 420);
      f.y += f.vy * dt;
      f.x = clamp(f.x0 + Math.sin(f.t * 7) * 3, 40, w - 40);
      if (f.y >= gy) { f.y = gy; f.landed = true; f.x0 = f.x; }
      f.c.position.set(Math.round(f.x), Math.round(f.y));
    }

    if (s.mode === "eat") {
      const f = s.meal;
      s.biteT -= dt;
      if (!f || !foods.includes(f)) {
        s.mode = "idle"; s.timer = 0.3; s.meal = null;
      } else if (s.biteT <= 0) {
        f.bites++;
        s.chew = 0.12;
        s.snap = 0.3; s.snapT = 0.14;
        spawnCrumbs(f.x, gy);
        if (f.bites >= BITES) {
          removeFood(f);
          s.meal = null;
          addFed();
          spawnHearts(s.x);
          hop(220);
          s.mode = "idle";
          s.timer = foods.length ? 0.35 : rand(1.2, 2);
        } else {
          f.stages.forEach((g, i) => { g.visible = i === f.bites; });
          s.biteT = 0.32;
        }
      }
    } else {
      const f = nearestFood();
      if (f) {
        // hungry: run to the nearest fish
        const dx = f.x - s.x;
        if (f.landed && Math.abs(dx) < 4) {
          s.mode = "eat";
          s.meal = f;
          s.biteT = 0.2;
          s.step = false;
        } else if (Math.abs(dx) >= 4) {
          s.mode = "walk";
          s.dir = dx > 0 ? 1 : -1;
          s.x += s.dir * Math.min(160 * dt, Math.abs(dx));
          s.legT += dt;
          if (s.legT > 0.06) { s.legT = 0; s.step = !s.step; }
        } else {
          s.step = false; // waiting under a falling fish
          if (s.snap <= 0) { s.snap = 0.3; s.snapT = 0; }
        }
      } else if (s.mode === "walk") {
        s.x += s.dir * 48 * dt;
        if (s.x < 50) { s.x = 50; s.dir = 1; }
        if (s.x > w - 50) { s.x = w - 50; s.dir = -1; }
        s.legT += dt;
        if (s.legT > 0.12) { s.legT = 0; s.step = !s.step; }
        s.timer -= dt;
        if (s.timer < 0) {
          s.mode = "idle";
          s.timer = rand(1, 2.6);
          s.step = false;
          if (Math.random() < 0.5) { s.snap = 0.8; s.snapT = 0; }
        }
      } else {
        s.timer -= dt;
        if (s.timer < 0) {
          s.mode = "walk";
          s.timer = rand(1.5, 4);
          if (Math.random() < 0.5) s.dir *= -1;
        }
      }
    }
    s.x = clamp(s.x, 40, w - 40);

    for (let i = fx.children.length - 1; i >= 0; i--) {
      const p = fx.children[i];
      p.life -= dt;
      if (p.gravity) p.vy += 500 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.alpha = clamp(p.life * 1.6, 0, 1);
      if (p.life <= 0) p.destroy();
    }

    pose();
  });

  pose();
  if (reduce) {
    hint.hidden = true;
    s.x = app.screen.width / 2;
    pose();
    app.render();
    app.ticker.stop();
    return;
  }

  // Pause rendering when the footer is off screen.
  new IntersectionObserver((entries) => {
    if (entries[0].isIntersecting) app.ticker.start();
    else app.ticker.stop();
  }).observe(host);
}

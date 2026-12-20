// Sky Rings — a small chase-view flight game on a 2D canvas.
//
// You fly north up a mountain valley. Thread the 8 golden rings, manage
// throttle against fuel and stall speed, ride out the crosswind gusts,
// then land gently on the runway at the far end. Everything is drawn with
// canvas paths; there are no images and no network requests.

"use strict";

const canvas = document.getElementById("scene");
const ctx = canvas.getContext("2d");
const $ = (id) => document.getElementById(id);
const hud = {
  alt: $("alt"), spd: $("spd"), hdg: $("hdg"), thr: $("thr"),
  fuel: $("fuel-fill"), rings: $("rings"), score: $("score"),
  wind: $("wind"), banner: $("banner"), stall: $("stall"),
  briefing: $("briefing"),
};

let W = 0, H = 0;
function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight;
  canvas.width = W * dpr; canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener("resize", resize);
resize();

// ---------- world layout ----------
const RUNWAY_Z = 9000;
const RINGS = [
  { x: 0, y: 260, z: 1200 }, { x: -140, y: 320, z: 2200 },
  { x: 150, y: 240, z: 3200 }, { x: -60, y: 380, z: 4200 },
  { x: 180, y: 300, z: 5200 }, { x: -190, y: 260, z: 6200 },
  { x: 60, y: 340, z: 7200 }, { x: 0, y: 220, z: 8100 },
].map((r) => ({ ...r, taken: false }));

// Rolling valley floor that rises into mountains on both sides; flattened
// near the runway so a landing strip makes sense.
function groundHeight(x, z) {
  const side = Math.max(0, Math.abs(x) - 720) / 1150;
  const hills = Math.sin(z * 0.0016 + x * 0.002) * 26 + Math.cos(z * 0.0007) * 18;
  let h = 40 + hills + side * side * 620;
  const nearStrip = Math.max(0, 1 - Math.abs(z - RUNWAY_Z) / 900) *
    Math.max(0, 1 - Math.abs(x) / 260);
  return h * (1 - nearStrip) + 42 * nearStrip;
}

// Deterministic scatter so clouds and pines stay put between frames.
function hash(n) { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); }
const CLOUDS = Array.from({ length: 90 }, (_, i) => ({
  x: (hash(i + 1) - 0.5) * 5200, y: 620 + hash(i + 40) * 420, z: hash(i + 80) * 10500,
  r: 90 + hash(i + 120) * 170,
}));
const PINES = Array.from({ length: 260 }, (_, i) => ({
  x: (hash(i + 300) - 0.5) * 2400, z: hash(i + 700) * 10200,
})).filter((t) => Math.abs(t.x) > 90 || t.z < RUNWAY_Z - 700);

// ---------- plane state ----------
const plane = {};
let started = false, paused = false, finished = false, bannerUntil = 0;
function reset() {
  Object.assign(plane, {
    x: 0, y: 240, z: 0, heading: 0, pitch: 0, roll: 0,
    speed: 215, throttle: 0.62, fuel: 100, score: 0, rings: 0, wind: 2,
  });
  for (const r of RINGS) r.taken = false;
  finished = false;
}
reset();

const keys = new Set();
addEventListener("keydown", (e) => {
  keys.add(e.code);
  if (e.code === "KeyP" && started && !finished) paused = !paused;
  if (e.code === "KeyR") { reset(); started = true; paused = false; hud.briefing.style.display = "none"; }
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
});
addEventListener("keyup", (e) => keys.delete(e.code));
let mouseX = 0.5, mouseY = 0.5, mouseSeen = false;
addEventListener("mousemove", (e) => {
  mouseX = e.clientX / innerWidth; mouseY = e.clientY / innerHeight; mouseSeen = true;
});
$("takeoff").addEventListener("click", () => {
  started = true; hud.briefing.style.display = "none";
  say("Through the golden rings — mind your fuel!", 2600);
});

function say(text, ms = 2200) {
  hud.banner.textContent = text;
  hud.banner.hidden = false;
  bannerUntil = performance.now() + ms;
}

// Screenshot poses (?shot=ring|valley|runway) park the plane mid-flight so
// the entry screenshots show real gameplay: terrain, rings, instruments.
const shot = new URLSearchParams(location.search).get("shot");
if (shot) {
  started = true;
  hud.briefing.style.display = "none";
  if (shot === "ring") Object.assign(plane, { x: -8, y: 262, z: 800, speed: 238, throttle: 0.72, score: 432 });
  if (shot === "valley") Object.assign(plane, { x: -120, y: 330, z: 4300, roll: -0.34, speed: 226, throttle: 0.66, score: 1710, rings: 4 });
  if (shot === "runway") {
    Object.assign(plane, { x: 6, y: 132, z: 8320, speed: 152, throttle: 0.34, score: 2947, rings: 8, fuel: 46 });
    for (const r of RINGS) r.taken = true;
    say("All rings! Land on the runway ahead ▼", 60000);
  }
}

// ---------- simulation ----------
function step(dt, now) {
  if (!started || paused || finished) return;
  const left = keys.has("ArrowLeft") || keys.has("KeyA");
  const right = keys.has("ArrowRight") || keys.has("KeyD");
  const up = keys.has("ArrowUp") || keys.has("KeyW");
  const down = keys.has("ArrowDown") || keys.has("KeyS");
  let rollTarget = (right ? 0.62 : 0) - (left ? 0.62 : 0);
  let pitchTarget = (up ? 0.34 : 0) - (down ? 0.38 : 0);
  if (mouseSeen && !left && !right && !up && !down) {
    rollTarget = (mouseX - 0.5) * 1.15;
    pitchTarget = (0.52 - mouseY) * 0.62;
  }
  plane.roll += (rollTarget - plane.roll) * Math.min(1, dt * 3.2);
  plane.pitch += (pitchTarget - plane.pitch) * Math.min(1, dt * 2.6);
  if (keys.has("ShiftLeft") || keys.has("ShiftRight")) plane.throttle += dt * 0.45;
  if (keys.has("ControlLeft") || keys.has("ControlRight")) plane.throttle -= dt * 0.45;
  plane.throttle = Math.max(0, Math.min(1, plane.throttle));
  if (plane.fuel <= 0) plane.throttle = 0;

  const braking = keys.has("Space") ? 46 : 0;
  const targetSpeed = 92 + plane.throttle * 235 - plane.pitch * 120 - braking;
  plane.speed += (targetSpeed - plane.speed) * Math.min(1, dt * 0.55);
  plane.fuel = Math.max(0, plane.fuel - dt * (0.55 + plane.throttle * 1.5));

  // Gusting crosswind: slow sine plus a sharper shove every few seconds.
  plane.wind = 2 + Math.sin(now * 0.00023) * 3.4 + Math.sin(now * 0.0011) * 1.2;
  const v = plane.speed / 3.6; // km/h -> m/s
  const prevZ = plane.z;
  plane.heading += Math.sin(plane.roll) * dt * 0.34;
  plane.x += (Math.sin(plane.heading) * v + plane.wind) * dt;
  plane.z += Math.cos(plane.heading) * v * dt;
  const stalled = plane.speed < 118;
  plane.y += (Math.sin(plane.pitch) * v - (stalled ? 17 : 0)) * dt;
  plane.y = Math.min(plane.y, 980);
  plane.score += dt * 2;

  for (const r of RINGS) {
    if (!r.taken && prevZ < r.z && plane.z >= r.z) {
      if (Math.hypot(plane.x - r.x, plane.y - r.y) < 95) {
        r.taken = true; plane.rings++; plane.score += 300;
        say(plane.rings === 8 ? "All rings! Land on the runway ahead ▼"
          : `Ring ${plane.rings} of 8 — nice flying!`);
      } else if (plane.rings < 8) say("Missed that ring — the next one counts too", 1600);
    }
  }

  const ground = groundHeight(plane.x, plane.z);
  if (plane.y <= ground + 6) {
    const onStrip = Math.abs(plane.x) < 55 && plane.z > RUNWAY_Z - 420 && plane.z < RUNWAY_Z + 520;
    const gentle = plane.pitch > -0.16 && plane.speed < 205 && Math.abs(plane.roll) < 0.3;
    finished = true;
    if (onStrip && gentle) {
      plane.score += 800 + Math.round(plane.fuel) * 6 + (plane.rings === 8 ? 500 : 0);
      say(`Touchdown! Score ${Math.round(plane.score)} — press R to fly again`, 60000);
    } else {
      say(onStrip ? "Too hard a landing — press R and float her in slower"
        : "Down in the valley — press R to try again", 60000);
    }
  }
  if (plane.z > RUNWAY_Z + 1600 && !finished) {
    finished = true;
    say("You overshot the valley — press R to fly again", 60000);
  }
}

// ---------- drawing ----------
function project(x, y, z) {
  // Camera sits behind and above the plane, looking along its heading.
  const dx = x - plane.x, dz = z - plane.z;
  const cos = Math.cos(-plane.heading), sin = Math.sin(-plane.heading);
  const rx = dx * cos - dz * sin, rz = dx * sin + dz * cos;
  if (rz < 24) return null;
  const f = H * 1.05;
  return {
    x: W / 2 + (rx / rz) * f - plane.roll * W * 0.045,
    y: H * 0.56 - ((y - plane.y + 34) / rz) * f + plane.pitch * H * 0.16,
    s: f / rz, z: rz,
  };
}

function drawSky() {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#2f7fd0"); g.addColorStop(0.55, "#79b9e8"); g.addColorStop(1, "#cfeaf7");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const sun = project(plane.x + 2600, 1500, plane.z + 9000);
  if (sun) {
    const glow = ctx.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, H * 0.24);
    glow.addColorStop(0, "rgba(255,244,190,.95)"); glow.addColorStop(1, "rgba(255,244,190,0)");
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
  }
  ctx.fillStyle = "rgba(255,255,255,.92)";
  for (const c of CLOUDS) {
    const p = project(c.x, c.y, c.z);
    if (!p || p.z > 9000) continue;
    const r = Math.min(c.r * p.s, W * 0.16);
    for (const [ox, oy, k] of [[0, 0, 1], [-0.7, 0.16, 0.66], [0.72, 0.14, 0.7]]) {
      ctx.beginPath(); ctx.ellipse(p.x + ox * r, p.y + oy * r, r * k, r * 0.34 * k, 0, 0, 7); ctx.fill();
    }
  }
}

function drawTerrain() {
  const rows = [];
  for (let dz = 2600; dz >= 60; dz -= dz > 900 ? 260 : 110) rows.push(plane.z + dz);
  const cols = [];
  for (let x = -2600; x <= 2600; x += 260) cols.push(plane.x + x);
  for (let i = 0; i < rows.length - 1; i++) {
    for (let j = 0; j < cols.length - 1; j++) {
      const pts = [
        project(cols[j], groundHeight(cols[j], rows[i]), rows[i]),
        project(cols[j + 1], groundHeight(cols[j + 1], rows[i]), rows[i]),
        project(cols[j + 1], groundHeight(cols[j + 1], rows[i + 1]), rows[i + 1]),
        project(cols[j], groundHeight(cols[j], rows[i + 1]), rows[i + 1]),
      ];
      if (pts.some((p) => !p)) continue;
      const hgt = groundHeight(cols[j], rows[i]);
      const shade = Math.max(0, Math.min(1, (rows[i] - plane.z) / 2600));
      ctx.fillStyle = hgt > 430 ? `rgb(${118 + shade * 60},${132 + shade * 55},${150 + shade * 55})`
        : `rgb(${74 + shade * 70},${142 + shade * 55},${70 + shade * 60})`;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (const p of pts.slice(1)) ctx.lineTo(p.x, p.y);
      ctx.closePath(); ctx.fill();
      if (hgt > 560) { // snow cap on the high peaks
        ctx.fillStyle = "rgba(255,255,255,.9)";
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y); ctx.lineTo(pts[1].x, pts[1].y);
        ctx.lineTo((pts[1].x + pts[2].x) / 2, (pts[1].y + pts[2].y) / 2 + 6);
        ctx.closePath(); ctx.fill();
      }
    }
  }
  ctx.fillStyle = "#2e6b3e";
  for (const t of PINES) {
    const p = project(t.x, groundHeight(t.x, t.z), t.z);
    if (!p || p.z > 2400) continue;
    const s = Math.min(26 * p.s, H * 0.09);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - s); ctx.lineTo(p.x - s * 0.32, p.y); ctx.lineTo(p.x + s * 0.32, p.y);
    ctx.closePath(); ctx.fill();
  }
}

function drawRunway() {
  const a = project(-42, 44, RUNWAY_Z - 420), b = project(42, 44, RUNWAY_Z - 420);
  const c = project(42, 44, RUNWAY_Z + 520), d = project(-42, 44, RUNWAY_Z + 520);
  if (!a || !b || !c || !d) return;
  ctx.fillStyle = "#39424e";
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = Math.max(1, H * 0.002);
  for (let z = RUNWAY_Z - 360; z < RUNWAY_Z + 500; z += 110) {
    const p1 = project(0, 45, z), p2 = project(0, 45, z + 55);
    if (p1 && p2) { ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke(); }
  }
  const tag = project(0, 96, RUNWAY_Z - 420);
  if (tag && plane.rings === 8) {
    ctx.fillStyle = "#ffd76a"; ctx.font = `700 ${Math.max(12, H * 0.022)}px system-ui`;
    ctx.textAlign = "center"; ctx.fillText("▼ LAND HERE ▼", tag.x, tag.y);
  }
}

function drawRings(now) {
  for (const r of RINGS) {
    if (r.taken) continue;
    const p = project(r.x, r.y, r.z);
    if (!p) continue;
    const radius = 95 * p.s;
    const pulse = 1 + Math.sin(now * 0.004 + r.z) * 0.03;
    ctx.strokeStyle = "rgba(255,176,32,.35)";
    ctx.lineWidth = Math.max(3, radius * 0.16);
    ctx.beginPath(); ctx.arc(p.x, p.y, radius * pulse, 0, 7); ctx.stroke();
    ctx.strokeStyle = "#ffb020";
    ctx.lineWidth = Math.max(2, radius * 0.07);
    ctx.beginPath(); ctx.arc(p.x, p.y, radius * pulse, 0, 7); ctx.stroke();
  }
  const next = RINGS.find((r) => !r.taken);
  if (next) {
    const p = project(next.x, next.y + 130, next.z);
    if (p) {
      ctx.fillStyle = "#ffb020";
      ctx.beginPath();
      ctx.moveTo(p.x, p.y + H * 0.018); ctx.lineTo(p.x - H * 0.012, p.y);
      ctx.lineTo(p.x + H * 0.012, p.y); ctx.closePath(); ctx.fill();
    }
  }
}

function drawPlane(now) {
  const cx = W / 2, cy = H * 0.66 + Math.sin(now * 0.002) * H * 0.004;
  const s = H / 720;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.roll * 0.85);
  ctx.scale(s, s);
  // wings with red tips and navigation lights
  ctx.fillStyle = "#f4f8fc";
  ctx.beginPath();
  ctx.moveTo(-252, 26); ctx.lineTo(-38, -6); ctx.lineTo(38, -6); ctx.lineTo(252, 26);
  ctx.lineTo(238, 44); ctx.lineTo(-238, 44); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#e23b3b";
  ctx.fillRect(-252, 24, 34, 18); ctx.fillRect(218, 24, 34, 18);
  ctx.fillStyle = "#ff5040"; ctx.beginPath(); ctx.arc(-252, 30, 6, 0, 7); ctx.fill();
  ctx.fillStyle = "#38e07a"; ctx.beginPath(); ctx.arc(252, 30, 6, 0, 7); ctx.fill();
  // fuselage, tail stripe, canopy with lit instruments
  const body = ctx.createLinearGradient(0, -120, 0, 90);
  body.addColorStop(0, "#ffffff"); body.addColorStop(1, "#c9d9e8");
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(0, -8, 34, 108, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "#e23b3b"; ctx.fillRect(-33, 26, 66, 13);
  ctx.fillStyle = "#1d5f9e";
  ctx.beginPath(); ctx.ellipse(0, -52, 21, 40, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "#9fe8ff";
  for (const [x, y] of [[-9, -38], [0, -34], [9, -38]]) {
    ctx.beginPath(); ctx.arc(x, y, 3.2, 0, 7); ctx.fill();
  }
  // spinning propeller blur
  ctx.fillStyle = "rgba(30,40,55,.28)";
  ctx.beginPath(); ctx.ellipse(0, -118, 58, 9, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "#22303f";
  ctx.beginPath(); ctx.arc(0, -116, 9, 0, 7); ctx.fill();
  ctx.restore();
}

function gauge(cx, cy, r, frac, label, value) {
  ctx.fillStyle = "rgba(6,26,46,.88)";
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
  ctx.strokeStyle = "rgba(140,220,255,.5)"; ctx.lineWidth = 2; ctx.stroke();
  const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
  ctx.strokeStyle = "#ffb340"; ctx.lineWidth = Math.max(3, r * 0.09);
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.78, a0, a0 + (a1 - a0) * Math.max(0, Math.min(1, frac))); ctx.stroke();
  const na = a0 + (a1 - a0) * Math.max(0, Math.min(1, frac));
  ctx.strokeStyle = "#fff"; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(na) * r * 0.66, cy + Math.sin(na) * r * 0.66); ctx.stroke();
  ctx.fillStyle = "#cfeaff"; ctx.textAlign = "center";
  ctx.font = `600 ${r * 0.3}px system-ui`; ctx.fillText(label, cx, cy + r * 0.52);
  ctx.font = `700 ${r * 0.34}px system-ui`; ctx.fillStyle = "#fff";
  ctx.fillText(value, cx, cy + r * 0.86);
}

function drawCockpit() {
  const r = H * 0.052, cy = H - r - H * 0.018, gap = r * 2.35;
  ctx.fillStyle = "rgba(8,30,52,.55)";
  const panelW = gap * 3 + r * 2.6;
  ctx.beginPath();
  ctx.roundRect(W / 2 - panelW / 2, cy - r * 1.25, panelW, r * 2.5, r * 0.5);
  ctx.fill();
  gauge(W / 2 - gap * 1.5, cy, r, plane.speed / 340, "SPD", String(Math.round(plane.speed)));
  gauge(W / 2 - gap * 0.5, cy, r, plane.y / 900, "ALT", String(Math.round(plane.y)));
  gauge(W / 2 + gap * 0.5, cy, r, plane.throttle, "THR", `${Math.round(plane.throttle * 100)}%`);
  gauge(W / 2 + gap * 1.5, cy, r, plane.fuel / 100, "FUEL", `${Math.round(plane.fuel)}%`);
}

function updateHud(now) {
  hud.alt.textContent = Math.round(plane.y);
  hud.spd.textContent = Math.round(plane.speed);
  hud.hdg.textContent = String(Math.round(((plane.heading * 180 / Math.PI) % 360 + 360) % 360)).padStart(3, "0");
  hud.thr.textContent = Math.round(plane.throttle * 100);
  hud.fuel.style.width = `${plane.fuel}%`;
  hud.rings.textContent = `${plane.rings} / 8`;
  hud.score.textContent = Math.round(plane.score);
  hud.wind.textContent = `Wind ${plane.wind >= 0 ? "→" : "←"} ${Math.abs(plane.wind).toFixed(0)} m/s`;
  hud.stall.hidden = !(started && !finished && plane.speed < 118);
  if (paused) { hud.banner.textContent = "Paused — press P to resume"; hud.banner.hidden = false; }
  else if (now > bannerUntil && !finished) hud.banner.hidden = true;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  step(dt, now);
  drawSky();
  drawTerrain();
  drawRunway();
  drawRings(now);
  drawPlane(now);
  drawCockpit();
  updateHud(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

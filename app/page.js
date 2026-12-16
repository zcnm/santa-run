"use client";
import { useEffect, useRef, useState } from "react";

const W = 800, H = 300, GROUND = 260;
const PLAYER_X = 40, PLAYER_W = 130, STAND_H = 44, DUCK_H = 24;
const GRAVITY = 0.726, JUMP_V = -14.6; // jump height = v²/2g ≈ 140px; Krampus must stay taller than that to be unjumpable

const hits = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

const KRAMPUS_VX = 3; // px/frame he flies on top of the scroll speed
const KRAMPUS_Y = GROUND - 176;

// Giant Krampus: bottom stays at GROUND-26 so a ducked sleigh passes under; top sits above
// the peak of a jump (hitbox bottom reaches ~GROUND-165 with JUMP_V -14) so you can't jump him.
const krampus = () => ({ kind: "krampus", x: W, y: KRAMPUS_Y, w: 120, h: 150, vx: KRAMPUS_VX });
const chimney = () => {
  const h = 32 + Math.random() * 26;
  return { kind: "chimney", x: W, y: GROUND - h, w: 24 + Math.random() * 8, h };
};

// Krampus gains on the obstacle ahead, so he needs this much room behind it for the player to
// land a chimney jump (~48 frames airborne) before he arrives. Can exceed W: then he waits.
const krampusRoom = (speed) => (speed + KRAMPUS_VX) * 48 + (KRAMPUS_VX * W) / (speed + KRAMPUS_VX);

const circle = (ctx, x, y, r, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); };
const line = (ctx, pts, color, width) => {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(...pts[0]); for (const p of pts.slice(1)) ctx.lineTo(...p); ctx.stroke();
};

// Drawn in a 130x44 box (sleigh left, reindeer right); t animates the legs.
function drawSanta(ctx, x, y, t) {
  ctx.save();
  ctx.translate(x, y);
  const leg = Math.sin(t * 0.4) * 5;
  // reindeer
  for (const [lx, d] of [[82, leg], [90, -leg], [102, -leg], [110, leg]]) line(ctx, [[lx, 26], [lx + d, 42]], "#6b4423", 3);
  ctx.fillStyle = "#8b5a2b";
  ctx.beginPath(); ctx.ellipse(96, 24, 20, 9, 0, 0, Math.PI * 2); ctx.fill();
  line(ctx, [[110, 20], [118, 10]], "#8b5a2b", 7); // neck
  circle(ctx, 120, 9, 6, "#8b5a2b");
  circle(ctx, 127, 10, 3, "#e53935"); // red nose
  circle(ctx, 121, 7, 1.2, "#000");
  line(ctx, [[117, 4], [113, -6], [109, -8]], "#d7b98e", 2);
  line(ctx, [[113, -6], [116, -11]], "#d7b98e", 2);
  line(ctx, [[121, 4], [123, -7], [120, -11]], "#d7b98e", 2);
  line(ctx, [[36, 16], [112, 16]], "#c9a227", 1.5); // reins
  // santa
  circle(ctx, 26, 16, 11, "#d32f2f");
  circle(ctx, 30, 3, 6, "#f5cba7");
  circle(ctx, 31, 7, 5, "#fff"); // beard
  ctx.fillStyle = "#d32f2f";
  ctx.beginPath(); ctx.moveTo(24, 0); ctx.lineTo(36, 0); ctx.lineTo(22, -10); ctx.fill(); // hat
  circle(ctx, 22, -10, 2.5, "#fff");
  ctx.fillStyle = "#fff"; ctx.fillRect(23, -2, 14, 3);
  // sleigh
  ctx.fillStyle = "#b71c1c";
  ctx.beginPath(); ctx.moveTo(2, 18); ctx.lineTo(48, 22); ctx.quadraticCurveTo(62, 22, 58, 36); ctx.lineTo(6, 36); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#c9a227"; ctx.fillRect(4, 26, 52, 3);
  line(ctx, [[12, 36], [12, 41]], "#c9a227", 2);
  line(ctx, [[46, 36], [46, 41]], "#c9a227", 2);
  line(ctx, [[0, 42], [58, 42], [66, 36]], "#c9a227", 3); // runner
  ctx.restore();
}

// Ducked pose, same 130x44 box but everything stays below y=20 so Krampus passes overhead:
// reindeer stretched low with head forward and antlers swept back, Santa hunched into the sleigh.
function drawSantaDucked(ctx, x, y, t) {
  ctx.save();
  ctx.translate(x, y);
  const leg = Math.sin(t * 0.4) * 4;
  for (const [lx, d] of [[80, leg], [88, -leg], [104, -leg], [112, leg]]) line(ctx, [[lx, 34], [lx - 4 + d / 2, 38], [lx + d, 42]], "#6b4423", 3);
  ctx.fillStyle = "#8b5a2b";
  ctx.beginPath(); ctx.ellipse(96, 32, 22, 6, 0, 0, Math.PI * 2); ctx.fill();
  line(ctx, [[114, 32], [121, 30]], "#8b5a2b", 6); // neck stretched forward
  circle(ctx, 124, 30, 5, "#8b5a2b");
  circle(ctx, 129, 31, 2.5, "#e53935");
  circle(ctx, 125, 28, 1.1, "#000");
  line(ctx, [[121, 26], [110, 22], [103, 23]], "#d7b98e", 2); // antlers swept back
  line(ctx, [[112, 23], [109, 20]], "#d7b98e", 2);
  line(ctx, [[36, 30], [114, 31]], "#c9a227", 1.5); // reins
  // santa hunched forward
  ctx.fillStyle = "#d32f2f";
  ctx.beginPath(); ctx.ellipse(24, 30, 12, 7, 0, 0, Math.PI * 2); ctx.fill();
  circle(ctx, 36, 27, 5, "#f5cba7");
  circle(ctx, 38, 30, 4, "#fff");
  ctx.fillStyle = "#d32f2f";
  ctx.beginPath(); ctx.moveTo(33, 23); ctx.lineTo(40, 24); ctx.lineTo(20, 21); ctx.fill(); // hat blown back
  circle(ctx, 20, 21, 2, "#fff");
  // sleigh
  ctx.fillStyle = "#b71c1c";
  ctx.beginPath(); ctx.moveTo(2, 29); ctx.lineTo(48, 31); ctx.quadraticCurveTo(62, 31, 58, 38); ctx.lineTo(6, 38); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#c9a227"; ctx.fillRect(4, 33, 52, 2);
  line(ctx, [[12, 38], [12, 41]], "#c9a227", 2);
  line(ctx, [[46, 38], [46, 41]], "#c9a227", 2);
  line(ctx, [[0, 42], [58, 42], [66, 36]], "#c9a227", 3);
  ctx.restore();
}

// Flying Krampus with flapping wings, designed in a 40x50 box (horns at -6), scaled to w x h.
function drawKrampus(ctx, x, y, w, h, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w / 40, h / 50);
  ctx.translate(0, 6);
  // Bat wings: each rotates about the shoulder between raised (-0.7 rad) and lowered (+0.5 rad).
  const angle = -0.1 + Math.sin(t * 0.5) * 0.4;
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.translate(20, 22);
    ctx.scale(dir, 1);
    ctx.rotate(angle);
    ctx.fillStyle = "#8e2b2b";
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(10, -8); ctx.lineTo(24, -4); // leading edge to tip
    ctx.quadraticCurveTo(20, 2, 18, 6); ctx.quadraticCurveTo(15, 2, 12, 4); // scalloped membrane
    ctx.quadraticCurveTo(9, 4, 6, 8); ctx.quadraticCurveTo(3, 4, 0, 6);
    ctx.fill();
    line(ctx, [[0, 0], [10, -8], [24, -4]], "#1a0d0d", 1.5); // wing bones
    line(ctx, [[10, -8], [18, 6]], "#1a0d0d", 1);
    line(ctx, [[10, -8], [12, 4]], "#1a0d0d", 1);
    line(ctx, [[10, -8], [6, 8]], "#1a0d0d", 1);
    ctx.restore();
  }
  ctx.fillStyle = "#4e342e";
  ctx.beginPath(); ctx.ellipse(20, 30, 10, 13, 0, 0, Math.PI * 2); ctx.fill();
  circle(ctx, 20, 13, 9, "#4e342e");
  line(ctx, [[14, 7], [8, 0], [10, -6]], "#e0d6c3", 3); // horns
  line(ctx, [[26, 7], [32, 0], [30, -6]], "#e0d6c3", 3);
  circle(ctx, 16, 12, 2, "#ff1744");
  circle(ctx, 24, 12, 2, "#ff1744");
  line(ctx, [[20, 18], [19, 25], [22, 28]], "#e91e63", 3); // tongue
  line(ctx, [[20, 42], [28, 44], [30, 40]], "#4e342e", 2); // tail
  ctx.restore();
}

export default function Game() {
  const canvasRef = useRef(null);
  const input = useRef({ jump: false, duck: false });
  const [name, setName] = useState(null);
  const [draft, setDraft] = useState("");
  const [result, setResult] = useState(null); // null | "saving" | "error" | { rank, total, best, top }
  const nameRef = useRef(null);
  nameRef.current = name;

  useEffect(() => setDraft(localStorage.getItem("santa-name") ?? ""), []);

  const gameOver = async (score) => {
    setResult("saving");
    try {
      const res = await fetch("/api/scores", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: nameRef.current, score }) });
      if (!res.ok) throw new Error(res.status);
      setResult(await res.json());
    } catch {
      setResult("error");
    }
  };
  const gameOverRef = useRef(gameOver);
  gameOverRef.current = gameOver;

  useEffect(() => {
    const ctx = canvasRef.current.getContext("2d");
    let s, raf;
    let best = Number(localStorage.getItem("santa-best")) || 0;
    const snow = Array.from({ length: 60 }, () => ({ x: Math.random() * W, y: Math.random() * H, r: 1 + Math.random() * 2 }));

    const reset = () => (s = { y: GROUND - STAND_H, vy: 0, t: 0, obstacles: [], speed: 6, score: 0, next: 90, over: false, started: false });
    reset();

    const keys = (e, down) => {
      if (e.target instanceof HTMLInputElement) return; // let Space/W/S type into the name field
      if (["Space", "ArrowUp", "KeyW"].includes(e.code)) input.current.jump = down;
      else if (["ArrowDown", "KeyS"].includes(e.code)) input.current.duck = down;
      else return;
      e.preventDefault();
    };
    const kd = (e) => keys(e, true), ku = (e) => keys(e, false);
    addEventListener("keydown", kd);
    addEventListener("keyup", ku);

    // Game logic advances in fixed 1/60s steps of real time, so 120Hz+ screens don't run it faster.
    const update = () => {
      for (const f of snow) {
        f.y = (f.y + f.r * 0.5) % H;
        f.x = (f.x - (s.started && !s.over ? s.speed * 0.3 : 0.3) + W) % W;
      }
      const { jump, duck } = input.current;
      if (!s.started || s.over) {
        if (jump && nameRef.current) {
          if (s.over) { reset(); setResult(null); }
          s.started = true;
          input.current.jump = false;
        }
      } else {
        const onGround = s.y >= GROUND - STAND_H;
        if (jump && onGround) s.vy = JUMP_V;
        s.vy += duck && !onGround ? GRAVITY * 3 : GRAVITY; // ducking mid-air dives down faster
        s.y = Math.min(s.y + s.vy, GROUND - STAND_H);
        if (s.y === GROUND - STAND_H) s.vy = 0;

        s.t++;
        s.speed = Math.min(s.speed + 0.0015, 12);
        s.score += s.speed / 60;
        const last = s.obstacles.at(-1);
        // a planned Krampus holds off (s.next stays <= 0) until there's room behind the last obstacle
        if (--s.next <= 0 && !(s.krampusNext && last && last.x + last.w > W - krampusRoom(s.speed))) {
          s.obstacles.push(s.krampusNext ? krampus() : chimney());
          s.next = 70 + Math.random() * 60;
          s.krampusNext = s.t > 480 && Math.random() < 0.3; // t is frames: 480 ≈ 8s at 60fps
        }
        for (const o of s.obstacles) {
          o.x -= s.speed + (o.vx || 0);
          // bob upward only, so the gap under him for a ducked sleigh never shrinks
          if (o.kind === "krampus") o.y = KRAMPUS_Y - Math.abs(Math.sin(o.x / 40)) * 8; // >11 would let a standing sleigh pass under
        }
        s.obstacles = s.obstacles.filter((o) => o.x + o.w > 0);

        const ducking = duck && s.y >= GROUND - STAND_H;
        const h = ducking ? DUCK_H : STAND_H;
        // forgiving hitbox: smaller than the sprite so near-misses count as misses
        const box = { x: PLAYER_X + 14, y: s.y + STAND_H - h + 6, w: PLAYER_W - 28, h: h - 8 };
        if (s.obstacles.some((o) => hits(box, o))) {
          s.over = true;
          best = Math.max(best, Math.floor(s.score));
          localStorage.setItem("santa-best", best);
          gameOverRef.current(Math.floor(s.score));
        }
        s.ducking = ducking;
      }
    };

    const STEP = 1000 / 60;
    let lastTime = performance.now(), behind = 0;
    const frame = (now) => {
      behind = Math.min(behind + now - lastTime, STEP * 5); // cap catch-up after a hidden tab or a hitch
      lastTime = now;
      while (behind >= STEP) { update(); behind -= STEP; }
      draw();
      raf = requestAnimationFrame(frame);
    };

    const draw = () => {
      ctx.fillStyle = "#0b1a33";
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#fff";
      for (const f of snow) { ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 7); ctx.fill(); }
      ctx.fillStyle = "#e8f0ff";
      ctx.fillRect(0, GROUND, W, H - GROUND);

      ctx.textBaseline = "bottom";
      for (const o of s.obstacles) {
        if (o.kind === "chimney") {
          ctx.fillStyle = "#a33";
          ctx.fillRect(o.x, o.y, o.w, o.h);
          ctx.fillStyle = "#fff";
          ctx.fillRect(o.x - 4, o.y, o.w + 8, 8);
          ctx.strokeStyle = "#702020"; ctx.lineWidth = 1;
          for (let y = o.y + 16; y < GROUND; y += 10) { ctx.beginPath(); ctx.moveTo(o.x, y); ctx.lineTo(o.x + o.w, y); ctx.stroke(); }
        } else drawKrampus(ctx, o.x, o.y, o.w, o.h, s.t);
      }

      (s.ducking ? drawSantaDucked : drawSanta)(ctx, PLAYER_X, s.y, s.t);

      ctx.fillStyle = "#fff";
      ctx.font = "16px monospace";
      ctx.textAlign = "right";
      ctx.fillText(`HI ${String(best).padStart(5, "0")}  ${String(Math.floor(s.score)).padStart(5, "0")}`, W - 10, 28);
      ctx.textAlign = "center";
      if (!s.started) ctx.fillText(nameRef.current ? "Press SPACE / tap JUMP to start" : "Enter your name below to play", W / 2, 110);
      if (s.over) ctx.fillText("GAME OVER - press SPACE / tap JUMP to restart", W / 2, 110);
      ctx.textAlign = "left";
    };

    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); removeEventListener("keydown", kd); removeEventListener("keyup", ku); };
  }, []);

  const hold = (key) => ({
    onPointerDown: (e) => { e.preventDefault(); input.current[key] = true; },
    onPointerUp: () => (input.current[key] = false),
    onPointerLeave: () => (input.current[key] = false),
  });
  const btn = { flex: 1, padding: "16px", fontSize: 18, borderRadius: 8, border: "none", background: "#c62828", color: "#fff", touchAction: "none" };

  return (
    <main style={{ maxWidth: W, margin: "40px auto", padding: "0 12px" }}>
      <h1 style={{ textAlign: "center" }}>🎄 Santa Run 🎄</h1>
      <canvas ref={canvasRef} width={W} height={H} aria-label="Santa Run game" style={{ width: "100%", borderRadius: 8 }} />
      {!name && (
        <form
          style={{ display: "flex", gap: 12, margin: "16px 0" }}
          onSubmit={(e) => {
            e.preventDefault();
            const n = draft.trim();
            if (!n) return;
            localStorage.setItem("santa-name", n);
            setName(n);
            e.target.querySelector("input").blur(); // so Space starts the game instead of typing
          }}
        >
          <label style={{ flex: 1, display: "flex", gap: 8, alignItems: "center" }}>
            Your name
            <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={20} required autoFocus style={{ flex: 1, padding: 10, fontSize: 16, borderRadius: 6, border: "none" }} />
          </label>
          <button type="submit" style={{ ...btn, flex: "none" }}>Play</button>
        </form>
      )}
      {result && (
        <section aria-live="polite" style={{ background: "#13284d", borderRadius: 8, padding: "12px 20px", margin: "16px 0" }}>
          {result === "saving" && <p>Saving your score…</p>}
          {result === "error" && <p>Couldn&apos;t reach the leaderboard. Your score wasn&apos;t saved.</p>}
          {typeof result === "object" && (
            <>
              <h2 style={{ margin: "4px 0" }}>You&apos;re #{result.rank} of {result.total}</h2>
              <p style={{ margin: "4px 0", opacity: 0.8 }}>Your best: {result.best}</p>
              <ol style={{ paddingLeft: 24 }}>
                {result.top.map((e) => (
                  <li key={e.name} style={e.name === name ? { color: "#ffd54f", fontWeight: "bold" } : undefined}>
                    {e.name} — {e.score}
                  </li>
                ))}
              </ol>
            </>
          )}
        </section>
      )}
      <p style={{ textAlign: "center", opacity: 0.8 }}>Jump chimneys: Space / ↑ · Duck Krampus: ↓</p>
      <div style={{ display: "flex", gap: 12 }}>
        <button style={btn} {...hold("jump")}>Jump</button>
        <button style={btn} {...hold("duck")}>Duck</button>
      </div>
    </main>
  );
}

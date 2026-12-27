import { useEffect, useRef } from 'react';
import { COLS, EYE, ROWS, look, nth, place } from './hologram.js';

const DOTS = COLS * ROWS;
const DOTS_PER_SECOND = 60; // the real printer's top speed
const HOLD = 9; // seconds to admire a finished plate
const MAX_TURN = 0.62;

// The head prints one dot at a time. The plate turns as if the mouse pointer were your
// eye, and every dot is redrawn as it looks from there. On a touch screen, drag across it.
// With no pointer it sways slowly by itself.
export default function HologramPrinter() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let printed = still ? DOTS : DOTS * 0.35; // begin part way, so there is something to see
    let turn = 0.3, wanted = 0.3;
    let seconds = 0, swayFrom = 0; // when to go back to swaying

    const follow = (e) => {
      const box = canvas.getBoundingClientRect();
      const side = (e.clientX - box.left - box.width / 2) / (box.width * 0.6);
      wanted = -Math.max(-1, Math.min(1, side)) * MAX_TURN;
      swayFrom = e.pointerType === 'mouse' ? Infinity : seconds + 2.5;
    };
    const onMouse = (e) => { if (e.pointerType === 'mouse') follow(e); };
    const onTouch = (e) => { if (e.pointerType !== 'mouse') follow(e); };
    window.addEventListener('pointermove', onMouse);
    canvas.addEventListener('pointerdown', onTouch);
    canvas.addEventListener('pointermove', onTouch);

    const draw = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      const c = canvas.getContext('2d');
      const k = w / 560;
      c.setTransform(dpr * k, 0, 0, dpr * k, 0, 0);
      c.fillStyle = '#211d42';
      c.fillRect(0, 0, 560, 340);

      const sin = Math.sin(turn), cos = Math.cos(turn);
      const project = (x, y) => {
        const near = EYE / (EYE + x * sin);
        return [280 + x * cos * near * 10.2, 200 - y * near * 10.2, near];
      };

      // The glass plate.
      const [r, t] = [COLS / 2 + 0.6, ROWS / 2 + 0.6];
      c.beginPath();
      for (const [x, y] of [[-r, t], [r, t], [r, -t], [-r, -t]]) c.lineTo(...project(x, y).slice(0, 2));
      c.closePath();
      c.fillStyle = '#2c2757';
      c.strokeStyle = '#8d86d6';
      c.lineWidth = 3;
      c.fill();
      c.stroke();

      const done = Math.min(DOTS, Math.floor(printed));
      for (let n = 0; n < DOTS; n++) {
        const spot = place(...nth(n));
        const [x, y, near] = project(...spot);
        const colour = n < done ? look(spot, turn) : null;
        const size = (colour ? 5 : 2.6) * near;
        c.beginPath();
        c.ellipse(x, y, size * cos, size, 0, 0, Math.PI * 2);
        c.fillStyle = colour ?? (n < done ? '#6660b4' : '#3f3a70');
        c.fill();
      }

      // The rail, the head and its beam. Between plates the head waits at the side.
      const working = done < DOTS;
      const [hx, hy] = working ? project(...place(...nth(done))) : [510, 0];
      const box = (colour, x, y, bw, bh) => { c.fillStyle = colour; c.fillRect(x, y, bw, bh); };
      box('#8c87a8', 0, 22, 560, 11);
      box('#d9d6ea', 0, 22, 560, 4);
      if (working) {
        c.fillStyle = '#3dff9a';
        c.beginPath();
        c.moveTo(hx - 5, 62);
        c.lineTo(hx + 5, 62);
        c.lineTo(hx + 0.8, hy);
        c.lineTo(hx - 0.8, hy);
        c.fill();
        c.globalAlpha = 0.35;
        c.beginPath();
        c.arc(hx, hy, 13, 0, Math.PI * 2);
        c.fill();
        c.globalAlpha = 1;
        c.fillStyle = '#eafff3';
        c.beginPath();
        c.arc(hx, hy, 5.5, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = '#4b4670';
      c.beginPath();
      for (const [x, y] of [[-12, 48], [12, 48], [6, 63], [-6, 63]]) c.lineTo(hx + x, y);
      c.fill();
      box('#c9c5dd', hx - 28, 8, 56, 40);
      box('#ffffff', hx - 28, 8, 18, 40);
      box('#7d7899', hx + 12, 8, 16, 40);
    };

    draw();
    const resize = new ResizeObserver(draw);
    resize.observe(canvas);

    let frame, last, onScreen = true;
    const seen = new IntersectionObserver((all) => { onScreen = all.at(-1).isIntersecting; });
    seen.observe(canvas);
    const loop = (now) => {
      frame = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (now - (last ?? now)) / 1000);
      last = now;
      if (!onScreen) return;
      seconds += dt;
      if (!still) printed += DOTS_PER_SECOND * dt;
      if (!still && seconds > swayFrom) wanted = Math.sin(seconds * 0.8) * MAX_TURN * 0.8;
      if (printed > DOTS + HOLD * DOTS_PER_SECOND) printed = 0; // a fresh plate
      turn += (wanted - turn) * Math.min(1, (seconds > swayFrom ? 2 : 9) * dt);
      draw();
    };
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      seen.disconnect();
      window.removeEventListener('pointermove', onMouse);
      canvas.removeEventListener('pointerdown', onTouch);
      canvas.removeEventListener('pointermove', onTouch);
    };
  }, []);

  return (
    <canvas ref={canvasRef} className="hologram" role="img"
      aria-label="Animation of a laser printing a hologram of a ringed planet, one dot at a time. The picture shows a different side of the planet as you move the pointer." />
  );
}

import { useEffect, useRef, useState } from 'react';
import { Sum, curves, wave } from './laplace.js';

const T = [-1, 5];
const POINTS = 480;
const PLAY_MS = 10700, HOLD_MS = 3500;
const times = Array.from({ length: POINTS + 1 }, (_, i) => T[0] + (i / POINTS) * (T[1] - T[0]));

const colours = { sum: '#3dff9a', next: '#ff8fd0', target: '#ffd166', axis: '#5f58a0', label: '#cfcbe8' };

// Turns 's^2' and 'e^{-s}' into superscripts.
const Maths = ({ children }) =>
  children.split(/\^(\{[^}]*\}|.)/).map((part, i) => (i % 2 ? <sup key={i}>{part.replace(/[{}]/g, '')}</sup> : part));

export default function LaplacePlot() {
  const canvasRef = useRef(null);
  const rangeRef = useRef(null);
  const clock = useRef(null);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(
    () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  const curve = curves[index];

  const show = (to) => {
    clock.current = null; // start the new curve from the beginning
    setIndex((to + curves.length) % curves.length);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const { F, f, c: axis, y: Y, ticks, rEnd, rShown, spike } = curve;
    const sum = new Sum(curve, times);
    const target = times.map((t) => (t < 0 ? 0 : f(t)));
    const spectrum = Array.from({ length: 801 }, (_, i) => {
      const r = -rShown + (i / 800) * 2 * rShown;
      return [r, Math.hypot(...F([axis, r]))];
    });
    const peak = Math.max(...spectrum.map(([, v]) => v));

    const draw = (ms) => {
      // Slow at first, while each new frequency still changes the shape a lot.
      const r = rEnd * Math.min(1, ms / PLAY_MS) ** 1.6;
      if (r < sum.r - 0.05) sum.reset();
      sum.addUpTo(r);
      rangeRef.current.textContent = `r = −${r.toFixed(2)} to ${r.toFixed(2)}`;

      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      const c = canvas.getContext('2d');
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, w, h);

      // F(s), hanging from the top. The bright part has been added so far.
      const stripH = h * 0.24;
      const stripW = Math.min(w, 760);
      const fx = (v) => w / 2 + (v / rShown) * (stripW / 2);
      const hang = (limit, colour) => {
        const inside = spectrum.filter(([v]) => Math.abs(v) <= limit);
        if (inside.length < 2) return;
        c.beginPath();
        c.moveTo(fx(inside[0][0]), 0);
        for (const [v, size] of inside) c.lineTo(fx(v), (size / peak) * stripH);
        c.lineTo(fx(inside[inside.length - 1][0]), 0);
        c.fillStyle = colour;
        c.fill();
      };
      hang(rShown, '#3b3570');
      hang(r, '#7d75e0');

      // The plot itself.
      const top = stripH + 14, bottom = h - 28;
      const x = (t) => ((t - T[0]) / (T[1] - T[0])) * w;
      const y = (v) => bottom - ((v - Y[0]) / (Y[1] - Y[0])) * (bottom - top);
      c.font = '14px "Hanken Grotesk Variable", system-ui, sans-serif';
      c.fillStyle = colours.label;
      c.strokeStyle = colours.axis;
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(0, y(0));
      c.lineTo(w, y(0));
      c.moveTo(x(0), top);
      c.lineTo(x(0), bottom);
      c.stroke();
      c.textAlign = 'center';
      for (let t = 0; t <= 4; t++) c.fillText(t === 4 ? 't = 4' : t, x(t), h - 9);
      c.textAlign = 'right';
      for (const v of ticks) c.fillText(String(v).replace('-', '−'), x(0) - (spike ? 30 : 8), y(v) + 5);

      c.save();
      c.beginPath();
      c.rect(0, top, w, bottom - top);
      c.clip();
      const line = (values, colour, width, dash = []) => {
        c.beginPath();
        values.forEach((v, i) => c.lineTo(x(times[i]), y(v)));
        c.strokeStyle = colour;
        c.lineWidth = width;
        c.lineJoin = 'round';
        c.setLineDash(dash);
        c.stroke();
      };
      line(wave(curve, r, times), colours.next, 2);
      line(target, colours.target, 2.5, [4, 7]);
      if (spike) {
        c.beginPath();
        c.moveTo(x(0), y(0));
        c.lineTo(x(0), top + 4);
        c.stroke();
      }
      line(sum.values, colours.sum, 4);
      c.restore();
    };

    // Until it plays, show it finished.
    clock.current ??= playing ? 0 : PLAY_MS;
    draw(clock.current);
    const resize = new ResizeObserver(() => draw(clock.current));
    resize.observe(canvas);
    if (!playing) return () => resize.disconnect();

    let frame, last, onScreen = false;
    const seen = new IntersectionObserver((all) => { onScreen = all.at(-1).isIntersecting; }, { threshold: 0.3 });
    seen.observe(canvas);
    const loop = (now) => {
      frame = requestAnimationFrame(loop);
      const passed = Math.min(100, now - (last ?? now));
      last = now;
      if (!onScreen) return;
      clock.current = (clock.current + passed) % (PLAY_MS + HOLD_MS);
      draw(clock.current);
    };
    frame = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(frame); seen.disconnect(); resize.disconnect(); };
  }, [playing, curve]);

  return (
    <figure className="plot">
      <div className="title">
        <h4 aria-live="polite">{curve.name}</h4>
        <button type="button" onClick={() => show(index - 1)}>Previous</button>
        <button type="button" onClick={() => show(index + 1)}>Next</button>
        <button type="button" className="play" onClick={() => setPlaying((p) => !p)}>{playing ? 'Pause' : 'Play'}</button>
      </div>
      <p className="note">
        {curve.note}{curve.link && <> <a href={curve.link[1]}>{curve.link[0]}</a></>}
      </p>
      <div className="formula">
        <p>f(t) = <Maths>{curve.formula[0]}</Maths></p>
        <p>F(s) = <Maths>{curve.formula[1]}</Maths></p>
        <p ref={rangeRef} className="range" />
      </div>
      <canvas ref={canvasRef} onClick={() => show(index + 1)} role="img" aria-label={`Animation: frequencies add up, one after another, to make this curve: ${curve.name}`} />
      <figcaption>
        <span style={{ '--c': colours.sum }}>Sum of frequencies so far</span>
        <span style={{ '--c': colours.next }}>Next frequency to add</span>
        <span style={{ '--c': colours.target }}>The curve to match</span>
        <span style={{ '--c': '#7d75e0' }}>F(s), brighter where already used</span>
      </figcaption>
    </figure>
  );
}

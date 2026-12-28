import { useEffect, useRef, useState } from 'react';

const INK = '#1c2310', LCD = '#c2d24b', ORANGE = '#ff5a1f';
export const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Seconds since the start, counted only while `ref` is on screen and `playing`. */
export function useClock(ref, playing, onTime) {
  const seconds = useRef(0);
  const callback = useRef(onTime);
  callback.current = onTime;
  useEffect(() => {
    callback.current(seconds.current);
    const redraw = () => callback.current(seconds.current);
    const resize = new ResizeObserver(redraw);
    resize.observe(ref.current);
    document.fonts?.ready.then(redraw);
    if (!playing) return () => resize.disconnect();
    let frame, last, onScreen = false;
    const seen = new IntersectionObserver((all) => { onScreen = all.at(-1).isIntersecting; });
    seen.observe(ref.current);
    const loop = (now) => {
      frame = requestAnimationFrame(loop);
      const passed = Math.min(0.1, (now - (last ?? now)) / 1000);
      last = now;
      if (!onScreen) return;
      seconds.current += passed;
      callback.current(seconds.current);
    };
    frame = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(frame); seen.disconnect(); resize.disconnect(); };
  }, [playing, ref]);
}

/** Sizes the canvas for the screen and returns its context, with 1 unit = 1 CSS pixel. */
export function prepare(canvas) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const c = canvas.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, w, h);
  return { c, w, h, dpr };
}

// ---------- Task manager ----------
// CPU use at each tick. One process runs away, is ended, and later starts again.
const processes = {
  kwin_wayland: [12, 14, 11, 13, 9, 6, 5, 11, 13, 12],
  plasmashell: [7, 6, 8, 7, 5, 4, 3, 8, 6, 7],
  steam: [31, 34, 29, 24, 12, 7, 6, 28, 36, 33],
  firefox: [22, 19, 26, 21, 10, 5, 4, 24, 20, 25],
  file_indexer: [2, 5, 18, 46, 71, 88, 91, 0, 0, 1],
};
const ENDED = [7, 8];

export function TaskManager({ playing }) {
  const ref = useRef(null);
  const [tick, setTick] = useState(0);
  useClock(ref, playing, (s) => setTick(Math.floor(s / 1.1) % 10));
  const names = Object.keys(processes);
  const order = [...names].sort((a, b) => processes[b][tick] - processes[a][tick]);
  return (
    <div className="pic process" ref={ref} role="img" aria-label="Animation of a task manager: processes change places as their CPU use changes, and one that runs away is ended">
      {names.map((name) => {
        const cpu = processes[name][tick];
        const gone = name === 'file_indexer' && ENDED.includes(tick);
        const state = gone ? 'gone' : cpu > 60 ? 'hot' : '';
        return (
          <p key={name} className={state} style={{ transform: `translateY(${order.indexOf(name) * 38}px)` }}>
            <span>{name}</span><i><b style={{ transform: `scaleX(${cpu / 100})` }} /></i>
            <span>{gone ? 'Ended' : `${cpu}%`}</span>
          </p>
        );
      })}
    </div>
  );
}

// ---------- Thai ----------
// Words whose drawing changes as letters are typed, not just grows.
const words = [
  ['น้ำ', 'Water', 'The last letter slips under the tone mark, which moves up'],
  ['ที่นี่', 'Here', 'Each tone mark stacks on top of the vowel'],
  ['กตัญญู', 'Grateful', 'The last ญ loses its foot to make room for the vowel'],
  ['ปู่', 'Grandfather', 'The tone mark shifts left, clear of the tall stem'],
];
const TYPE = 1.15, REST = 2.4; // seconds per letter, and to look at the finished word
const wordTimes = words.map(([text]) => text.length * TYPE + REST);
const THAI = '"Noto Sans Thai", sans-serif';
const isMark = (letter) => /[\u0e31\u0e34-\u0e3a\u0e47-\u0e4e]/.test(letter);

export function ThaiText({ playing }) {
  const ref = useRef(null);
  const layer = useRef(null);
  useClock(ref, playing, (seconds) => {
    const { c, w, h, dpr } = prepare(ref.current);
    let t = still() && !seconds ? wordTimes[0] - 0.1 : seconds % wordTimes.reduce((a, b) => a + b);
    let index = 0;
    while (t >= wordTimes[index]) t -= wordTimes[index++];
    const [text, meaning, note] = words[index];
    const typed = Math.min(text.length, Math.floor(t / TYPE) + 1);
    const since = t - (typed - 1) * TYPE;
    const now = text.slice(0, typed), before = text.slice(0, typed - 1);

    const size = Math.min(104, w * 0.29), baseline = 128;
    c.font = `600 ${size}px ${THAI}`;
    const left = (w - c.measureText(text).width) / 2;
    c.fillStyle = INK;
    c.fillText(now, left, baseline);

    // Light up whatever is different from a moment ago: new marks, moved ones, removed parts.
    const changed = (shown, hidden, alpha) => {
      layer.current ??= document.createElement('canvas');
      const extra = layer.current;
      extra.width = ref.current.width;
      extra.height = ref.current.height;
      const e = extra.getContext('2d');
      e.setTransform(dpr, 0, 0, dpr, 0, 0);
      e.font = c.font;
      e.fillStyle = ORANGE;
      e.fillText(shown, left, baseline);
      e.globalCompositeOperation = 'destination-out';
      e.fillText(hidden, left, baseline);
      c.globalAlpha = alpha;
      c.drawImage(extra, 0, 0, w, h);
      c.globalAlpha = 1;
    };
    const glow = Math.max(0, Math.min(1, (typed === text.length ? 1.7 : 0.95) - since) / 0.35);
    if (glow > 0) changed(now, before, Math.min(1, glow));
    if (since < 0.9) changed(before, now, 0.8 * (1 - since / 0.9));

    // The letters as they were typed, one by one.
    const step = 38, row = left + c.measureText(text).width / 2 - (text.length * step) / 2;
    c.textAlign = 'center';
    [...text].forEach((letter, i) => {
      const x = row + i * step;
      c.fillStyle = i === typed - 1 ? ORANGE : i < typed ? INK : 'rgba(28,35,16,.16)';
      c.fillRect(x + 2, h - 78, step - 4, 40);
      if (i >= typed) return;
      c.fillStyle = i === typed - 1 ? INK : LCD;
      c.font = `600 22px ${THAI}`;
      c.fillText(isMark(letter) ? `\u25cc${letter}` : letter, x + step / 2, h - 51);
    });
    c.fillStyle = INK;
    c.font = '600 14px "Hanken Grotesk Variable", system-ui, sans-serif';
    c.fillText(typed === text.length ? (w > 420 ? `${meaning}. ${note}.` : meaning) : 'Typing', w / 2, h - 14);
    c.textAlign = 'left';
  });
  return <canvas className="pic" ref={ref} role="img" aria-label="Animation of Thai words being typed. As each letter is added, the marks above and below stack up, move or change shape." />;
}

// ---------- Handwriting ----------
const letters = [
  { d: 'M112 52C92 32 38 36 38 68c0 34 76 20 76 56 0 36-62 38-86 12', apps: ['Snake', 'Settings', 'Stopwatch'] },
  { d: 'M24 146 40 42 72 112 104 42 122 146', apps: ['Maps', 'Messages', 'Music'] },
  { d: 'M116 62C96 30 30 36 30 96s68 66 88 32', apps: ['Camera', 'Calendar', 'Clock'] },
];
const LETTER = 4.2, DRAWING = 1.3;

export function Handwriting({ playing }) {
  const ref = useRef(null), inkRef = useRef(null), penRef = useRef(null);
  const [now, setNow] = useState({ index: 0, found: 0 });
  useClock(ref, playing, (seconds) => {
    const from = still() && !seconds ? DRAWING + 1.5 : seconds;
    const index = Math.floor(from / LETTER) % letters.length, t = from % LETTER;
    const part = Math.min(1, t / DRAWING), eased = part * part * (3 - 2 * part);
    const ink = inkRef.current;
    ink.setAttribute('d', letters[index].d);
    const length = ink.getTotalLength(), tip = ink.getPointAtLength(length * eased);
    ink.style.strokeDasharray = `${length * eased} ${length + 20}`;
    ink.style.opacity = Math.min(1, (LETTER - t) / 0.3);
    penRef.current.setAttribute('transform', `translate(${tip.x} ${tip.y})`);
    penRef.current.style.opacity = part < 1 ? 1 : 0;
    const found = Math.max(0, Math.min(3, Math.floor((t - DRAWING) / 0.16)));
    setNow((old) => (old.index === index && old.found === found ? old : { index, found }));
  });
  return (
    <div className="pic writing-pad" ref={ref} role="img" aria-label="Animation of letters being written with a finger; matching apps appear beside each one">
      <svg viewBox="0 0 150 180" aria-hidden="true">
        <path ref={inkRef} fill="none" stroke={ORANGE} strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" />
        <circle ref={penRef} r="13" fill={INK} opacity="0" />
      </svg>
      <ul aria-hidden="true">
        {letters[now.index].apps.map((app, i) => <li key={app} className={i < now.found ? 'found' : ''}><b>{app[0]}</b>{app.slice(1)}</li>)}
      </ul>
    </div>
  );
}

// ---------- 360-degree camera ----------
const lenses = [[0, 1.45], [0, -1.45], ...[0, 1, 2, 3, 4].map((i) => [(i * 2 * Math.PI) / 5, 0.42]), ...[0, 1, 2, 3, 4].map((i) => [((i + 0.5) * 2 * Math.PI) / 5, -0.5])];
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function Camera360({ playing }) {
  const ref = useRef(null);
  useClock(ref, playing, (seconds) => {
    const { c, w, h } = prepare(ref.current);
    const facing = seconds * 0.55 + 0.6;
    // The stadium all the way round. `at` says where a direction falls in the picture.
    const at = (angle) => w / 2 + (wrap(angle - facing) / 1.5) * (w / 2);
    const horizon = h * 0.6;
    c.fillStyle = 'rgba(28,35,16,.16)';
    c.fillRect(0, h * 0.2, w, horizon - h * 0.2);
    for (let row = 0; row < 5; row++) {
      for (let i = 0; i < 110; i++) {
        const x = at((i + (row % 2) / 2) * ((2 * Math.PI) / 110));
        if (x < -9 || x > w + 9) continue;
        const cheer = Math.max(0, Math.sin(i * 0.23 - seconds * 3.4)) ** 8; // a wave going round
        c.fillStyle = (i * 7 + row * 13) % 11 === 0 ? ORANGE : 'rgba(28,35,16,.62)';
        c.beginPath();
        c.arc(x, h * 0.26 + row * h * 0.07 - cheer * 6, 4, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.fillStyle = '#8ea331';
    c.fillRect(0, horizon, w, h - horizon);
    c.strokeStyle = 'rgba(255,255,255,.85)';
    for (let i = 0; i < 24; i++) {
      const x = at((i * Math.PI) / 12);
      if (Math.abs(x - w / 2) > w * 0.7) continue;
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(x, horizon);
      c.lineTo(w / 2 + (x - w / 2) * 2.1, h);
      c.stroke();
    }
    for (const end of [0, Math.PI]) {
      const x = at(end);
      if (Math.abs(x - w / 2) > w * 0.6) continue;
      c.strokeStyle = '#fff';
      c.lineWidth = 6;
      c.beginPath();
      for (const [px, py, move] of [[0, 14, 1], [0, -26], [-34, -26, 1], [34, -26], [-34, -88, 1], [-34, -26], [34, -88, 1], [34, -26]]) {
        if (move) c.moveTo(x + px, horizon + py); else c.lineTo(x + px, horizon + py);
      }
      c.stroke();
    }
    // A long pass from one end to the other, right over the camera's head.
    const flight = (seconds % 5.7) / 3.4;
    if (flight < 1) {
      const x = at(flight * Math.PI + (Math.floor(seconds / 5.7) % 2) * Math.PI);
      c.save();
      c.translate(x, horizon - 14 - Math.sin(flight * Math.PI) * h * 0.46);
      c.rotate(flight * 1.6 - 0.8);
      c.fillStyle = '#7a3b1c';
      c.beginPath();
      c.moveTo(-19, 0);
      c.quadraticCurveTo(0, -20, 19, 0);
      c.quadraticCurveTo(0, 20, -19, 0);
      c.fill();
      c.fillStyle = '#fff';
      c.fillRect(-7, -1.5, 14, 3);
      c.restore();
    }

    // The camera, turning in the middle of it all.
    const r = Math.min(62, h * 0.29), x0 = w / 2, y0 = h * 0.62;
    c.fillStyle = INK;
    c.fillRect(x0 - 5, y0, 10, h - y0);
    c.beginPath();
    c.arc(x0, y0, r, 0, Math.PI * 2);
    c.fill();
    c.save();
    c.clip();
    c.fillStyle = '#3d4a26';
    c.beginPath();
    c.arc(x0 - r * 0.35, y0 - r * 0.4, r * 0.95, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = INK;
    c.globalAlpha = 0.55;
    c.beginPath();
    c.arc(x0 + r * 0.12, y0 + r * 0.14, r * 0.98, 0, Math.PI * 2);
    c.fill();
    c.restore();
    for (const [around, up] of lenses) {
      const a = wrap(around - facing);
      const x = Math.sin(a) * Math.cos(up), depth = Math.cos(a) * Math.cos(up), y = Math.sin(up);
      if (depth < 0.08) continue;
      const spot = (radius, colour, slide = 0) => {
        c.fillStyle = colour;
        c.beginPath();
        c.ellipse(x0 + x * r * 0.94 - slide, y0 - y * r * 0.94 - slide, radius * depth, radius, Math.atan2(-y, x), 0, Math.PI * 2);
        c.fill();
      };
      spot(r * 0.27, LCD);
      spot(r * 0.18, '#0c1006');
      spot(r * 0.05, '#fff', r * 0.05);
    }
  });
  return <canvas className="pic" ref={ref} role="img" aria-label="Animation of a round camera with lenses on every side, turning in the middle of a football stadium as a pass flies over it" />;
}

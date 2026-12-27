import { useEffect, useRef, useState } from 'react';
import { DEFAULT_AGGRESSION, SnakeGame, temper } from './snake.js';

const INK = '#1c2310';
const ROUTE = 'rgba(28,35,16,.38)';
const SHORTCUT = '#ff5a1f';
const TICK_MS = 55;

const mood = (aggression) => {
  const { boldUntil, jumpUntil, reckless } = temper(aggression);
  if (reckless) return 'Reckless: can trap itself';
  if (boldUntil > 0) return 'Heads straight for the food';
  return jumpUntil > 0 ? 'Takes a few shortcuts' : 'Follows its whole route';
};

// Fills its parent with a self-playing game of Snake, leaving a hole around every
// element in the parent marked data-clear.
export default function SnakeField() {
  const canvasRef = useRef(null);
  const world = useRef({});
  const [playing, setPlaying] = useState(
    () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const [route, setRoute] = useState(false);
  const [aggression, setAggression] = useState(DEFAULT_AGGRESSION);
  const [crash, setCrash] = useState(null); // how long it got, and whether a visitor placed food

  const draw = () => {
    const { game, cell, left, top, route: showRoute } = world.current;
    const canvas = canvasRef.current;
    if (!game || !canvas) return;
    const c = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.translate(left, top);
    const xy = (s) => [(s % game.width) * cell, Math.floor(s / game.width) * cell];

    if (showRoute) {
      c.strokeStyle = ROUTE;
      c.lineWidth = Math.max(1.5, cell * 0.12);
      c.beginPath();
      for (const s of game.tour) {
        const [x, y] = xy(s);
        c.lineTo(x + cell / 2, y + cell / 2);
      }
      c.closePath();
      c.stroke();
    }

    c.fillStyle = INK;
    const gap = Math.max(1, Math.round(cell * 0.14));
    const size = cell - gap;
    game.body.forEach((s, i) => {
      const [x, y] = xy(s);
      c.fillRect(x, y, size, size);
      if (i === 0) return;
      const [px, py] = xy(game.body[i - 1]);
      c.fillRect(Math.min(x, px), Math.min(y, py), px === x ? size : cell + 1, py === y ? size : cell + 1);
    });
    // Squares reached by a shortcut stay orange until the tail has passed.
    c.fillStyle = SHORTCUT;
    for (const s of game.body) {
      if (!game.shortcut[s]) continue;
      const [x, y] = xy(s);
      c.fillRect(x, y, size, size);
    }
    if (game.body.length) {
      // An eye, so you can find the head.
      const [x, y] = xy(game.head);
      c.clearRect(x + size * 0.32, y + size * 0.32, size * 0.36, size * 0.36);
    }
    if (!game.finished) {
      const [x, y] = xy(game.food);
      const u = size / 2;
      c.fillStyle = INK;
      for (const [dx, dy] of [[0.5, -0.5], [-0.5, 0.5], [1.5, 0.5], [0.5, 1.5]]) c.fillRect(x + dx * u, y + dy * u, u, u);
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const field = canvas.parentElement;

    const build = () => {
      const box = field.getBoundingClientRect();
      const cell = box.width < 700 ? 13 : 18;
      const block = cell * 2;
      const cols = Math.floor((box.width - 8) / block);
      const rows = Math.floor((box.height - 8) / block);
      const left = Math.round((box.width - cols * block) / 2);
      const top = Math.round((box.height - rows * block) / 2);
      const holes = [...field.querySelectorAll('[data-clear]')].map((el) => {
        const r = el.getBoundingClientRect();
        const pad = cell * 0.6;
        return [r.left - box.left - left - pad, r.top - box.top - top - pad, r.right - box.left - left + pad, r.bottom - box.top - top + pad];
      });
      const key = JSON.stringify([cols, rows, holes.flat().map(Math.round)]);
      if (key === world.current.key) return;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(box.width * dpr);
      canvas.height = Math.round(box.height * dpr);
      const open = (x, y) =>
        !holes.some(([l, t, r, b]) => x * block < r && (x + 1) * block > l && y * block < b && (y + 1) * block > t);
      const game = new SnakeGame(cols, rows, open);
      game.aggression = world.current.aggression ?? DEFAULT_AGGRESSION;
      setCrash(null);
      // Start mid-game, so there is something to look at straight away.
      for (let i = 0; i < 20000 && game.body.length < game.size * 0.03 && game.step(); i++);
      Object.assign(world.current, { key, game, cell, left, top });
      draw();
    };

    build();
    document.fonts?.ready.then(build);
    let timer;
    const watch = new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(build, 150); });
    watch.observe(field);
    return () => { clearTimeout(timer); watch.disconnect(); };
  }, []);

  useEffect(() => { world.current.route = route; draw(); }, [route]);

  useEffect(() => {
    if (!playing) return undefined;
    let frame, last = 0, onScreen = true, restAt = 0;
    const seen = new IntersectionObserver((all) => { onScreen = all.at(-1).isIntersecting; });
    seen.observe(canvasRef.current);
    const loop = (now) => {
      frame = requestAnimationFrame(loop);
      const { game } = world.current;
      if (!onScreen || !game || now - last < TICK_MS) return;
      last = now;
      if (game.finished) {
        // Board full, or trapped. Give people time to see it, then start again.
        restAt ||= now;
        if (now - restAt > (game.crashed ? 20000 : 4000)) again();
      } else {
        restAt = 0;
        game.step();
        if (game.crashed) setCrash({ length: game.body.length, visitor: game.dared });
      }
      draw();
    };
    frame = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(frame); seen.disconnect(); };
  }, [playing]);

  const again = () => { world.current.game.reset(); setCrash(null); draw(); };
  const changeAggression = (e) => {
    const value = Number(e.target.value) / 100;
    setAggression(value);
    world.current.aggression = value;
    if (world.current.game) world.current.game.aggression = value;
  };

  const moveFood = (e) => {
    const { game, cell, left, top } = world.current;
    if (!game || game.finished) return;
    const box = canvasRef.current.getBoundingClientRect();
    const x = Math.floor((e.clientX - box.left - left) / cell);
    const y = Math.floor((e.clientY - box.top - top) / cell);
    if (x < 0 || y < 0 || x >= game.width || y >= game.height) return;
    game.placeFood(x + y * game.width);
    draw();
  };

  return (
    <>
      <canvas ref={canvasRef} onClick={moveFood} role="img" aria-label="A game of Snake playing itself" />
      {crash && (
        <div className="trapped" role="status">
          <h2>{crash.visitor ? 'You beat the snake!' : 'It trapped itself'}</h2>
          <p>{crash.visitor
            ? `Congratulations. Your food lured it into a dead end when it was ${crash.length} squares long.`
            : `That’s what being reckless gets you. It was ${crash.length} squares long.`}</p>
          <button type="button" onClick={again}>Play again</button>
        </div>
      )}
      <div className="controls" data-clear>
        <p>A version of my algorithm steers this snake. Orange marks its shortcuts. Tap the board to move its food, and see if you can trap it.</p>
        <label className="aggression">
          <span>Aggressiveness</span>
          <input type="range" min="0" max="100" step="5" value={Math.round(aggression * 100)} onChange={changeAggression} aria-valuetext={mood(aggression)} />
          <output>{mood(aggression)}</output>
        </label>
        <button type="button" onClick={() => setPlaying((p) => !p)}>{playing ? 'Pause' : 'Play'}</button>
        <button type="button" aria-pressed={route} onClick={() => setRoute((r) => !r)}>
          {route ? 'Hide its route' : 'Show its route'}
        </button>
      </div>
    </>
  );
}

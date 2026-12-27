import { useEffect, useRef, useState } from 'react';
import { Flight, groundAt, turnTo } from './vtol.js';
import { Renderer } from './vtolRender.js';

const KEYS = {
  w: 'forward', s: 'back', a: 'left', d: 'right', ArrowUp: 'forward', ArrowDown: 'back', ArrowLeft: 'left', ArrowRight: 'right',
  // Ctrl works too, but the screen says C: Ctrl+W closes the tab in most browsers.
  Shift: 'up', c: 'down', Control: 'down', ' ': 'fire',
};
const BEST = 'vtol-best-leg-1-fast';
const readBest = () => { try { return Number(localStorage.getItem(BEST)) || null; } catch { return null; } };
const saveBest = (seconds) => { try { localStorage.setItem(BEST, String(seconds)); } catch { /* private window */ } };

export default function VtolGame() {
  const gameRef = useRef(null), canvasRef = useRef(null);
  const hudRef = useRef({});
  const flightRef = useRef(null);
  flightRef.current ??= new Flight();
  const keys = useRef({});
  const [screen, setScreen] = useState('title'); // title, flying, crashed or arrived
  const [wings, setWings] = useState(false);
  const [ready, setReady] = useState(false); // high enough to switch
  const [best, setBest] = useState(readBest);
  const [full, setFull] = useState(false);

  // Fill the whole screen where the browser allows it. iPhones don't, so there
  // (and inside some embedded pages) the game fills the browser window instead.
  useEffect(() => {
    if (!full) return undefined;
    const root = document.documentElement;
    const changed = () => { if (!document.fullscreenElement) setFull(false); };
    const escape = (e) => { if (e.key === 'Escape') setFull(false); };
    root.classList.add('playing-full');
    document.addEventListener('fullscreenchange', changed);
    document.addEventListener('keydown', escape);
    return () => {
      root.classList.remove('playing-full');
      document.removeEventListener('fullscreenchange', changed);
      document.removeEventListener('keydown', escape);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  }, [full]);
  const toggleFull = () => {
    if (!full) {
      gameRef.current.requestFullscreen?.({ navigationUI: 'hide' })
        // Some browsers let a full screen game have Ctrl+W to itself.
        ?.then(() => navigator.keyboard?.lock?.(['KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyF', 'KeyC']))
        .catch(() => { /* filling the window will do */ });
    }
    setFull(!full);
    gameRef.current.focus({ preventScroll: true });
  };

  useEffect(() => {
    const flight = flightRef.current;
    const renderer = new Renderer(canvasRef.current);
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const camera = { yaw: flight.yaw, height: 22, away: 24, tilt: 0.8, y: flight.y, rush: 0 };
    let seconds = 0;

    const drawTitle = () => {
      // Circle slowly round the aircraft, hovering over its pad.
      const { from } = flight;
      const model = { ...flight, x: from.x, z: from.z, y: from.y + 24 + Math.sin(seconds * 1.4) * 0.5, state: 'air', climb: 0, height: 24, bank: 0, pitch: 0, blend: 0 };
      const yaw = flight.yaw + 2.5 + seconds * 0.16;
      const away = Math.max(19, (19.5 * renderer.h) / renderer.w);
      renderer.look([from.x - Math.sin(yaw) * away, model.y + away * 0.62, from.z - Math.cos(yaw) * away], yaw, -0.5, renderer.w < 700 ? 0.42 : 0.5);
      renderer.sky();
      renderer.terrain(null);
      renderer.aircraft(model, seconds, { air: still ? 0.3 : seconds });
    };

    const drawFlight = (dt) => {
      camera.yaw += turnTo(camera.yaw, flight.yaw) * Math.min(1, 3 * dt);
      const settle = Math.min(1, 2.5 * dt);
      camera.y += (flight.y - camera.y) * Math.min(1, 6 * dt);
      camera.rush += (Math.min(1, Math.abs(flight.speed) / 210) - camera.rush) * Math.min(1, 4 * dt);
      // Near the pad on the fans, move overhead to line up the landing.
      const landing = !flight.wings && flight.distance < 130 ? 1 : 0;
      // On the fans look down from above; on the wings drop in low behind.
      camera.height += ((flight.wings ? 6.5 : 22 + 12 * landing) - camera.height) * settle;
      camera.away += ((flight.wings ? 28 : 24 - 6 * landing) - camera.away) * settle;
      camera.tilt += ((flight.wings ? 0.66 : 0.8 + 0.16 * landing) - camera.tilt) * settle;
      const scale = Math.max(1, (0.88 * renderer.h) / renderer.w); // tall screens need more room
      const away = camera.away * scale + 6 * camera.rush;
      const x = flight.x - Math.sin(camera.yaw) * away, z = flight.z - Math.cos(camera.yaw) * away;
      const y = Math.max(camera.y + camera.height * scale, groundAt(x, z) + 4);
      renderer.look([x, y, z], camera.yaw, -Math.atan2(y - flight.y, away) * camera.tilt, renderer.h > renderer.w ? 0.37 : 0.46, still ? 0 : camera.rush);
      renderer.sky();
      renderer.terrain(flight.to, flight.lasers);
      renderer.beam(flight.to);
      if (flight.state === 'air' && flight.lasers.lock) renderer.target(flight.lasers.lock);
      renderer.shots(flight.lasers);
      if (!still && camera.rush > 0.3 && flight.state === 'air') renderer.streaks(flight, seconds, camera.rush);
      if (!still && !flight.wings && flight.state === 'air') renderer.dust(flight, 1 - camera.rush);
      renderer.aircraft(flight, seconds, { air: still ? 0.3 : seconds });
    };

    const updateHud = () => {
      const hud = hudRef.current;
      if (!hud.hint) return;
      hud.height.textContent = `${Math.max(0, Math.round(flight.height))} m`;
      hud.speed.textContent = `${Math.round(Math.abs(flight.speed) * 3.6)} km/h`;
      hud.distance.textContent = flight.distance < 1000 ? `${Math.round(flight.distance)} m` : `${(flight.distance / 1000).toFixed(1)} km`;
      hud.score.textContent = flight.lasers.score;
      hud.arrow.style.transform = `rotate(${flight.bearing}rad)`;
      hud.time.textContent = `${flight.legTime.toFixed(1)} s`;
      const hint = flight.hint();
      if (hud.hint.textContent !== hint) hud.hint.textContent = hint;
      setWings(flight.wings);
      setReady(flight.canSwitch());
    };

    const paint = (dt) => {
      if (screen === 'title') drawTitle();
      else drawFlight(dt);
    };

    paint(1);
    updateHud();
    const resize = new ResizeObserver(() => { renderer.resize(); paint(0); });
    resize.observe(canvasRef.current);
    if (screen === 'title' && still) return () => resize.disconnect();

    let frame, last, onScreen = true;
    const seen = new IntersectionObserver((all) => { onScreen = all.at(-1).isIntersecting; if (!onScreen) keys.current = {}; });
    seen.observe(canvasRef.current);
    const loop = (now) => {
      frame = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - (last ?? now)) / 1000);
      last = now;
      if (!onScreen) return;
      seconds += dt;
      if (screen === 'flying') {
        flight.step(keys.current, dt);
        updateHud();
        if (flight.state === 'arrived') {
          const time = Math.round(flight.legTime * 10) / 10;
          if (flight.leg === 0 && (!readBest() || time < readBest())) { saveBest(time); setBest(time); }
          setScreen('arrived');
        } else if (flight.state === 'crashed') setScreen('crashed');
      }
      paint(dt);
    };
    frame = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(frame); resize.disconnect(); seen.disconnect(); };
  }, [screen]);

  // Ask before closing the tab if Ctrl+W was meant for the aircraft.
  const ctrl = useRef(false);
  useEffect(() => {
    if (screen !== 'flying') return undefined;
    const ask = (e) => { if (ctrl.current) e.preventDefault(); };
    window.addEventListener('beforeunload', ask);
    return () => window.removeEventListener('beforeunload', ask);
  }, [screen]);
  // Someone still shooting when the flight ends shouldn't press the button that appears.
  const ended = useRef(0);
  useEffect(() => { ended.current = screen === 'flying' ? Infinity : performance.now(); }, [screen]);
  const shooting = useRef(false);

  const play = (prepare) => {
    prepare?.();
    keys.current = {};
    setScreen('flying');
    gameRef.current.focus({ preventScroll: true });
  };
  const flight = flightRef.current;

  const onKey = (e, down) => {
    if (full && e.key === 'Escape') return; // Leaves full screen, not the flight.
    if (e.key === ' ' && screen !== 'flying') {
      if (down && !e.repeat && performance.now() - ended.current > 700) shooting.current = false;
      if (shooting.current) e.preventDefault();
      return;
    }
    if (screen !== 'flying' || (down && (e.metaKey || e.altKey))) return;
    if (e.key === 'Escape') { if (down) { flight.restart(); setScreen('title'); } return; }
    const key = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (e.key === 'Control') ctrl.current = down;
    if (e.key === ' ') shooting.current = true;
    if (e.key.toLowerCase() === 'f') { if (down && !e.repeat) flight.switchMode(); } else if (key) keys.current[key] = down;
    else return;
    e.preventDefault();
  };

  const hold = (name) => {
    const set = (down) => (e) => {
      e.preventDefault();
      if (down) e.currentTarget.setPointerCapture?.(e.pointerId);
      keys.current[name] = down;
    };
    return { onPointerDown: set(true), onPointerUp: set(false), onPointerCancel: set(false), onLostPointerCapture: set(false), onContextMenu: (e) => e.preventDefault(), tabIndex: -1 };
  };
  const hud = (name) => (el) => { hudRef.current[name] = el; };
  const Arrow = ({ turn }) => <svg viewBox="0 0 24 24" style={{ transform: `rotate(${turn}deg)` }} aria-hidden="true"><path d="M12 4 21 18H3z" fill="currentColor" /></svg>;

  return (
    <div className="game-place">
    <div className={full ? 'game full' : 'game'} ref={gameRef} tabIndex={-1} aria-label="VTOL flying game"
      onKeyDown={(e) => onKey(e, true)} onKeyUp={(e) => onKey(e, false)} onBlur={() => { keys.current = {}; ctrl.current = false; }}>
      <canvas ref={canvasRef} role="img" aria-label="A white crescent-shaped aircraft with four lifting fans over low-polygon hills" />
      <button type="button" className={screen === 'title' ? 'expand' : 'expand below'} aria-label={full ? 'Leave full screen' : 'Full screen'} title={full ? 'Leave full screen' : 'Full screen'} onClick={toggleFull}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d={full ? 'M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6' : 'M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6'} fill="none" stroke="currentColor" strokeWidth="2.5" /></svg>
      </button>

      {screen === 'title' && (
        <div className="panel">
          <h3>Fly it yourself</h3>
          <p>Take off straight up, switch to the wings, then land on the next pad. Shoot anything in between.</p>
          <p className="mouse keys"><b>W S</b> speed, <b>A D</b> turn, <b>Shift</b> climb, <b>C</b> or <b>Ctrl</b> descend, <b>F</b> switch mode, <b>Space</b> shoot</p>
          <button type="button" onClick={() => play()}>Start</button>
        </div>
      )}
      {screen === 'crashed' && (
        <div className="panel" role="status">
          <h3>Good thing it is a simulator</h3>
          <p>{flight.reason}</p>
          <button type="button" autoFocus onClick={() => play(() => flight.restart())}>Try again</button>
        </div>
      )}
      {screen === 'arrived' && (
        <div className="panel" role="status">
          <h3>Landed</h3>
          <p>{flight.legTime.toFixed(1)} seconds, {flight.distance.toFixed(1)} m from the middle of the pad, {flight.lasers.score} points.
            {flight.leg === 0 && best && ` Best for this leg: ${best.toFixed(1)} seconds.`}</p>
          <button type="button" autoFocus onClick={() => play(() => flight.nextLeg())}>Fly to the next pad</button>
          <button type="button" onClick={() => play(() => flight.restart())}>Fly this one again</button>
        </div>
      )}

      {screen !== 'title' && (
        <dl className="hud">
          <div><dt>Height</dt><dd ref={hud('height')} /></div>
          <div><dt>Speed</dt><dd ref={hud('speed')} /></div>
          <div><dt>Next pad</dt><dd><span ref={hud('distance')} /><i ref={hud('arrow')}><Arrow turn={0} /></i></dd></div>
          <div><dt>Time</dt><dd ref={hud('time')} /></div>
          <div><dt>Score</dt><dd ref={hud('score')} /></div>
        </dl>
      )}
      {screen === 'flying' && (
        <>
          <p className="hint" ref={hud('hint')} role="status" />
          <div className="pads">
            <div className="cross">
              <button type="button" aria-label={wings ? 'Faster' : 'Forward'} {...hold('forward')}><Arrow turn={0} /><kbd>W</kbd></button>
              <button type="button" aria-label="Turn left" {...hold('left')}><Arrow turn={-90} /><kbd>A</kbd></button>
              <button type="button" aria-label="Turn right" {...hold('right')}><Arrow turn={90} /><kbd>D</kbd></button>
              <button type="button" aria-label={wings ? 'Slower' : 'Back'} {...hold('back')}><Arrow turn={180} /><kbd>S</kbd></button>
            </div>
            <div className="mid">
              <button type="button" className="mode" disabled={!ready} tabIndex={-1} onClick={() => { flight.switchMode(); gameRef.current.focus({ preventScroll: true }); }}>
                {wings ? 'Switch to fans' : 'Switch to wings'}<kbd>F</kbd>
              </button>
              <button type="button" className="fire" {...hold('fire')}>Lasers<kbd>Space</kbd></button>
            </div>
            <div className="lift">
              <button type="button" {...hold('up')}>Climb<kbd>Shift</kbd></button>
              <button type="button" {...hold('down')}>Descend<kbd>C</kbd></button>
            </div>
          </div>
        </>
      )}
    </div>
    </div>
  );
}

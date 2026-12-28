import { useRef, useState } from 'react';
import { prepare, still, useClock } from './Shipped.jsx';

// The short-cavity laser in Figure J.4 of the thesis: flash lamp, Nd:YAG rod, passive
// Q-switch, and a crystal that doubles the frequency.

// The distance between the two mirrors, in drawing units. The drawing is 560 wide.
// Everything after the front mirror moves to fit.
const CAVITY = 226;

const REAR = 48, FRONT = REAR + CAVITY; // the mirrors
const BEAM = 118, TABLE = 226; // heights
const CHAMBER = { left: FRONT - 150, width: 124 }; // the lamp and the crystal rod
const SWITCH = REAR + (CHAMBER.left - REAR) * 0.52;
const DOUBLER = FRONT + 66;
const MOUNTS = [DOUBLER + 78, DOUBLER + 148].filter((x) => x < 540); // the green beam passes through

// One pulse, slowed down enormously: when each stage ends, in seconds.
const CHARGED = 2.6, RELEASED = 6.4, GONE = 7.6, CYCLE = 9;
const PASSES = 7; // trips between the mirrors. Odd, so it ends at the front.
const stages = [
  'A lamp flashes, and a crystal rod soaks up the energy.',
  'The rod’s glow turns a dark crystal clear. Now light can bounce between two mirrors, stronger on every pass.',
  'It all leaves in one short pulse. Another crystal turns it from infrared to green.',
];

const NIGHT = '#211d42', PALE = '#d9d6ea', METAL = '#8c87a8', DARK = '#4b4670', WHITE = '#ffffff';
const INFRARED = '#ff5a1f', GREEN = '#3dff9a';

function paint(c, time) {
  const box = (colour, x, y, w, h) => { c.fillStyle = colour; c.fillRect(x, y, w, h); };
  const glow = (colour, alpha, x, y, rx, ry) => {
    c.globalAlpha = Math.max(0, alpha);
    c.fillStyle = colour;
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    c.fill();
    c.globalAlpha = 1;
  };
  const line = (colour, alpha, from, to, width) => {
    c.globalAlpha = Math.max(0, alpha);
    box(colour, Math.min(from, to), BEAM - width / 2, Math.abs(to - from), width);
    c.globalAlpha = 1;
  };
  const post = (x) => { box(METAL, x - 5, BEAM + 18, 10, TABLE - BEAM - 18); box(DARK, x - 17, TABLE - 9, 34, 9); };
  const hose = (colour, width, from, dip) => {
    c.strokeStyle = colour;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(from, BEAM + 38);
    c.bezierCurveTo(from, dip, from - 110, dip + 4, -10, dip - 26);
    c.stroke();
  };

  const building = time > CHARGED && time < RELEASED;
  const passes = building ? ((time - CHARGED) / (RELEASED - CHARGED)) * PASSES : 0;
  const strength = building ? (passes / PASSES) ** 2 : 0;
  const stored = time < CHARGED ? Math.min(1, time / (CHARGED - 0.4)) : building ? 1 - strength * 0.85 : 0.1;
  const flash = time < CHARGED ? Math.min(1, time * 8) * Math.exp(-Math.max(0, time - 0.5) * 1.3) : 0;

  box(NIGHT, 0, 0, 560, 300);

  // The table, with its grid of bolt holes.
  box('#3a3565', 0, TABLE, 560, 74);
  box('#5a5490', 0, TABLE, 560, 5);
  c.fillStyle = NIGHT;
  for (let row = 0; row < 3; row++) for (let x = 14 + (row % 2) * 14; x < 560; x += 28) {
    c.beginPath();
    c.arc(x, TABLE + 20 + row * 20, 2.2, 0, Math.PI * 2);
    c.fill();
  }

  // Power for the lamp, and water to cool it.
  hose('#0f0c22', 6, CHAMBER.left + 16, TABLE + 40);
  hose(METAL, 9, CHAMBER.left + 44, TABLE + 66);
  hose(PALE, 9, CHAMBER.left + 82, TABLE + 74);
  hose('#e0452f', 6, CHAMBER.left + 108, TABLE + 56);

  // The rear mirror.
  post(REAR);
  box(METAL, REAR - 18, BEAM - 26, 12, 52);
  box(PALE, REAR - 18, BEAM - 26, 5, 52);
  box(WHITE, REAR - 6, BEAM - 22, 6, 44);

  // The switch: a crystal that is dark until enough light falls on it.
  post(SWITCH);
  box(METAL, SWITCH - 14, BEAM - 28, 28, 56);
  box(PALE, SWITCH - 14, BEAM - 28, 28, 5);
  box('#0f0c22', SWITCH - 14, BEAM - 11, 28, 22);
  const clear = Math.max(0, Math.min(1, (time - CHARGED + 0.3) * 1.6, (CYCLE - time) * 2));
  c.globalAlpha = 0.12 + clear * 0.7;
  box('#cfe0ff', SWITCH - 14, BEAM - 11, 28, 22);
  c.globalAlpha = 1;

  // The chamber, cut open to show the lamp above the rod.
  const { left, width } = CHAMBER, middle = left + width / 2;
  box(DARK, left - 6, TABLE - 16, width + 12, 16);
  box(METAL, left + 10, BEAM + 38, width - 20, TABLE - 16 - BEAM - 38);
  box(PALE, left, BEAM - 44, width, 82);
  box(WHITE, left, BEAM - 44, width, 5);
  box('#17132f', left + 9, BEAM - 34, width - 18, 60);
  c.save();
  c.beginPath();
  c.rect(left + 9, BEAM - 34, width - 18, 60);
  c.clip();
  glow('#fff3c4', flash * 0.35, middle, BEAM - 19, 90, 60);
  glow('#fff3c4', flash * 0.6, middle, BEAM - 19, 62, 22);
  c.restore();
  box(flash > 0.08 ? '#fffbe8' : '#6660b4', left + 16, BEAM - 24, width - 32, 9);
  box('#5b2f6e', left + 9, BEAM - 7, width - 18, 14);
  c.globalAlpha = stored;
  box('#ff5fc4', left + 9, BEAM - 7, width - 18, 14);
  c.globalAlpha = 1;

  // The front mirror lets a little light out. The second crystal waits behind it.
  post(FRONT);
  box(METAL, FRONT + 6, BEAM - 26, 12, 52);
  box(NIGHT, FRONT + 6, BEAM - 9, 12, 18);
  c.globalAlpha = 0.75;
  box(WHITE, FRONT, BEAM - 22, 6, 44);
  c.globalAlpha = 1;
  post(DOUBLER);
  box(METAL, DOUBLER - 20, BEAM - 22, 40, 44);
  box(PALE, DOUBLER - 20, BEAM - 22, 40, 5);
  box('#9ff5ff', DOUBLER - 20, BEAM - 9, 40, 18);

  for (const x of MOUNTS) {
    post(x);
    box(METAL, x - 7, BEAM - 28, 14, 56);
    box(PALE, x - 7, BEAM - 28, 5, 56);
    box(NIGHT, x - 7, BEAM - 9, 14, 18);
  }

  // The light itself.
  if (building) {
    const along = passes % 2 < 1 ? passes % 1 : 1 - (passes % 1);
    const x = REAR + 8 + along * (CAVITY - 16);
    line(INFRARED, 0.15 + strength * 0.75, REAR, FRONT, 1.5 + strength * 5);
    glow(INFRARED, 0.25 + strength * 0.35, x, BEAM, 16 + strength * 16, 5 + strength * 9);
    glow('#ffe0d2', 0.5 + strength * 0.5, x, BEAM, 9 + strength * 9, 2 + strength * 3.5);
  } else if (time >= RELEASED) {
    const x = FRONT + ((time - RELEASED) / (GONE - RELEASED)) * (660 - FRONT);
    const fade = 1 - Math.max(0, time - GONE) * 1.6;
    line(INFRARED, fade * 0.9, FRONT, Math.min(x, DOUBLER), 6);
    if (x > DOUBLER) line(GREEN, fade, DOUBLER, Math.min(560, x), 7);
    if (x < 640) {
      const green = x > DOUBLER;
      glow(green ? GREEN : INFRARED, 0.5, x, BEAM, 34, 14);
      glow(green ? '#eafff3' : '#ffe0d2', 1, x, BEAM, 20, 5.5);
    }
  }
}

export default function PulsedLaser() {
  const ref = useRef(null);
  const [stage, setStage] = useState(0);
  const [quiet] = useState(still);
  useClock(ref, !quiet, (seconds) => {
    const time = quiet ? GONE - 0.35 : seconds % CYCLE;
    setStage(time < CHARGED ? 0 : time < RELEASED ? 1 : 2);
    const { c, w, dpr } = prepare(ref.current);
    c.setTransform((dpr * w) / 560, 0, 0, (dpr * w) / 560, 0, 0);
    paint(c, time);
  });
  return (
    <figure className="laser">
      <canvas ref={ref} role="img" aria-label="Animation of a pulsed laser in slow motion. A lamp charges a crystal rod, light builds up between two mirrors close together, and a green pulse comes out." />
      <figcaption>{stages.map((text, i) => <span key={text} className={i === stage ? 'now' : undefined} aria-hidden={i !== stage && !quiet}>{text}</span>)}</figcaption>
    </figure>
  );
}

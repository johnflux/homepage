import { useRef, useState } from 'react';
import { still, useClock } from './Shipped.jsx';

const script = [
  '@MAIN',
  '; Morning. Make tea, or water the flowers?',
  'PRINTFORML 朝　所持金 {MONEY}円',
  'DRAWLINE',
  'PRINTBUTTON "[1] お茶をいれる ", 1',
  'PRINTBUTTON "[2] 花に水をやる ", 2',
  'INPUT',
];
const LINE = 0.8, SWAP = 7, CLICK = 10.6, END = 15; // seconds

export default function Emuera({ playing }) {
  const ref = useRef(null);
  const [step, setStep] = useState(0);
  // Steps: 0-6 running that line, 7 swapping, 8 the new screen, 9 after the click.
  useClock(ref, playing, (s) => {
    const t = still() && !s ? CLICK - 1 : s % END;
    setStep(t < SWAP ? Math.min(6, Math.floor(t / LINE)) : t < SWAP + 1.4 ? 7 : t < CLICK ? 8 : 9);
  });
  const patched = step > 7;
  const note = step < 7 ? 'The interpreter runs the game’s own script, line by line' : step === 7 ? 'A patch replaces the routine while the game is running' : 'Same game, same values, new interface';
  return (
    <div className="emuera" ref={ref} role="img" aria-label="Animation: a Japanese game script runs line by line and prints a text menu, then a patch turns the menu into a graphical screen with buttons">
      <pre>{script.map((line, i) => <span key={line} className={i === step || (step === 7 && i === 0) ? 'now' : ''}>{line}{'\n'}</span>)}</pre>
      <div className="output">
        <div className={patched ? 'text off' : 'text'} lang="ja">
          <p style={{ opacity: +(step >= 2) }}>朝　所持金 500円</p>
          <p className="rule" style={{ opacity: +(step >= 3) }}>{'-'.repeat(120)}</p>
          <p><span style={{ opacity: +(step >= 4) }}>[1] お茶をいれる </span><span style={{ opacity: +(step >= 5) }}>[2] 花に水をやる </span></p>
          <p style={{ opacity: +(step >= 6) }}>&gt; <i /></p>
        </div>
        <div className={patched ? 'gui' : 'gui off'} lang="ja">
          <p><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="6" fill="#ffc64a" /><path d="M12 1v3M12 20v3M1 12h3M20 12h3M4.200 4.200l2.100 2.100M17.700 17.700l2.100 2.100M4.200 19.800l2.100-2.100M17.700 6.300l2.100-2.100" stroke="#ffc64a" strokeWidth="2" /></svg>朝<b>500円</b></p>
          <div>
            <span className={step === 9 ? 'pressed' : ''}><svg viewBox="0 0 40 32"><path d="M7 12h22v9a8 8 0 0 1-8 8h-6a8 8 0 0 1-8-8z" fill="#7fb069" /><path d="M29 14h3a4 4 0 0 1 0 9h-3" fill="none" stroke="#7fb069" strokeWidth="2.500" /><path d="M14 8q-3-3 0-6M22 8q-3-3 0-6" fill="none" stroke="#fff" strokeWidth="2" /></svg>お茶をいれる</span>
            <span><svg viewBox="0 0 40 32"><path d="M20 31V16" stroke="#7fb069" strokeWidth="2.500" /><g fill="#f58fb0"><circle cx="20" cy="5" r="4" /><circle cx="26" cy="10" r="4" /><circle cx="24" cy="16" r="4" /><circle cx="16" cy="16" r="4" /><circle cx="14" cy="10" r="4" /></g><circle cx="20" cy="11" r="3.500" fill="#ffc64a" /></svg>花に水をやる</span>
          </div>
        </div>
      </div>
      <p className="caption">{note}</p>
    </div>
  );
}

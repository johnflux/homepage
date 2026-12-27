import { useEffect, useState } from 'react';
import { cards, goals, refusal, solve } from './lean.js';

/** The goal, with the part that just changed marked. */
function Goal({ text, before }) {
  if (!before || before === text) return text;
  const a = before.split(' '), b = text.split(' ');
  let start = 0, end = 0;
  while (start < b.length && a[start] === b[start]) start++;
  while (end < Math.min(a.length, b.length) - start && a.at(-1 - end) === b.at(-1 - end)) end++;
  const cut = b.length - end;
  if (start === cut && start > 0) start--; // Something was removed: mark where it was.
  return <>{b.slice(0, start).join(' ')} <mark>{b.slice(start, cut).join(' ')}</mark> {b.slice(cut).join(' ')}</>;
}

// Break long rules after the equals sign or a comma, nowhere else.
const tidy = (rule) => rule.replaceAll(' ', '\u00a0').replace(rule.includes(',') ? ',\u00a0' : '=\u00a0', (at) => `${at[0]} `);

export default function LeanCards() {
  const [path, setPath] = useState(['start']);
  const [message, setMessage] = useState('');
  const [showing, setShowing] = useState(false);
  const name = path.at(-1), goal = goals[name], done = name === 'done';
  const newCase = name === 'zero' || name === 'step' || done;

  const play = (card) => {
    const next = goal.plays[card];
    if (!next) return setMessage(refusal(name, card));
    setPath([...path, next]);
    setMessage(next === 'step' ? 'That case is proved. One to go.' : '');
  };
  const back = (to) => { setShowing(false); setPath(to); setMessage(''); };

  useEffect(() => {
    if (!showing) return undefined;
    if (done) { setShowing(false); return undefined; }
    const wait = setTimeout(() => play(solve(name)[0]), 1300);
    return () => clearTimeout(wait);
  });

  const next = showing && !done ? solve(name)[0] : null;
  return (
    <div className="lean">
      <div className={done ? 'goal done' : 'goal'}>
        <p>{goal.part}</p>
        <strong key={path.length} aria-live="polite"><Goal text={goal.text} before={newCase ? null : goals[path.at(-2)]?.text} /></strong>
        <p className="say" role="status">{done ? 'add_comm is now a card you can play in later levels.' : message || (goal.ih ? 'You may assume ih: a + b = b + a' : 'Pick a card to play')}</p>
      </div>
      <div className="hand">
        {cards.map(({ id, name: label, rule }) => (
          <button type="button" key={id} disabled={done} className={id === next ? 'next' : ''} onClick={() => { setShowing(false); play(id); }}>
            <b>{label}</b><span>{tidy(rule)}</span>
          </button>
        ))}
        {done && <div className="won"><b>add_comm</b><span>a + b = b + a</span></div>}
      </div>
      <p className="links">
        {done ? <button type="button" onClick={() => back(['start'])}>Play again</button> : (
          <>
            <button type="button" disabled={path.length < 2} onClick={() => back(path.slice(0, -1))}>Undo</button>
            <button type="button" onClick={() => setShowing(!showing)}>{showing ? 'Stop' : 'Show me the proof'}</button>
          </>
        )}
      </p>
    </div>
  );
}

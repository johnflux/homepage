// Illustrations. Light comes from the upper left throughout.

export function Helicopter() {
  return (
    <svg viewBox="0 0 400 340" role="img" aria-label="Drawing of the Mars Helicopter in flight">
      <ellipse cx="215" cy="318" rx="92" ry="9" fill="#7c2a10" opacity=".45" />
      <g stroke="#2b1a14" strokeLinecap="round" fill="none">
        <path d="M184 196 120 286M216 196 280 286" strokeWidth="5" />
        <path d="M192 200 160 278M208 200 240 278" strokeWidth="4" stroke="#54352a" />
        <path d="M110 287h20M270 287h20M152 279h16M232 279h16" strokeWidth="6" />
      </g>
      <path d="M197 48h6v110h-6z" fill="#3a2821" />
      <path d="M163 40h74v9h-74z" fill="#1f2c4c" /><path d="M163 40h74v3h-74z" fill="#6d86bd" />
      <path d="M176 40v9M189 40v9M202 40v9M215 40v9M228 40v9" stroke="#0f1830" />
      <path d="M200 74C130 62 70 64 22 76c52 10 120 10 178 6z" fill="#2b1a14" />
      <path d="M200 74c70-12 130-10 178 2-52 10-120 10-178 6z" fill="#3d2820" />
      <path d="M200 108C140 98 86 102 40 116c50 6 110 6 160 0z" fill="#3d2820" />
      <path d="M200 108c60-10 114-6 160 8-50 6-110 6-160 0z" fill="#2b1a14" />
      <path d="M188 66h24v24h-24zM188 100h24v24h-24z" fill="#8c7a70" /><path d="M188 66h8v24h-8zM188 100h8v24h-8z" fill="#cdbdb2" />
      <path d="M164 146h72v58h-72z" fill="#d9b04c" /><path d="M164 146h26v58h-26z" fill="#f4d67c" />
      <path d="M212 146h24v58h-24z" fill="#a87a26" />
      <path d="M164 164h72M164 184h72" stroke="#8a611a" strokeWidth="1.5" />
      <circle cx="200" cy="175" r="8" fill="#2b1a14" /><circle cx="198" cy="173" r="2.5" fill="#fff" />
    </svg>
  );
}

const Wheel = ({ x }) => (
  <g transform={`translate(${x} 286)`}>
    <circle r="29" fill="#2b1a14" /><circle r="29" fill="none" stroke="#54352a" strokeWidth="5" strokeDasharray="7 6" />
    <circle r="15" fill="#b9a89d" /><path d="M-15 0a15 15 0 0 1 15-15V0z" fill="#e6dad1" /><circle r="5" fill="#2b1a14" />
  </g>
);

export function Rover() {
  return (
    <svg viewBox="0 0 400 340" role="img" aria-label="Drawing of a six-wheeled model rover">
      <ellipse cx="208" cy="316" rx="172" ry="10" fill="#7c2a10" opacity=".45" />
      <path d="M76 284 128 228h110l86 56M128 228l72 56" stroke="#6e5a50" strokeWidth="11" fill="none" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M88 162h226l14 20v50H88z" fill="#efe6dd" /><path d="M88 206h240v26H88z" fill="#c7b6a9" />
      <path d="M278 162h36l14 20v50h-50z" fill="#b19d8f" />
      <path d="M100 148h190v14H100z" fill="#1f2c4c" /><path d="M100 148h190v4H100z" fill="#6d86bd" />
      <path d="M118 176h62v40h-62z" fill="#2f7a4a" /><path d="M126 184h18v16h-18z" fill="#1c2310" /><path d="M152 184h20M152 191h20M152 198h20M126 208h46" stroke="#b9dcae" strokeWidth="3" />
      <path d="M192 176h54v40h-54z" fill="#1f7f94" /><path d="M200 190h38v10h-38z" fill="#12333c" /><path d="M200 183h38M200 208h38" stroke="#dff2f5" strokeWidth="3" strokeDasharray="3 4" />
      <path d="M262 72h10v78h-10z" fill="#8c7a70" /><path d="M262 72h4v78h-4z" fill="#cdbdb2" />
      <path d="M232 40h72v36h-72z" fill="#efe6dd" /><path d="M280 40h24v36h-24z" fill="#b19d8f" />
      <circle cx="250" cy="58" r="11" fill="#2b1a14" /><circle cx="280" cy="58" r="11" fill="#2b1a14" /><circle cx="247" cy="55" r="3.5" fill="#fff" /><circle cx="277" cy="55" r="3.5" fill="#fff" />
      <path d="M90 190 44 160 26 208" stroke="#8c7a70" strokeWidth="9" fill="none" strokeLinejoin="round" strokeLinecap="round" /><path d="M26 206l-12 18M26 206l12 18" stroke="#2b1a14" strokeWidth="6" strokeLinecap="round" />
      <circle cx="44" cy="160" r="8" fill="#2b1a14" />
      <Wheel x={76} /><Wheel x={200} /><Wheel x={324} />
    </svg>
  );
}

export function LaunchTower() {
  const bays = Array.from({ length: 9 }, (_, i) => 28 + i * 30);
  return (
    <svg viewBox="0 0 400 340" role="img" aria-label="Drawing of a model rocket beside its launch tower">
      <ellipse cx="205" cy="318" rx="150" ry="10" fill="#7c2a10" opacity=".45" />
      <path d="M70 300h270v18H70z" fill="#54352a" /><path d="M70 300h270v5H70z" fill="#8c6a5a" />
      <g stroke="#2b1a14" fill="none">
        <path d="M252 28v272M306 28v272" strokeWidth="8" />
        <path strokeWidth="3.5" d={bays.map((y, i) => `M252 ${y}h54M${i % 2 ? 252 : 306} ${y}L${i % 2 ? 306 : 252} ${y + 30}`).join('')} />
      </g>
      <path d="M246 16h66v12h-66z" fill="#2b1a14" /><path d="M277 0h4v18h-4z" fill="#2b1a14" /><circle cx="279" cy="4" r="4" fill="#ffe08a" />
      <path d="M130 172V84c0-34 12-60 28-76 16 16 28 42 28 76v88z" fill="#d4d0cb" /><path d="M130 172V84c0-34 12-60 28-76-7 24-9 48-9 76v88z" fill="#fffaf3" /><path d="M172 172V34c9 14 14 31 14 50v88z" fill="#8f8780" />
      <path d="M130 50 112 74v18l18-8zM186 50l18 24v18l-18-8zM130 142l-22 20v10h22zM186 142l22 20v10h-22z" fill="#4a3a33" />
      <path d="M130 176h56v118h-56z" fill="#d4d0cb" /><path d="M130 176h19v118h-19z" fill="#fffaf3" /><path d="M172 176h14v118h-14z" fill="#8f8780" />
      <path d="M130 172h56v7h-56z" fill="#2b1a14" /><path d="M130 206h56M130 236h56M130 266h56" stroke="#8f8780" strokeWidth="1.5" />
      <path d="M134 294h48l4 8h-56z" fill="#2b1a14" />
      <path d="M252 178H122v10h130zM252 192H122v6h130z" fill="#d23a12" /><path d="M252 178H122v3h130z" fill="#ff8a5c" /><path d="M246 168h66v36h-66z" fill="#8f2509" />
    </svg>
  );
}

export function Dunes() {
  return (
    <svg className="dunes" viewBox="0 0 1440 300" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 90C160 30 300 60 430 84s240-60 390-50 260 70 380 44 180-30 240-22v244H0z" fill="#dd7f49" />
      <path d="M0 150c200-40 380 16 600 4s340-70 520-40 240 30 320 10v176H0z" fill="#c95f2f" />
      <path d="M0 214c240-30 420 20 700 6s460-40 740-10v90H0z" fill="#b34a20" />
    </svg>
  );
}

// How a move is chosen, on a 6x4 board whose loop is drawn by hand.
const LOOP = [[0,0],[1,0],[2,0],[3,0],[4,0],[5,0],[5,1],[4,1],[3,1],[2,1],[1,1],[1,2],[2,2],[3,2],[4,2],[5,2],[5,3],[4,3],[3,3],[2,3],[1,3],[0,3],[0,2],[0,1]];
const at = ([x, y]) => [x * 40 + 26, y * 40 + 26];
const path = (squares) => `M${squares.map((s) => at(s).join(' ')).join('L')}`;
const Food = ({ s }) => { const [x, y] = at(s); return <path d={`M${x - 4} ${y - 12}h8v8h8v8h-8v8h-8v-8h-8v-8h8z`} fill="#ff6a33" />; };

export function Step({ n }) {
  const body = LOOP.slice(0, 5);
  return (
    <svg viewBox="0 0 252 172" aria-hidden="true">
      {LOOP.map((s) => { const [x, y] = at(s); return <rect key={s} x={x - 17} y={y - 17} width="34" height="34" fill="#2b351a" />; })}
      <path d={`${path(LOOP)}Z`} fill="none" stroke="#c2d24b" strokeWidth="3" opacity={n === 1 ? 1 : 0.35} />
      {n === 2 && <><path d={path(body)} fill="none" stroke="#c2d24b" strokeWidth="24" strokeLinecap="square" /><Food s={[4, 2]} /></>}
      {n === 3 && <>
        <path d={path(body)} fill="none" stroke="#c2d24b" strokeWidth="24" strokeLinecap="square" />
        <path d={path([[4, 0], [4, 1], [4, 2]])} fill="none" stroke="#ff6a33" strokeWidth="7" strokeDasharray="9 7" />
        <Food s={[4, 2]} />
      </>}
    </svg>
  );
}

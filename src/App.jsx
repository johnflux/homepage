import { useState } from 'react';
import PulsedLaser from './PulsedLaser.jsx';
import HologramPrinter from './HologramPrinter.jsx';
import LaplacePlot from './LaplacePlot.jsx';
import { Camera360, Handwriting, TaskManager, ThaiText } from './Shipped.jsx';
import SnakeField from './SnakeField.jsx';
import VtolGame from './VtolGame.jsx';
import Emuera from './Emuera.jsx';
import LeanCards from './LeanCards.jsx';
import { Dunes, Helicopter, LaunchTower, Rover, Step } from './art.jsx';
import { links, posts } from './content.js';

const Links = ({ items }) => (
  <p className="links">{items.map(([label, href]) => <a key={label} href={href}>{label}</a>)}</p>
);

const steps = [
  ['Draw one loop through every square', 'A random maze becomes a closed route that visits the whole board once. A snake that stays on it can never hit itself.'],
  ['Treat the board as a line', 'Along the loop there is only an order: tail, body, head. Keep that order and the snake is safe.'],
  ['Cut corners when there is room', 'If a jump lands closer to the food without passing the tail, take it. That is what makes it fast.'],
];

export default function App() {
  const [playing, setPlaying] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  return (
    <>
      <header className="hero">
        <SnakeField />
        <div className="intro" data-clear>
          <h1>John Tapsell<small>, PhD</small></h1>
          <p>I’m a programmer who loves maths and physics. My code is in the Linux kernel, graphics drivers and KDE, and my work has reached Mars, MoMA and the Steam Deck. If your computer doesn’t run Windows, there’s a fair chance it has run something I wrote.</p>
        </div>
        <nav data-clear aria-label="Main">
          <a href="#work">Work</a>
          <a href={links.blog}>Blog</a>
          <a href={links.about}>Hire me</a>
        </nav>
      </header>

      <main id="work">
        <section className="snake">
          <div className="lead">
            <h2>A phone that wins at Snake by itself</h2>
            <div>
              <p>Nokia hired me on an open-ended six-month contract, with complete freedom over what to make. I bought an original Nokia 6110 on eBay, tore it down and wired its display to an Arduino Mini. That leaves about 1 KB of memory to work with, too little for ordinary pathfinding, so I invented an algorithm that needs almost none.</p>
              <Links items={[['How it works', links.snakeAlgorithm], ['Building the phone', links.snakePost], ['Source code', links.snakeCode]]} />
            </div>
          </div>
          <ol className="steps">
            {steps.map(([title, text], i) => (
              <li key={title}><Step n={i + 1} /><h3>{title}</h3><p>{text}</p></li>
            ))}
          </ol>
          <div className="facts">
            <p><strong>MoMA</strong>Shown at the Museum of Modern Art in New York. <a href={links.moma}>Snake at MoMA</a></p>
            <p><strong>12 million views</strong>On YouTube, in a video by Code Bullet. <a href={links.snakeVideo}>Watch from 15:28</a></p>
          </div>
        </section>

        <section className="mars">
          <h2>One helicopter on Mars, and a few machines still on Earth</h2>
          <Dunes />
          <div className="figures">
            <article>
              <Helicopter />
              <div><h3>Mars Helicopter</h3><p>I am an official contributor to Ingenuity, the first aircraft to fly on another planet. It is still there.</p><Links items={[['The open source behind it', links.helicopter]]} /></div>
            </article>
            <article>
              <Rover />
              <div><h3>Working Mars rover</h3><p>I built a drivable model with 14 motors, sensors and a camera. A Raspberry Pi and an Arduino run it, and I wrote its control panel in React.</p><Links items={[['See the rover', links.rover]]} /></div>
            </article>
            <article>
              <LaunchTower />
              <div><h3>SpaceX rocket and launch tower</h3><p>I built a scale model of the rocket, and of the tower it launches from.</p></div>
            </article>
          </div>
        </section>

        <section className="flight">
          <div className="lead">
            <h2>An aircraft that takes off straight up, then flies on its wings</h2>
            <div>
              <p>As co-founder of NEVA Aerospace, I built a model of a fixed-wing VTOL aircraft that weighs about 45 kg (100 lb) at full size, and the simulator to test it with. The simulator has the real hardware in the loop: the flight controller believes it is flying, so mistakes happen on a screen and not in a field.</p>
              <ol className="loop" aria-label="Hardware in the loop">
                <li><b>Real radio</b>Pilot moves the sticks</li>
                <li><b>Real flight controller</b>Sets thrust for each motor</li>
                <li><b>Simulated aircraft</b>Sends back position and speed</li>
              </ol>
              <Links items={[['Inside the simulator', links.simulator]]} />
            </div>
          </div>
          <VtolGame />
        </section>

        <section className="light">
          <h2>Building lasers, printing holograms and making maths move</h2>
          <article className="side">
            <HologramPrinter />
            <div>
              <h3>A hologram printer, lasers included</h3>
              <p>For my PhD in engineering I built a printer that makes holograms, and I built the lasers for it too. It prints one 3D pixel at a time, much as an inkjet prints a photo dot by dot.</p>
              <p>Every dot looks different from every direction, and together they make a picture with real depth. <span className="mouse">Move your mouse</span><span className="touch">Drag across it</span> to see around the planet.</p>
              <Links items={[['Read the thesis', links.thesis]]} />
            </div>
          </article>
          <article className="side flip">
            <div>
              <h3>A shorter, steadier laser</h3>
              <p>Each dot of a hologram takes one pulse of green light, about 50 billionths of a second long. The printer’s laser had a long cavity, which is the space between its two mirrors. Small changes in that length made some pulses weak, and weak pulses leave dim dots.</p>
              <p>For that laser I built a feedback system. It measured the pulses and nudged the rear mirror by warming the metal block that held it. The variation between pulses fell from over 10% to under 3%.</p>
              <p>I also built the short-cavity laser shown here, slowed down enormously. It gives up some power for steadier pulses, and needs fewer parts.</p>
            </div>
            <PulsedLaser />
          </article>
          <article className="laplace">
            <div>
              <h3>The Laplace transform, animated</h3>
              <p>The transform breaks a curve into frequencies. Add them back up and the curve returns. My animations of it were the first I could find anywhere, and Wikipedia now uses them.</p>
              <Links items={[['See all the animations', links.laplace]]} />
            </div>
            <LaplacePlot />
          </article>
        </section>

        <section className="shipped">
          <div className="heading">
            <h2>Software other people rely on</h2>
            <button type="button" onClick={() => setPlaying((p) => !p)}>{playing ? 'Pause animations' : 'Play animations'}</button>
          </div>
          <p className="also">Besides the projects below, I have contributed code to the Linux kernel, the PowerVR SGX graphics drivers, the X.Org display server that draws the screen on many Linux machines, and Qt, the toolkit KDE is built with.</p>
          <div className="rows">
            <article>
              <TaskManager playing={playing} />
              <div><h3>The task manager in Linux and on the Steam Deck</h3><p>I wrote the task manager used in KDE, the desktop that also ships on Valve’s Steam Deck.</p><Links items={[['Read the code', links.kde]]} /></div>
            </article>
            <article>
              <ThaiText playing={playing} />
              <div><h3>Thai and other scripts on Android</h3><p>I wrote the support for rendering modern Thai and similar languages on Android phones, using HarfBuzz. Each new letter can move or reshape the ones before it. Here, orange shows what changed.</p></div>
            </article>
            <article>
              <Handwriting playing={playing} />
              <div><h3>Handwriting in Z Launcher</h3><p>Scribble a letter on your home screen and the right app appears. I wrote the handwriting recognition for Nokia’s Z Launcher, before AI made it easy. It was one of the top Android apps of its time, with over 3 million downloads.</p></div>
            </article>
            <article>
              <Camera360 playing={playing} />
              <div><h3>3D video at the Super Bowl</h3><p>My 3D software and hardware was featured in “A Better Super Bowl”, Hyundai’s 90-second ad from 2017 and one of the best received that year. It was filmed during the game and aired right after it. The Dallas Cowboys have used my 3D software too.</p><Links items={[['Watch the ad', links.superBowl]]} /></div>
            </article>
          </div>
        </section>

        <section className="languages">
          <div className="heading">
            <h2>Games in unusual languages</h2>
            <button type="button" onClick={() => setPlaying((p) => !p)}>{playing ? 'Pause animation' : 'Play animation'}</button>
          </div>
          <article className="side">
            <Emuera playing={playing} />
            <div>
              <h3>Emuera.ts, a Japanese game engine in the browser</h3>
              <p>Emuera is a Japanese engine for text games, with a scripting language of its own. I wrote a complete interpreter for it in TypeScript, so the original scripts run as they are.</p>
              <p>The language grew up around Japanese text. Most Japanese characters count as two columns, and a wide space can hold a menu together. One of the games it runs has about 2 million lines of script. Patches can replace parts of a game while it’s running, which is how plain text menus turn into a graphical interface.</p>
              <Links items={[['Read the code', links.emuera]]} />
            </div>
          </article>
          <article className="side cards">
            <div>
              <h3>Lean Cards, a game about proving things</h3>
              <p>Lean is a language for writing proofs that a computer can check. I made a card game to learn it. Each card you play is a step in a proof, and the real Lean compiler checks it.</p>
              <p>It goes from the rules of arithmetic to limits, and what you prove becomes a card for later levels. Here’s one level to try. You know that a + b = b + a, but can you prove it?</p>
              <Links items={[['Get the full game', links.lean]]} />
            </div>
            <LeanCards />
          </article>
        </section>

        <section className="writing">
          <div>
            <h2>I write about it, too</h2>
            <p>Physics, maths, machine learning and whatever is on the workbench.</p>
            <a className="button" href={links.blog}>Read the blog</a>
          </div>
          <ul>{posts.map((p) => <li key={p.url}><a href={p.url}>{p.title}</a><span>{p.date}</span></li>)}</ul>
        </section>
      </main>

      <footer>
        <h2>Available for hire</h2>
        <p>I run Flux Programming Ltd. I have a PhD in engineering, a first-class degree in computer science, a degree in physics and a diploma in maths. I also studied theoretical particle physics at master’s level.</p>
        <p className="links"><a className="button" href={links.about}>About and contact</a><a href={links.github}>GitHub</a><a href={links.blog}>Blog</a></p>
      </footer>
    </>
  );
}

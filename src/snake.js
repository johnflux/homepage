// The perturbed Hamiltonian cycle Snake player, based on
// https://github.com/johnflux/snake_game (snake.cpp).
//
// There is a loop, the tour, that visits every square. Following it always wins, slowly.
// So the snake takes shortcuts, under one rule: it only ever jumps forwards along the tour,
// and never past its own tail. That keeps its body in tour order, so every square between
// its head and its tail is empty and nothing can ever block its way.
//
// Changes from the original:
// - The board can have holes in it. A maze is grown over whichever 2x2 blocks are
//   open, so the snake can route around the page's headline.
//
// Its tail stands still while it grows. So the one way it can crash is to eat so much, with
// its tail close ahead, that it catches its tail up.

const MAX_GROWTH = 0.01; // Most one piece of food can add, as a share of the board.
export const DEFAULT_AGGRESSION = 0.9;

// How many more pieces of food a shortcut leaves the snake room to grow for, before it would
// catch up with its tail. At aggression 1 it leaves none, and may trap itself.
export const spareMeals = (aggression) => 30 * (1 - aggression);

const RIGHT = 0, DOWN = 1, LEFT = 2, UP = 3;
const DX = [1, 0, -1, 0];
const DY = [0, 1, 0, -1];

// The corner squares of a 2x2 block, in the order you pass them when you walk
// round it keeping the wall on your left. Entering while heading in direction d
// starts at corner d.
const CORNERS = [[0, 0], [1, 0], [1, 1], [0, 1]];

export class SnakeGame {
  /**
   * @param cols   blocks across (the board is twice as many squares wide)
   * @param rows   blocks down
   * @param isOpen (blockX, blockY) => boolean, false for a hole
   */
  constructor(cols, rows, isOpen = () => true, random = Math.random) {
    Object.assign(this, { cols, rows, random, width: cols * 2, height: rows * 2 });
    this.aggression = DEFAULT_AGGRESSION;
    this.open = this.largestOpenArea(isOpen);
    this.growMaze();
    this.numberTour();
    this.reset();
  }

  largestOpenArea(isOpen) {
    const { cols, rows } = this;
    const area = new Int32Array(cols * rows);
    let best = 0, bestSize = 0, id = 0;
    for (let start = 0; start < area.length; start++) {
      if (area[start] || !isOpen(start % cols, Math.floor(start / cols))) continue;
      id++;
      area[start] = id;
      const queue = [start];
      for (const at of queue) {
        const x = at % cols, y = Math.floor(at / cols);
        for (let d = 0; d < 4; d++) {
          const nx = x + DX[d], ny = y + DY[d], n = nx + ny * cols;
          if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || area[n] || !isOpen(nx, ny)) continue;
          area[n] = id;
          queue.push(n);
        }
      }
      if (queue.length > bestSize) [best, bestSize] = [id, queue.length];
    }
    this.size = bestSize * 4;
    return Array.from(area, (a) => a === best && best > 0);
  }

  // Grows from a random block each time, not only the newest. That makes many short
  // branches rather than a few long corridors, so more useful shortcuts are within reach.
  growMaze() {
    const { cols, rows, open } = this;
    this.links = new Uint8Array(cols * rows);
    const seen = new Uint8Array(cols * rows);
    const growing = [open.indexOf(true)];
    if (growing[0] < 0) return;
    seen[growing[0]] = 1;
    while (growing.length) {
      const pick = Math.floor(this.random() * growing.length);
      const at = growing[pick];
      const x = at % cols, y = Math.floor(at / cols);
      const ways = [0, 1, 2, 3].filter((d) => {
        const nx = x + DX[d], ny = y + DY[d], n = nx + ny * cols;
        return nx >= 0 && ny >= 0 && nx < cols && ny < rows && open[n] && !seen[n];
      });
      if (!ways.length) { growing.splice(pick, 1); continue; }
      const d = ways[Math.floor(this.random() * ways.length)];
      const next = at + DX[d] + DY[d] * cols;
      this.links[at] |= 1 << d;
      this.links[next] |= 1 << ((d + 2) % 4);
      seen[next] = 1;
      growing.push(next);
    }
  }

  // Walk the maze always turning left. The walk passes every square exactly once
  // and ends where it began, which makes it a Hamiltonian cycle.
  numberTour() {
    const { cols, links, width } = this;
    this.tour = [];
    this.tourNumber = new Int32Array(width * this.height).fill(-1);
    let block = this.open.indexOf(true);
    if (block < 0) return;
    let dir = links[block] & (1 << DOWN) ? UP : LEFT;
    while (this.tour.length < this.size) {
      let corner = dir;
      let next = (dir + 3) % 4;
      for (;;) {
        const x = (block % cols) * 2 + CORNERS[corner][0];
        const y = Math.floor(block / cols) * 2 + CORNERS[corner][1];
        this.tourNumber[x + y * width] = this.tour.length;
        this.tour.push(x + y * width);
        if (links[block] & (1 << next) || this.tour.length >= this.size) break;
        next = (next + 1) % 4;
        corner = (corner + 1) % 4;
      }
      dir = next;
      block += DX[dir] + DY[dir] * cols;
    }
  }

  reset() {
    this.occupied = new Uint8Array(this.width * this.height);
    this.shortcut = new Uint8Array(this.width * this.height); // 1 where a jump landed
    this.body = []; // tail first
    this.growth = 1; // squares it has still to grow
    this.foodValue = 1;
    this.eaten = 0;
    this.crashed = false;
    this.dared = false; // true once a visitor has placed food
    this.finished = this.size === 0;
    if (this.finished) return;
    const start = this.tour[Math.floor(this.size / 3)];
    this.body.push(start);
    this.occupied[start] = 1;
    this.placeFood();
  }

  get head() { return this.body[this.body.length - 1]; }
  get tail() { return this.body[0]; }

  placeFood(at) {
    if (at !== undefined) {
      if (this.tourNumber[at] < 0 || this.occupied[at]) return false;
      this.food = at;
      this.dared = true;
      return true;
    }
    const free = this.tour.filter((s) => !this.occupied[s]);
    if (!free.length) return false;
    this.food = free[Math.floor(this.random() * free.length)];
    return true;
  }

  around(square) {
    const x = square % this.width, y = Math.floor(square / this.width), found = [];
    for (let d = 0; d < 4; d++) {
      const nx = x + DX[d], ny = y + DY[d];
      if (nx < 0 || ny < 0 || nx >= this.width || ny >= this.height) continue;
      if (this.tourNumber[nx + ny * this.width] >= 0) found.push(nx + ny * this.width);
    }
    return found;
  }

  // Steps from a forwards to b along the tour. A whole lap if a is b.
  distance(a, b) {
    const d = this.tourNumber[b] - this.tourNumber[a];
    return d <= 0 ? d + this.size : d;
  }

  // Where to go next: the furthest shortcut the rule allows, or else the next square on the tour.
  think() {
    const { body, head, food, size, tour, tourNumber, growth, tail } = this;
    const toFood = this.distance(head, food), toTail = this.distance(head, tail);
    const nextTail = growth > 0 ? tail : body[1] ?? head; // where the tail will be after this move
    const room = Math.max(0, growth - 1) + spareMeals(this.aggression) * this.foodValue;
    let best = tour[(tourNumber[head] + 1) % size], furthest = 1;
    for (const square of this.around(head)) {
      const jump = this.distance(head, square);
      if (jump <= furthest || jump > toFood || jump >= toTail) continue; // never past the food or the tail
      if (this.distance(square, nextTail) - 1 < room) continue; // it might grow into its tail
      [best, furthest] = [square, jump];
    }
    return best;
  }

  eat() {
    this.growth += this.foodValue;
    this.foodValue = Math.min(this.foodValue + 1, Math.max(3, Math.round(this.size * MAX_GROWTH)));
    this.eaten++;
    this.placeFood();
  }

  step() {
    if (this.finished) return false;
    if (this.body.length >= this.size) { this.finished = true; return false; }
    const { head, tail, body } = this;
    const square = this.think();
    const grows = this.growth > 0;
    if (this.occupied[square] && (grows || square !== tail)) { this.finished = this.crashed = true; return false; }
    if (grows) this.growth--;
    else this.occupied[body.shift()] = 0;
    body.push(square);
    this.occupied[square] = 1;
    this.shortcut[square] = this.distance(head, square) > 1 ? 1 : 0;
    if (square === this.food) this.eat();
    return true;
  }
}

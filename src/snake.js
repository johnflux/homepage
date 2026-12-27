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
// - It works out the quickest way to the food that the rule allows, rather than always
//   jumping as far ahead as it can.
// - It grows only when there is room to. Otherwise it waits. The exception is food a visitor
//   places when aggression is at 1: that makes it grow at once, so they can trap it.

const MAX_GROWTH = 0.01; // Most one piece of food can add, as a share of the board.
export const TAIL_GAP = 10; // Empty squares it keeps between its head and its tail, along the tour.

export const DEFAULT_AGGRESSION = 0.9;

/**
 * What aggression, from 0 to 1, means: how full the board gets before the snake stops
 * taking shortcuts, and how many squares one must skip to be worth taking. At 1 it takes
 * the quickest way the rule allows. On a fuller board shortcuts only slow it down.
 */
export const temper = (aggression) => ({
  until: 0.65 * aggression,
  worthwhile: 250 * (1 - aggression) ** 2,
});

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

  growMaze() {
    const { cols, rows, open } = this;
    this.links = new Uint8Array(cols * rows);
    const seen = new Uint8Array(cols * rows);
    const stack = [open.indexOf(true)];
    if (stack[0] < 0) return;
    seen[stack[0]] = 1;
    while (stack.length) {
      const at = stack[stack.length - 1];
      const x = at % cols, y = Math.floor(at / cols);
      const ways = [0, 1, 2, 3].filter((d) => {
        const nx = x + DX[d], ny = y + DY[d], n = nx + ny * cols;
        return nx >= 0 && ny >= 0 && nx < cols && ny < rows && open[n] && !seen[n];
      });
      if (!ways.length) { stack.pop(); continue; }
      const d = ways[Math.floor(this.random() * ways.length)];
      const next = at + DX[d] + DY[d] * cols;
      this.links[at] |= 1 << d;
      this.links[next] |= 1 << ((d + 2) % 4);
      seen[next] = 1;
      stack.push(next);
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
    this.rush = 0; // how many of those a visitor's food makes it grow at once
    this.foodValue = 1;
    this.eaten = 0;
    this.crashed = false; // only a visitor can make this happen
    this.dared = false; // true once a visitor has placed food
    this.bait = false; // true while the food is the visitor's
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
      this.dared = this.bait = true;
      this.measure();
      return true;
    }
    const free = this.tour.filter((s) => !this.occupied[s]);
    if (!free.length) return false;
    this.bait = false;
    this.food = free[Math.floor(this.random() * free.length)];
    this.measure();
    return true;
  }

  // Fewest steps to the food from every square, only ever moving forwards along the tour.
  // Going back from the food, every square ahead has been worked out already.
  measure() {
    const { tour, tourNumber, food, size } = this;
    this.steps = new Int32Array(this.width * this.height);
    for (let away = 1; away < size; away++) {
      const square = tour[(tourNumber[food] - away + size) % size];
      let least = Infinity;
      for (const next of this.around(square)) {
        if (this.toFood(next) < away) least = Math.min(least, this.steps[next]);
      }
      this.steps[square] = least + 1;
    }
  }

  // How far ahead the food is on the tour. 0 at the food itself.
  toFood(square) { return this.distance(square, this.food) % this.size; }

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

  // Empty squares between the head and the tail, if they were here.
  gap(head, tail) { return this.distance(head, tail) - 1; }

  // Where to go next: the next square on the tour, or a shortcut that gets to the food sooner.
  think() {
    const { body, head, size, tour, tourNumber } = this;
    let best = tour[(tourNumber[head] + 1) % size];
    const { until, worthwhile } = temper(this.aggression);
    if (body.length >= size * until) return best;
    const tail = body[1] ?? head; // where the tail will be after this move
    const room = this.gap(head, this.tail);
    for (const square of this.around(head)) {
      const jump = this.distance(head, square);
      if (jump - 1 < worthwhile || jump > room || jump > this.toFood(head)) continue; // past the tail, or past the food
      // Leave room for the growth still to come too.
      if (this.gap(square, tail) < TAIL_GAP + this.growth) continue;
      if (this.steps[square] < this.steps[best]) best = square;
    }
    return best;
  }

  eat() {
    this.growth += this.foodValue;
    if (this.bait && this.aggression === 1) this.rush += this.foodValue;
    this.foodValue = Math.min(this.foodValue + 1, Math.max(3, Math.round(this.size * MAX_GROWTH)));
    this.eaten++;
    this.placeFood();
  }

  step() {
    if (this.finished) return false;
    if (this.body.length >= this.size) { this.finished = true; return false; }
    const { head, tail, body } = this;
    const square = this.think();
    // It grows if that leaves room ahead. On a nearly full board there's less room to be had.
    const rushed = this.rush > 0 && this.aggression === 1;
    const grows = rushed || (this.growth > 0 && square !== tail
      && this.gap(square, tail) >= Math.min(TAIL_GAP, this.size - body.length - 1));
    if (this.occupied[square] && (grows || square !== tail)) { this.finished = this.crashed = true; return false; }
    if (grows) {
      this.growth--;
      this.rush = Math.max(0, this.rush - 1);
    } else this.occupied[body.shift()] = 0;
    body.push(square);
    this.occupied[square] = 1;
    this.shortcut[square] = this.distance(head, square) > 1 ? 1 : 0;
    if (square === this.food) this.eat();
    return true;
  }
}

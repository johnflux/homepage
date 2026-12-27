// The perturbed Hamiltonian cycle Snake player, ported from
// https://github.com/johnflux/snake_game (snake.cpp).
//
// The main change from the original: the board can have holes in it. A maze is grown
// over whichever 2x2 blocks are open, so the snake can route around the page's
// headline and still visit every open square.
//
// And one small addition: if a run of lucky food makes the snake grow faster than
// its tail can get out of the way, it waits a move before growing. That closes the
// one way the original could get stuck.

// Two dials the original fixes in its code. Neither can make the snake crash: a jump
// is never allowed to pass the tail, however full the board is.
const SHORTCUTS_UNTIL = 0.9; // Take shortcuts until the board is this full. Original: 0.5.
const MAX_GROWTH = 0.01; // Most one piece of food can add, as a share of the board. Original: no limit.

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
    this.growth = 1;
    this.foodValue = 1;
    this.eaten = 0;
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
      return true;
    }
    const free = this.tour.filter((s) => !this.occupied[s]);
    if (!free.length) return false;
    this.food = free[Math.floor(this.random() * free.length)];
    return true;
  }

  // Squares between a and b when following the tour.
  distance(a, b) {
    const d = this.tourNumber[b] - this.tourNumber[a] - 1;
    return d < 0 ? d + this.size : d;
  }

  chooseMove() {
    const { head, size, foodValue, growth } = this;
    const toFood = this.distance(head, this.food);
    const toTail = this.body.length > 1 ? this.distance(head, this.tail) : size;
    const empty = size - this.body.length - growth - foodValue;

    // How far ahead on the tour may we jump without overtaking our own tail?
    let cut = toTail - growth - 3;
    if (empty < size * (1 - SHORTCUTS_UNTIL)) {
      cut = 0; // Too crowded for shortcuts: just follow the tour.
    } else if (toFood < toTail) {
      cut -= foodValue;
      if ((toTail - toFood) * 4 > empty) cut -= 10;
    }
    cut = Math.max(0, Math.min(cut, toFood));

    const x = head % this.width, y = Math.floor(head / this.width);
    let best = -1, bestDistance = -1;
    for (let d = 0; d < 4; d++) {
      const nx = x + DX[d], ny = y + DY[d];
      if (nx < 0 || ny < 0 || nx >= this.width || ny >= this.height) continue;
      const square = nx + ny * this.width;
      if (this.tourNumber[square] < 0 || this.occupied[square]) continue;
      const jump = this.distance(head, square);
      if (jump <= cut && jump > bestDistance) [best, bestDistance] = [square, jump];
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
    const next = this.chooseMove();
    if (next < 0) {
      if (this.body.length >= this.size) { this.finished = true; return false; }
      // Only the tail is in the way, so follow it round and grow later.
      this.occupied[this.body.shift()] = 0;
      const ahead = this.tour[(this.tourNumber[this.head] + 1) % this.size];
      this.body.push(ahead);
      this.occupied[ahead] = 1;
      this.shortcut[ahead] = 0;
      if (ahead === this.food) this.eat();
      return true;
    }
    this.shortcut[next] = this.distance(this.head, next) > 0 ? 1 : 0;
    this.body.push(next);
    this.occupied[next] = 1;
    if (next === this.food) this.eat();
    if (this.growth > 0) this.growth--;
    else this.occupied[this.body.shift()] = 0;
    return true;
  }
}

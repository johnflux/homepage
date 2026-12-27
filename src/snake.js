// The perturbed Hamiltonian cycle Snake player, based on
// https://github.com/johnflux/snake_game (snake.cpp).
//
// There is a loop, the tour, that visits every square. Following it always wins,
// slowly. So the snake leaves it whenever it can get back on safely: that is, when
// it could follow the tour from its new square without ever meeting its own body.
//
// Changes from the original:
// - The board can have holes in it. A maze is grown over whichever 2x2 blocks are
//   open, so the snake can route around the page's headline.
// - It may leave the tour in any direction, not only forwards, and may rejoin it
//   either way round. While it's short it can go almost straight for its food.
// - It grows only when there is room to. Otherwise it waits a move.

const MAX_GROWTH = 0.01; // Most one piece of food can add, as a share of the board.
export const TAIL_GAP = 10; // No shortcuts that end within this many squares of the tail, along the tour.
const LOOK = 150; // How many squares to try when looking for a way back to the tour.

export const DEFAULT_AGGRESSION = 0.75;
const RECKLESS = 0.95; // From here up it never checks for a way out, and can trap itself.

/**
 * What aggression, from 0 to 1, means: how full the board gets before the snake stops
 * going straight for the food, and then before it stops jumping ahead on the tour.
 */
export const temper = (aggression) => ({
  boldUntil: 0.55 * Math.max(0, Math.min(1, (aggression - 0.4) / 0.4)),
  jumpUntil: Math.min(0.65, aggression * 1.3),
  reckless: aggression >= RECKLESS,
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
    this.growth = 1;
    this.foodValue = 1;
    this.eaten = 0;
    this.plan = []; // squares it has already decided to visit next
    this.back = null; // the way back to the tour once the plan is done
    this.crashed = false;
    this.dared = false; // true once a visitor has placed food
    this.bait = false; // true while the food is the visitor's
    this.way = 1; // which way round the tour is safe: 1 forwards, -1 backwards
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
      this.plan = [];
      this.back = null;
      this.dared = this.bait = true;
      this.measure();
      return true;
    }
    const free = this.tour.filter((s) => !this.occupied[s]);
    if (!free.length) return false;
    this.food = free[Math.floor(this.random() * free.length)];
    this.bait = false;
    this.measure();
    return true;
  }

  // Steps to the food from every square, going round the holes but not the snake.
  measure() {
    this.steps = new Int32Array(this.width * this.height).fill(-1);
    this.steps[this.food] = 0;
    const queue = [this.food];
    for (const at of queue) {
      for (const next of this.around(at)) {
        if (this.steps[next] >= 0) continue;
        this.steps[next] = this.steps[at] + 1;
        queue.push(next);
      }
    }
    this.bold = 2 * (this.width + this.height); // bold moves left before it must follow the tour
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

  // Steps from a to b when following the tour that way round. A whole lap if a is b.
  distance(a, b, way = 1) {
    const d = (this.tourNumber[b] - this.tourNumber[a]) * way;
    return d <= 0 ? d + this.size : d;
  }

  // Suppose the snake lies like this and follows the tour from here on. The tail
  // leaves one square every step, so each part of the body has a time by which it's
  // gone. Returns how many steps there are to spare at the tightest point. Below 0,
  // it would run into itself.
  spare(body, way) {
    const last = body.length - 1, head = body[last];
    let least = this.size;
    for (let k = 0; k < last; k++) {
      const left = this.distance(head, body[k], way) - k - 1;
      if (left < 0) return left;
      if (left < least) least = left;
    }
    return least;
  }

  // Which way round the tour is safe: 1, -1, or 0 for neither. It keeps going the same
  // way if it can. Changing its mind at every step could take it in circles for ever.
  safeWay(body) {
    if (this.spare(body, this.way) >= 0) return this.way;
    return this.spare(body, -this.way) >= 0 ? -this.way : 0;
  }

  // The snake's body after it moves to this square. It grows if it has eaten enough and
  // the tour is still safe with the tail staying where it is.
  moved(body, square, growing = this.growth > 0) {
    if (growing && square !== body[0] && this.safeWay([...body, square])) return [...body, square];
    return [...body.slice(1), square];
  }

  // Would this move be a shortcut that leaves the head just behind the tail? Then it
  // isn't allowed, however aggressive the snake is.
  tooClose(body, square, growing) {
    const next = this.moved(body, square, growing);
    const way = this.safeWay(next) || this.way;
    if (this.distance(body[body.length - 1], square, way) === 1) return false; // following the tour
    return this.distance(square, next[0], way) <= TAIL_GAP;
  }

  // Would any move along this path be?
  risky(body, path) {
    let now = body;
    return path.some((square, i) => {
      // It may grow on the first move. After that it would think again.
      if (this.tooClose(now, square, i === 0 && this.growth > 0)) return true;
      now = this.moved(now, square, false);
      return false;
    });
  }

  // The shortest path the snake can take to a square that passes the test, given that
  // its body moves out of the way as it goes. It doesn't grow on the way.
  path(body, test, limit = Infinity, turn = 0) {
    const gone = new Int32Array(this.width * this.height);
    body.forEach((s, k) => { gone[s] = k + 1; });
    const from = new Map([[body[body.length - 1], -1]]);
    let edge = [body[body.length - 1]], tried = 0;
    for (let time = 1; edge.length; time++) {
      const further = [];
      for (const at of edge) {
        const ways = this.around(at);
        for (let i = 0; i < ways.length; i++) {
          const next = ways[(i + turn) % ways.length];
          if (from.has(next) || gone[next] > time) continue;
          from.set(next, at);
          const found = () => { const p = []; for (let s = next; from.get(s) >= 0; s = from.get(s)) p.unshift(s); return p; };
          if (test(next, found)) return found();
          if (++tried >= limit) return null;
          further.push(next);
        }
      }
      edge = further;
    }
    return null;
  }

  after(body, path) { return body.concat(path).slice(-body.length); }

  // A way back to somewhere the tour is safe. Empty if it's safe already.
  wayBack(body, limit = LOOK) {
    if (this.safeWay(body)) return [];
    const safe = (path) => this.safeWay(this.after(body, path)) !== 0;
    return this.path(body, (_, found) => { const p = found(); return safe(p) && !this.risky(body, p); }, limit)
      ?? (limit === Infinity ? this.path(body, (_, found) => safe(found())) : null);
  }

  // Decide what to do next. Unless it's reckless or a visitor's food tempts it, the snake
  // is always either safe on the tour or following a plan that ends somewhere safe.
  think() {
    const { body, food, size } = this;
    const full = body.length / size;
    const { boldUntil, jumpUntil, reckless } = temper(this.aggression);
    const isFood = (s) => s === food;
    if (reckless || (this.bait && boldUntil > 0)) {
      // It can't resist food from a visitor, and doesn't check how it will get out.
      const dash = this.path(body, isFood);
      if (dash && !this.risky(body, dash)) { this.plan = dash; this.back = null; return; }
    } else if (full < boldUntil && this.bold > 0) {
      for (let turn = 0; turn < 4; turn++) {
        const straight = this.path(body, isFood, Infinity, turn);
        if (!straight) break;
        if (this.risky(body, straight)) continue;
        const back = this.wayBack(this.after(body, straight));
        if (back) { this.plan = straight; this.back = back; return; }
      }
    }
    const safe = this.safeWay(body);
    if (!safe) {
      const back = this.back?.length ? this.back : this.wayBack(body, Infinity);
      this.back = null;
      if (back) { this.plan = back; return; }
      // Trapped. Make for the most open side and hope.
      const room = (s) => { let n = 0; this.path([...body.slice(1), s], () => { n++; return false; }); return n; };
      const [best] = this.exits().map((s) => [room(s), s]).sort((p, q) => q[0] - p[0]);
      this.plan = best ? [best[1]] : [];
      return;
    }
    this.back = null;
    this.plan = [this.along(full < boldUntil, full < jumpUntil)];
  }

  exits() { return this.around(this.head).filter((s) => !this.occupied[s] || (s === this.tail && this.body.length > 2)); }

  // One step by the tour's rules, from somewhere safe.
  along(bold, jumps) {
    const { body, head, size, food } = this;
    if (bold && this.bold > 0) {
      // Nearer to the food, if that's still safe.
      this.bold--;
      let best = -1, most = -1;
      for (const square of this.exits()) {
        if (this.steps[square] >= this.steps[head] || this.tooClose(body, square)) continue;
        const moved = this.after(body, [square]);
        const room = Math.max(this.spare(moved, 1), this.spare(moved, -1));
        if (room > most) [best, most] = [square, room];
      }
      if (best >= 0) return best;
    }
    // Otherwise as far ahead on the tour as is safe, but never past the food.
    const { way } = this;
    let best = this.tour[(this.tourNumber[head] + way + size) % size], furthest = 1;
    if (jumps) {
      const toFood = this.distance(head, food, way);
      for (const square of this.exits()) {
        const jump = this.distance(head, square, way);
        if (jump <= toFood && jump > furthest && !this.tooClose(body, square) && this.spare(this.after(body, [square]), way) >= 0) [best, furthest] = [square, jump];
      }
    }
    return best;
  }

  eat() {
    this.growth += this.foodValue;
    this.foodValue = Math.min(this.foodValue + 1, Math.max(3, Math.round(this.size * MAX_GROWTH)));
    this.eaten++;
    if (!this.placeFood()) return;
    // New food is the moment to turn round, if that's shorter.
    const { head, food, way } = this;
    const shorter = this.distance(head, food, -way) < this.distance(head, food, way);
    if (shorter && this.distance(head, this.tail, -way) > TAIL_GAP && this.spare(this.body, -way) >= 0) this.way = -way;
  }

  step() {
    if (this.finished) return false;
    if (this.body.length >= this.size) { this.finished = true; return false; }
    // Growing on the way can bring the head closer to the tail than was planned.
    if (this.plan.length && this.tooClose(this.body, this.plan[0]) && this.safeWay(this.body)) [this.plan, this.back] = [[], null];
    if (!this.plan.length) this.think();
    if (!this.plan.length) { this.finished = this.crashed = true; return false; }
    const square = this.plan.shift();
    this.shortcut[square] = this.distance(this.head, square, this.way) > 1 ? 1 : 0;

    const next = this.moved(this.body, square);
    if (next.length > this.body.length) {
      this.growth--;
      this.plan = [];
      this.back = null;
    } else this.occupied[this.tail] = 0;
    this.body = next;
    this.occupied[square] = 1;
    this.way = this.safeWay(this.body) || this.way;
    if (square === this.food) { this.plan = []; this.eat(); }
    return true;
  }
}

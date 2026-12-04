type Waiter = { remaining: number; resolve: () => void };
type Listener = (payload?: unknown) => void;

export const PACE = 0.7;

export class Timeline {
  speed = 1;
  boost = 1;
  held = false;

  get rate() {
    return this.speed * this.boost * (this.held ? 4 : 1);
  }

  private skipping = false;
  private generation = 0;
  private frozenFor = 0;
  private slowFor = 0;
  private slowScale = 1;
  private waiters = new Set<Waiter>();
  private listeners = new Map<string, Set<Listener>>();
  private elapsed = 0;
  private onSkip = new Set<() => void>();

  get time() {
    return this.elapsed;
  }

  get isSkipping() {
    return this.skipping;
  }

  get scale() {
    if (this.frozenFor > 0) return 0;
    if (this.slowFor > 0) return this.slowScale;
    return 1;
  }

  tick(realMs: number) {
    if (realMs <= 0) return;
    let rest = realMs;
    if (this.frozenFor > 0) {
      const used = Math.min(this.frozenFor, rest);
      this.frozenFor -= used;
      rest -= used;
    }
    let scaled = 0;
    if (rest > 0 && this.slowFor > 0) {
      const used = Math.min(this.slowFor, rest);
      this.slowFor -= used;
      rest -= used;
      scaled += used * this.slowScale;
    }
    scaled += rest;
    const d = scaled * this.rate;
    if (d <= 0) return;
    this.elapsed += d;
    for (const w of [...this.waiters]) {
      w.remaining -= d;
      if (w.remaining <= 0) this.release(w);
    }
  }

  wait(ms: number): Promise<void> {
    if (this.skipping || ms <= 0) return Promise.resolve();
    return new Promise((resolve) => this.waiters.add({ remaining: ms, resolve }));
  }

  freeze(realMs: number) {
    if (this.skipping) return;
    this.frozenFor = Math.max(this.frozenFor, realMs);
  }

  slow(realMs: number, scale: number) {
    if (this.skipping) return;
    this.slowFor = Math.max(this.slowFor, realMs);
    this.slowScale = scale;
  }

  emit(name: string, payload?: unknown) {
    const set = this.listeners.get(name);
    if (!set) return;
    for (const fn of [...set]) fn(payload);
  }

  on(name: string, fn: Listener): () => void {
    const set = this.listeners.get(name) ?? new Set<Listener>();
    set.add(fn);
    this.listeners.set(name, set);
    return () => set.delete(fn);
  }

  until(name: string, timeoutMs: number): Promise<unknown> {
    if (this.skipping) return Promise.resolve(undefined);
    return new Promise((resolve) => {
      let done = false;
      const onSkip = () => finish(undefined);
      const finish = (v?: unknown) => {
        if (done) return;
        done = true;
        off();
        this.waiters.delete(timer);
        this.onSkip.delete(onSkip);
        resolve(v);
      };
      const off = this.on(name, finish);
      const timer: Waiter = { remaining: timeoutMs, resolve: () => finish(undefined) };
      this.waiters.add(timer);
      this.onSkip.add(onSkip);
    });
  }

  skip() {
    this.skipping = true;
    this.frozenFor = 0;
    this.slowFor = 0;
    for (const w of [...this.waiters]) this.release(w);
    for (const fn of [...this.onSkip]) fn();
    this.onSkip.clear();
  }

  endSkip() {
    this.skipping = false;
  }

  skipBeat() {
    this.skip();
    this.skipping = false;
  }

  cancel() {
    this.generation++;
    this.skip();
    this.skipping = false;
  }

  token() {
    const g = this.generation;
    return () => g === this.generation;
  }

  private release(w: Waiter) {
    this.waiters.delete(w);
    w.resolve();
  }
}

export const timeline = new Timeline();

export function startTimelineTicker(tl: Timeline = timeline) {
  let last = performance.now();
  let raf = 0;
  const loop = (now: number) => {
    tl.tick(Math.min(1000, now - last));
    last = now;
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(raf);
}

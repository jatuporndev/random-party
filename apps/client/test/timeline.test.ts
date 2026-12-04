import { describe, expect, it } from 'vitest';
import { Timeline } from '../src/present/timeline';

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('Timeline', () => {
  it('resolves waits in order of their deadlines', async () => {
    const tl = new Timeline();
    const order: string[] = [];
    void tl.wait(300).then(() => order.push('late'));
    void tl.wait(100).then(() => order.push('early'));
    tl.tick(150);
    await flush();
    expect(order).toEqual(['early']);
    tl.tick(200);
    await flush();
    expect(order).toEqual(['early', 'late']);
  });

  it('skip releases every pending wait and makes new waits instant', async () => {
    const tl = new Timeline();
    let done = 0;
    void tl.wait(5000).then(() => done++);
    void tl.until('impact', 5000).then(() => done++);
    tl.skip();
    await flush();
    expect(done).toBe(2);
    await tl.wait(10_000);
    tl.endSkip();
    let later = false;
    void tl.wait(10).then(() => (later = true));
    await flush();
    expect(later).toBe(false);
  });

  it('speed multiplies the clock', async () => {
    const tl = new Timeline();
    tl.speed = 2;
    let done = false;
    void tl.wait(1000).then(() => (done = true));
    tl.tick(499);
    await flush();
    expect(done).toBe(false);
    tl.tick(2);
    await flush();
    expect(done).toBe(true);
  });

  it('freeze holds the clock for real time (hit-stop)', async () => {
    const tl = new Timeline();
    let done = false;
    void tl.wait(100).then(() => (done = true));
    tl.freeze(100);
    expect(tl.scale).toBe(0);
    tl.tick(100);
    await flush();
    expect(done).toBe(false);
    expect(tl.time).toBe(0);
    tl.tick(100);
    await flush();
    expect(done).toBe(true);
  });

  it('slow scales time for a real-time window', () => {
    const tl = new Timeline();
    tl.slow(200, 0.25);
    tl.tick(200);
    expect(tl.time).toBeCloseTo(50);
    tl.tick(100);
    expect(tl.time).toBeCloseTo(150);
  });

  it('until resolves on the event, or on timeout', async () => {
    const tl = new Timeline();
    const hit = tl.until('impact', 1000);
    tl.emit('impact', 42);
    expect(await hit).toBe(42);
    let timedOut = false;
    void tl.until('never', 300).then((v) => (timedOut = v === undefined));
    tl.tick(301);
    await flush();
    expect(timedOut).toBe(true);
  });

  it('cancel invalidates tokens and releases waits without leaving skip on', async () => {
    const tl = new Timeline();
    const alive = tl.token();
    let released = false;
    void tl.wait(9999).then(() => (released = true));
    tl.cancel();
    await flush();
    expect(released).toBe(true);
    expect(alive()).toBe(false);
    expect(tl.isSkipping).toBe(false);
  });
});

import { it, expect } from "vitest";
import { RateLimiter } from "./rateLimiter";

function fakeClock() {
  const clock = { t: 1_000_000 };
  clock.now = () => clock.t;
  clock.sleep = async (ms) => {
    clock.t += ms;
  };
  return clock;
}

it("waits when the per-minute limit is reached", async () => {
  const clock = fakeClock();
  const waits = [];
  const limiter = new RateLimiter({
    now: clock.now,
    sleep: clock.sleep,
    onWait: (ms) => waits.push(ms),
  });
  for (let i = 0; i < 50; i++) {
    await limiter.acquire();
  }
  expect(clock.t).toBe(1_000_000);
  await limiter.acquire();
  expect(waits).toEqual([60_000]);
  expect(limiter.totalCalls).toBe(51);
});

it("waits when the per-hour limit is reached", async () => {
  const clock = fakeClock();
  const limiter = new RateLimiter({ now: clock.now, sleep: clock.sleep });
  const start = clock.t;
  for (let i = 0; i < 751; i++) {
    await limiter.acquire();
  }
  // 750 calls fit in the first hour (15 minutes of 50 each), the 751st has to wait for the hour
  expect(clock.t - start).toBe(60 * 60 * 1000);
});

it("honours a block requested by the server", async () => {
  const clock = fakeClock();
  const limiter = new RateLimiter({ now: clock.now, sleep: clock.sleep });
  limiter.blockUntil(clock.t + 30_000);
  await limiter.acquire();
  expect(clock.t).toBe(1_030_000);
});

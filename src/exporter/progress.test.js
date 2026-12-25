import { it, expect } from "vitest";
import { estimateDurationMs, formatDuration, hoursByHand } from "./progress";
import { RateLimiter } from "./rateLimiter";

const MIN = 60 * 1000;
const HOUR = 60 * MIN;

it("estimates short exports by the per-minute limit", () => {
  const limiter = new RateLimiter();
  expect(estimateDurationMs(100, limiter, { now: 0 })).toBe(2 * MIN);
  expect(estimateDurationMs(0, limiter, { now: 0 })).toBe(0);
});

it("estimates long exports by the per-hour limit", () => {
  const limiter = new RateLimiter();
  // 750 now (15 min), then wait for the hour, 750 more per hour, 300 at the end (6 min)
  expect(estimateDurationMs(750 * 3 + 300, limiter, { now: 0 })).toBe(HOUR + 2 * HOUR + 6 * MIN);
});

it("takes the calls of the last hour into account", () => {
  const limiter = new RateLimiter();
  limiter.calls = Array.from({ length: 700 }, (_, i) => i * 1000); // 700 calls in the last ~12 min
  const now = 20 * MIN;
  // 50 calls left in this window (1 min), then the window frees up 40 min later, then 100 calls (2 min)
  expect(estimateDurationMs(150, limiter, { now })).toBe(HOUR - now + 2 * MIN);
});

it("adds a wait the server asked for and slow requests", () => {
  const limiter = new RateLimiter();
  limiter.blockUntil(5 * MIN);
  expect(estimateDurationMs(10, limiter, { now: 0, latencyMs: 3000 })).toBe(5 * MIN + 30 * 1000);
});

it("formats durations", () => {
  expect(formatDuration(20 * 1000)).toBe("less than a minute");
  expect(formatDuration(12 * MIN)).toBe("12 min");
  expect(formatDuration(3 * HOUR + 20 * MIN)).toBe("3 h 20 min");
  expect(formatDuration(2 * HOUR)).toBe("2 h");
});

it("tells how long the export would take by hand", () => {
  expect(hoursByHand(1243)).toBe("21");
  expect(hoursByHand(60)).toBe(null);
});

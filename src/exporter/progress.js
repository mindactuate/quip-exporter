// Remaining-time estimate and formatting for the progress display.

/**
 * Estimates how long `calls` more API calls take under the limiter's
 * limits, taking the calls of the last hour into account.
 * Quip allows 50 calls per minute but only 750 per hour, so a long export
 * runs in bursts: ~15 minutes of calls, then waiting for the hour window.
 */
export function estimateDurationMs(calls, limiter, { now = Date.now(), latencyMs = 0 } = {}) {
  if (calls <= 0) {
    return 0;
  }
  const limits = [...limiter.limits].sort((a, b) => a.windowMs - b.windowMs);
  const short = limits[0];
  const long = limits[limits.length - 1];
  const blocked = Math.max(0, limiter.blockedUntil - now);
  const perCall = Math.max(latencyMs, short.windowMs / short.max);

  const inLongWindow = limiter.calls.filter((c) => c > now - long.windowMs);
  const available = Math.max(0, long.max - inLongWindow.length);
  if (calls <= available) {
    return blocked + calls * perCall;
  }
  // use what is left of the current window, then wait until it frees up
  const windowFreesAt = (inLongWindow[0] ?? now) + long.windowMs;
  const first = Math.max(available * perCall, windowFreesAt - now);
  const rest = calls - available;
  const fullWindows = Math.floor(rest / long.max);
  const tail = rest % long.max;
  return blocked + first + fullWindows * long.windowMs + tail * perCall;
}

/** 3 h 20 min, 12 min, less than a minute */
export function formatDuration(ms) {
  const minutes = Math.round(ms / 60000);
  if (minutes < 1) {
    return "less than a minute";
  }
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) {
    return `${m} min`;
  }
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** Hours to export `documents` one by one at a minute each, null if under two. */
export function hoursByHand(documents) {
  const hours = Math.round(documents / 60);
  return hours >= 2 ? hours.toLocaleString() : null;
}

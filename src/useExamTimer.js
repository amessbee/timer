import { useEffect, useState } from "react";

const key = "timerState";
const ready = (duration, groups = []) => ({
  status: "ready", duration, remaining: duration, groups, total: duration,
});
const extra = (timer) => Math.max(0, ...timer.groups) * 60000;

function atTime(timer, now) {
  if (timer.status === "running" && timer.deadline + extra(timer) <= now) {
    return { ...timer, status: "finished", remaining: 0 };
  }
  return timer;
}

export const validMinutes = n => Number.isInteger(n) && n > 0 && n <= 1440;
export const validGroups = groups => Array.isArray(groups) && groups.length <= 4 &&
  groups.every((n, i) => validMinutes(n) && (!i || n > groups[i - 1]));
const positive = n => Number.isSafeInteger(n) && n > 0;
const validDeadline = n => Number.isSafeInteger(n) && Math.abs(n) <= 8640000000000000 - 86400000;

function restore(duration) {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (!saved) return ready(duration);
    if (saved.version === 2 && positive(saved.duration)) {
      const timer = { ...ready(saved.duration), ...saved };
      const { status, remaining, deadline, total } = timer;
      if (validGroups(timer.groups) && positive(total)) {
        if (status === "running" && validDeadline(deadline)) return atTime(timer, Date.now());
        if (status === "finished" && saved.remaining === 0 &&
            (deadline === undefined || validDeadline(deadline))) return timer;
        if (status === "ready" && saved.remaining === saved.duration) return timer;
        if (status === "paused" && Number.isSafeInteger(saved.remaining) &&
            remaining + extra(timer) > 0) return timer;
      }
    }
  } catch {
    // Keep the timer usable even when storage is unavailable.
  }
  return { ...ready(duration), recoveryFailed: true };
}

export default function useExamTimer(minutes, overtime) {
  const [timer, setTimer] = useState(() => restore(minutes * 60000));
  const [saveFailed, setSaveFailed] = useState(false);
  const [now, setNow] = useState(Date.now);
  const { status, deadline, duration, groups, total } = timer;
  const isRunning = status === "running";
  const isPaused = status === "paused";
  const finished = status === "finished";
  const active = isRunning || isPaused;

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify({ ...timer, version: 2 }));
      setSaveFailed(false);
    } catch {
      setSaveFailed(true);
    }
  }, [timer]);

  useEffect(() => {
    let timeout;
    function refresh() {
      clearTimeout(timeout);
      const current = Date.now();
      setNow(current);
      if (isRunning) setTimer((previous) => atTime(previous, current));
      const anchor = isRunning || (finished && overtime) ? deadline : 0;
      const delay = anchor ? ((anchor - current) % 1000 + 1000) % 1000 || 1000
                           : 60000 - current % 60000;
      timeout = setTimeout(refresh, delay);
    }
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(timeout);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [isRunning, finished, deadline, overtime]);

  function startTimer() {
    const current = Date.now();
    setNow(current);
    setTimer({
      ...timer, recoveryFailed: false, status: "running", total: finished ? duration : total,
      deadline: current + (finished ? duration : timer.remaining),
    });
  }

  function pauseTimer() {
    const current = Date.now();
    const remaining = deadline - current;
    setTimer(remaining + extra(timer) > 0
      ? { ...timer, status: "paused", remaining }
      : atTime(timer, current));
  }

  function configure(seconds, action = "Changing duration", offsets = groups) {
    if (active && !window.confirm(action + " will discard exam progress. Continue?")) return false;
    setTimer(ready(seconds * 1000, offsets));
    return true;
  }

  function adjust(amount) {
    if (finished || !validMinutes(Math.abs(amount))) return;
    const delta = amount * 60000;
    const left = isRunning ? deadline - Date.now() : timer.remaining;
    if (left + delta < 1000 || (active && total + delta <= 0)) {
      window.alert("Leave at least one second on the main timer.");
      return;
    }
    const confirmed = window.confirm(`Adjust all timers by ${amount > 0 ? "+" : ""}${amount} minutes?`);
    const current = Date.now();
    setNow(current);
    // A native dialog suspends JavaScript while wall time continues.
    if (isRunning && deadline + extra(timer) <= current) {
      setTimer(atTime(timer, current));
      return;
    }
    if (!confirmed) return;
    if (isRunning) {
      if (deadline + delta - current < 1000) {
        window.alert("Too little time remains for that adjustment.");
        return;
      }
      setTimer({ ...timer, total: total + delta, deadline: deadline + delta });
    } else if (isPaused) {
      setTimer({ ...timer, total: total + delta, remaining: timer.remaining + delta });
    } else {
      setTimer(ready(left + delta, groups));
    }
  }

  // A finished session must stay finished even after a wall clock correction.
  const remaining = finished ? Math.min((deadline ?? now) - now, -extra(timer))
    : isRunning ? deadline - now : timer.remaining;
  const seconds = (offset = 0) => finished && deadline === undefined ? 0 :
    Math.ceil((remaining + offset * 60000) / 1000);

  return {
    saveFailed, recoveryFailed: timer.recoveryFailed,
    isRunning, isPaused, active, finished, configure, startTimer, pauseTimer, adjust,
    seconds, groups, duration, now, deadline, progress: Math.max(0, Math.min(1, remaining / total)),
    resetTimer: (action) => configure(duration / 1000, action),
  };
}

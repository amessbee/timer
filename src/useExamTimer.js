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

function restore(duration) {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved?.version === 2 && Number.isSafeInteger(saved.duration) && saved.duration > 0) {
      const timer = { ...ready(saved.duration), ...saved };
      if (!Array.isArray(timer.groups) || !timer.groups.every(validMinutes)) return ready(duration);
      if (timer.status === "running" && Number.isSafeInteger(timer.deadline)) {
        return atTime(timer, Date.now());
      }
      if (timer.status === "finished" && timer.remaining === 0) return timer;
      if (["ready", "paused"].includes(timer.status) &&
          Number.isSafeInteger(timer.remaining) && timer.remaining + extra(timer) > 0) return timer;
    }
  } catch {
    // Unavailable storage must not prevent a new exam.
  }
  return ready(duration);
}

export const validMinutes = (n) => Number.isInteger(n) && n > 0 && n <= 1440;

export default function useExamTimer(minutes, overtime) {
  const [timer, setTimer] = useState(() => restore(minutes * 60000));
  const [now, setNow] = useState(Date.now);
  const { status, deadline, duration, groups, total } = timer;
  const isRunning = status === "running";
  const isPaused = status === "paused";
  const finished = status === "finished";
  const active = isRunning || isPaused;

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify({ ...timer, version: 2 }));
    } catch {
      // Keep counting in memory if storage is blocked or full.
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
      ...timer, status: "running", total: finished ? duration : total,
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
    if (!validMinutes(Math.abs(amount))) return;
    const delta = amount * 60000;
    const left = isRunning ? deadline - Date.now() : timer.remaining;
    if (left + delta <= 0 || (active && total + delta <= 0)) {
      window.alert("Leave at least one second on the main timer.");
      return;
    }
    if (!window.confirm(`Adjust all timers by ${amount > 0 ? "+" : ""}${amount} minutes?`)) return;
    const current = Date.now();
    setNow(current);
    if (isRunning) {
      setTimer(atTime({ ...timer, total: total + delta, deadline: deadline + delta }, current));
    } else if (isPaused) {
      setTimer({ ...timer, total: total + delta, remaining: timer.remaining + delta });
    } else {
      setTimer(ready(left + delta, groups));
    }
  }

  const remaining = isRunning || (finished && deadline) ? deadline - now : timer.remaining;
  const seconds = (offset = 0) => finished && !deadline ? 0 :
    Math.ceil((remaining + offset * 60000) / 1000);

  return {
    isRunning, isPaused, active, finished, configure, startTimer, pauseTimer, adjust,
    seconds, groups, duration, now, deadline, progress: Math.max(0, Math.min(1, remaining / total)),
    resetTimer: (action) => configure(duration / 1000, action),
  };
}

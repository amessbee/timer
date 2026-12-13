import { useEffect, useState } from "react";

const key = "timerState";
const ready = (duration) => ({ status: "ready", duration, remaining: duration });

function atTime(timer, now) {
  if (timer.status === "running" && timer.deadline <= now) {
    return { status: "finished", duration: timer.duration, remaining: 0 };
  }
  return timer;
}

function restore(duration) {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    // Legacy records lack the configured duration. Never infer a live deadline.
    if (saved?.version === 2 && Number.isSafeInteger(saved.duration) && saved.duration > 0) {
      if (saved.status === "running" && Number.isSafeInteger(saved.deadline)) {
        return atTime(saved, Date.now());
      }
      if (saved.status === "finished" && saved.remaining === 0) return saved;
      if (["ready", "paused"].includes(saved.status) &&
          Number.isSafeInteger(saved.remaining) && saved.remaining > 0) return saved;
    }
  } catch {
    // A corrupt record or unavailable storage must not prevent a new exam.
  }
  return ready(duration);
}

export default function useExamTimer(minutes) {
  const [timer, setTimer] = useState(() => restore(minutes * 60000));
  const [now, setNow] = useState(Date.now);
  const { status, deadline, duration } = timer;
  const isRunning = status === "running";
  const isPaused = status === "paused";

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify({ ...timer, version: 2 }));
    } catch {
      // Keep counting in memory if storage is blocked or full.
    }
  }, [timer]);

  useEffect(() => {
    if (!isRunning) return;
    let timeout;
    const refresh = () => {
      clearTimeout(timeout);
      const current = Date.now();
      setNow(current);
      const left = deadline - current;
      if (left <= 0) {
        setTimer((previous) => atTime(previous, current));
      } else {
        // Align updates with the deadline even after a fractional pause or tab sleep.
        timeout = setTimeout(refresh, left % 1000 || 1000);
      }
    };
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(timeout);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [isRunning, deadline]);

  function startTimer() {
    const current = Date.now();
    setNow(current);
    setTimer({
      status: "running", duration,
      deadline: current + (status === "finished" ? duration : timer.remaining),
    });
  }

  function pauseTimer() {
    const remaining = deadline - Date.now();
    setTimer(remaining > 0
      ? { status: "paused", duration, remaining }
      : { status: "finished", duration, remaining: 0 });
  }

  function configure(seconds, action = "Changing duration") {
    if ((isRunning || isPaused) &&
        !window.confirm(action + " will discard exam progress. Continue?")) return;
    setTimer(ready(seconds * 1000));
  }

  function addFiveMinutes() {
    if (!window.confirm("Do you want to add 5 minutes to the timer?")) return;
    const current = Date.now();
    setNow(current);
    if (isRunning) {
      setTimer(atTime({ ...timer, deadline: deadline + 300000 }, current));
    } else if (isPaused) {
      setTimer({ ...timer, remaining: timer.remaining + 300000 });
    } else {
      setTimer(ready(timer.remaining + 300000));
    }
  }

  return {
    isRunning, isPaused, configure, startTimer, pauseTimer, addFiveMinutes,
    timeRemaining: Math.max(0, Math.ceil((isRunning ? deadline - now : timer.remaining) / 1000)),
    resetTimer: (action) => configure(duration / 1000, action),
  };
}

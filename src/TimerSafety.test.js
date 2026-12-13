import { act, renderHook } from "@testing-library/react";
import useExamTimer from "./useExamTimer";

const mount = () => renderHook(() => useExamTimer(90, true));
const sleep = ms => {
  jest.setSystemTime(Date.now() + ms);
  act(() => document.dispatchEvent(new Event("visibilitychange")));
};

beforeEach(() => {
  localStorage.clear();
  jest.useFakeTimers("modern");
  jest.setSystemTime(new Date("2026-01-01T23:59:58.500Z"));
  jest.spyOn(window, "confirm").mockReturnValue(true);
  jest.spyOn(window, "alert").mockImplementation(() => {});
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test("a confirmation left open cannot shorten an exam into the past", () => {
  const { result } = mount();
  act(() => result.current.configure(61));
  act(() => result.current.startTimer());
  const original = result.current.deadline;
  window.confirm.mockImplementation(() => {
    jest.setSystemTime(Date.now() + 2500);
    return true;
  });
  act(() => result.current.adjust(-1));
  expect(result.current.deadline).toBe(original);
  expect(result.current.isRunning).toBe(true);
  expect(result.current.seconds()).toBe(59);
});

test("pausing before the browser catches up to expiry shows zero immediately", () => {
  const { result } = mount();
  act(() => result.current.startTimer());
  jest.setSystemTime(Date.now() + 5400001);
  act(() => result.current.pauseTimer());
  expect(result.current.finished).toBe(true);
  expect(result.current.seconds()).toBeCloseTo(0);
});

test("a finished exam cannot regain time if the system clock moves backward", () => {
  const { result } = mount();
  act(() => result.current.startTimer());
  sleep(5401000);
  sleep(-120000);
  expect(result.current.finished).toBe(true);
  expect(result.current.seconds()).toBeLessThanOrEqual(0);
  expect(result.current.progress).toBe(0);
});

test.each([
  { status: "running", deadline: Number.MAX_SAFE_INTEGER },
  { status: "ready", remaining: 5000, total: "bad" },
  { status: "paused", remaining: 10, groups: [1,1] },
  { status: "finished", remaining: 0, deadline: "bad" },
])("rejects unusable stored fields %j", record => {
  localStorage.setItem("timerState", JSON.stringify({version:2,duration:5000,...record}));
  const { result } = mount();
  expect(result.current.seconds()).toBe(5400);
  expect(result.current.progress).toBe(1);
});

test.each([1, 59, 60, 61, 3599, 3600, 3601, 7200, 10800, 359999])(
  "%i seconds crosses midnight, pauses one millisecond before expiry and resumes exactly",
  seconds => {
    const { result, unmount } = mount();
    act(() => result.current.configure(seconds));
    act(() => result.current.startTimer());
    sleep(seconds * 1000 - 1);
    expect(result.current.seconds()).toBe(1);
    act(() => result.current.pauseTimer());
    unmount();
    jest.setSystemTime(Date.now() + 86400000);
    const { result: resumed } = mount();
    expect(resumed.current.isPaused).toBe(true);
    act(() => resumed.current.startTimer());
    act(() => jest.advanceTimersByTime(1));
    expect(resumed.current.finished).toBe(true);
    expect(resumed.current.seconds()).toBeCloseTo(0);
    act(() => jest.advanceTimersByTime(1000));
    expect(resumed.current.seconds()).toBe(-1);
  }
);

// Independent oracle: subtract elapsed time from a balance. No timestamps,
// React effects, saved records or app transition helpers in the model.
test.each([7, 17, 43, 79, 101, 313, 641, 977, 1234, 8128])(
  "500 reproducible transitions, seed %i", seed => {
    let state = seed;
    const pick = values => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return values[Math.floor(state / 4294967296 * values.length)];
    };
    let view = mount();
    let duration = 5400000, total = duration, balance = duration;
    let phase = "ready", offsets = [];
    const trace = [];
    for (let step = 0; step < 500; step++) {
      const timer = view.result.current;
      const action = pick(["toggle","toggle","time","time","time","sleep","reload","adjust","adjust","reset","configure"]);
      const accept = pick([true,true,false]);
      window.confirm.mockReturnValue(accept);
      trace.push(action);
      const active = phase === "running" || phase === "paused";
      if (action === "toggle") {
        if (phase === "running") {
          act(() => timer.pauseTimer());
          phase = "paused";
        } else {
          if (phase === "finished") balance = total = duration;
          act(() => timer.startTimer());
          phase = "running";
        }
      } else if (action === "reset" || action === "configure") {
        const next = action === "reset" ? duration : pick([1000,61000,900000,7200000,10800000]);
        const groups = action === "reset" ? offsets : pick([[],[1],[5,15],[1,2,30,60]]);
        act(() => timer.configure(next / 1000, "Test", groups));
        if (!active || accept) {
          balance = duration = total = next;
          offsets = groups;
          phase = "ready";
        }
      } else if (action === "adjust" && phase !== "finished") {
        const minutes = pick([-15,-5,-1,1,5,10,30]);
        act(() => timer.adjust(minutes));
        const delta = minutes * 60000;
        if (accept && balance + delta >= 1000) {
          balance += delta;
          total += delta;
          if (!active) duration = total;
        }
      } else {
        const ms = action === "time" ? pick([1,10,499,999,1000,1001,5432]) :
          pick([1,333,30001,600000,7200001,86400000]);
        if (phase === "running" || phase === "finished") {
          balance -= ms;
          if (balance + Math.max(0,...offsets) * 60000 <= 0) phase = "finished";
        }
        if (action === "reload") {
          view.unmount();
          jest.setSystemTime(Date.now() + ms);
          view = mount();
        } else if (action === "time") {
          act(() => jest.advanceTimersByTime(ms));
        } else sleep(ms);
      }
      const actual = view.result.current;
      try {
        expect(actual.isRunning ? "running" : actual.isPaused ? "paused" : actual.finished ? "finished" : "ready").toBe(phase);
        expect(actual.duration).toBe(duration);
        expect(actual.groups).toEqual(offsets);
        for (const offset of [0, ...offsets]) {
          expect(actual.seconds(offset)).toBeCloseTo(Math.ceil(balance / 1000 + offset * 60), 6);
        }
        // A running progress bar refreshes on display ticks, not every millisecond.
        const lag = (actual.progress * total) - Math.max(0, balance);
        expect(Math.abs(lag)).toBeLessThan(phase === "running" ? 1000 : 0.001);
      } catch (error) {
        throw new Error("Step " + step + " after " + trace.slice(-8).join(", ") + "\n" + error.message);
      }
    }
    view.unmount();
    expect(jest.getTimerCount()).toBe(0);
  }, 30000
);

test.each([999, 1000, 1001])("a shortening must leave at least a full second (%i ms)", ms => {
  const {result} = mount();
  act(() => result.current.configure(62));
  act(() => result.current.startTimer());
  sleep(2000 - ms);
  act(() => result.current.adjust(-1));
  expect(result.current.seconds()).toBe(ms < 1000 ? 61 : Math.ceil(ms / 1000));
});

test.each([true, false])("expiry during confirmation wins over a late response (%s)", accept => {
  const {result} = mount();
  act(() => result.current.configure(1));
  act(() => result.current.startTimer());
  window.confirm.mockImplementation(() => {
    jest.setSystemTime(Date.now() + 1000);
    return accept;
  });
  act(() => result.current.adjust(5));
  expect(result.current.finished).toBe(true);
  expect(result.current.seconds()).toBe(0);
});

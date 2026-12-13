import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import App from "./App";

jest.mock("./VisitorCounter", () => () => null);
jest.mock("./RadialWaveAnimation", () => () => null);

const mount = () => render(<React.StrictMode><App /></React.StrictMode>);
const button = (name) => screen.getByRole("button", { name });
const click = (name) => fireEvent.click(button(name));
const tick = (ms) => act(() => jest.advanceTimersByTime(ms));
const shows = (time) => expect(screen.getByText(time)).toBeVisible();
const edit = (value, key = "Enter") => {
  const input = screen.getByRole("textbox");
  fireEvent.change(input, { target: { value } });
  fireEvent.keyDown(input, { key });
};

beforeEach(() => {
  localStorage.clear();
  jest.useFakeTimers("modern");
  jest.spyOn(window, "confirm").mockReturnValue(true);
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test("commits a custom duration after a preset and resets to it", () => {
  mount();
  click("15 min");
  fireEvent.doubleClick(button(/Edit duration/));
  edit("00:10:00");
  expect(button(/Edit duration/)).toHaveFocus();
  click("Start");
  tick(1000);
  shows("00:09:59");
  click("Reset");
  shows("00:10:00");
});

test("extensions accumulate and survive reload, including before start and while paused", () => {
  const { unmount } = mount();
  click("15 min");
  click("Add five minutes");
  click("Start");
  tick(1000);
  click("Add five minutes");
  click("Add five minutes");
  tick(1000);
  shows("00:29:58");
  click("Pause");
  click("Add five minutes");
  click("Resume");
  unmount();
  tick(3000);
  mount();
  shows("00:34:55");
});

test("a paused timer stays frozen across reload and retains fractional seconds", () => {
  const { unmount } = mount();
  click("15 min");
  click("Start");
  tick(1500);
  click("Pause");
  unmount();
  tick(60000);
  mount();
  shows("00:14:59");
  click("Resume");
  tick(500);
  shows("00:14:58");
});

test.each(["Stop", "Reset"])("%s protects progress and clears the running state", (action) => {
  const { unmount } = mount();
  click("15 min");
  click("Start");
  tick(1000);
  window.confirm.mockReturnValue(false);
  click(action);
  click("Add five minutes");
  tick(1000);
  shows("00:14:58");
  click("Pause");
  click(action);
  tick(5000);
  shows("00:14:58");
  expect(button("Resume")).toBeEnabled();
  window.confirm.mockReturnValue(true);
  click(action);
  unmount();
  mount();
  tick(3000);
  shows("00:15:00");
  expect(button("Start")).toBeEnabled();
});

test("hidden seconds never show zero early, and expiry permits restart", () => {
  mount();
  click("Toggle seconds");
  click(/Edit duration/);
  edit("00:01:01");
  click("Start");
  shows("00:02");
  tick(1000);
  shows("00:01");
  tick(1000);
  shows("00:01");
  tick(58000);
  shows("00:01");
  tick(1000);
  shows("00:00");
  expect(screen.getByRole("status")).toHaveTextContent("Time's up!");
  expect(button("Pause")).toBeDisabled();
  click("Start");
  click("Toggle seconds");
  tick(1000);
  shows("00:01:00");
});

test.each(["reload", "visibility"])("reconciles elapsed time on %s", (mode) => {
  const { unmount } = mount();
  click("15 min");
  click("Start");
  if (mode === "reload") unmount();
  jest.setSystemTime(Date.now() + 901000);
  if (mode === "reload") mount();
  else fireEvent(document, new Event("visibilitychange"));
  shows("00:00:00");
  expect(button("Start")).toBeEnabled();
});

test("keyboard edits support cancel, validation, focus and named controls", () => {
  mount();
  click(/Edit exam title/);
  edit("Final exam");
  expect(button(/Edit exam title/)).toHaveFocus();
  shows("Final exam");
  click(/Edit duration/);
  edit("00:70:00");
  expect(screen.getByRole("alert")).toBeVisible();
  edit("00:00:01", "Escape");
  shows("01:30:00");
  expect(button(/Edit duration/)).toHaveFocus();
  click("Animation settings");
  fireEvent.keyDown(screen.getByRole("slider"), { key: "Escape" });
  expect(button("Animation settings")).toHaveFocus();
  click("Hide timer");
  expect(button("Hide timer")).toHaveAttribute("aria-pressed", "true");
});

test("a running extension survives immediate reload without a pause", () => {
  const { unmount } = mount();
  click("15 min");
  click("Start");
  tick(1000);
  click("Add five minutes");
  unmount();
  tick(1000);
  mount();
  shows("00:19:58");
});

test("invalid saved state does not prevent a new countdown", () => {
  localStorage.setItem("timerState", "{broken");
  mount();
  click("Start");
  tick(1000);
  shows("01:29:59");
});

const key = key => fireEvent.keyDown(document.body, { key });
const number = (name, value) => fireEvent.change(screen.getByRole("spinbutton", { name }),
  { target: { value: String(value) } });

test("extra time runs past the main deadline and survives a paused reload", () => {
  const { unmount } = mount();
  click(/Edit duration/);
  edit("00:00:03");
  click("Extra time groups");
  number("Extra minutes", 1);
  click("Add group");
  click("Start");
  tick(4000);
  shows("00:00:59");
  shows("Standard time ended");
  click("Pause");
  unmount();
  tick(70000);
  mount();
  shows("00:00:59");
  click("Resume");
  tick(59000);
  expect(button("Start")).toBeEnabled();
  expect(screen.getByRole("status")).toHaveTextContent("All finished");
});

test("control lock prevents shortcuts, idle controls return on movement", () => {
  mount();
  key(" ");
  tick(5000);
  expect(buttonHidden("Pause")).toBe(true);
  fireEvent.pointerMove(document.body);
  expect(button("Pause")).toBeVisible();
  key("h");
  expect(buttonHidden("Pause")).toBe(true);
  key("h");
  expect(button("Pause")).toBeVisible();
  key("l");
  key(" ");
  tick(1000);
  shows("01:29:54");
  expect(buttonHidden("Reset")).toBe(true);
  click("Unlock controls");
  key(" ");
  expect(button("Resume")).toBeVisible();
});

function buttonHidden(name) {
  return !screen.queryByRole("button", { name });
}

test("warnings, end time, progress and optional overtime follow actual time", () => {
  mount();
  click("Display settings");
  fireEvent.click(screen.getByLabelText("Count up after expiry"));
  number("Amber", 12);
  number("Orange", 4);
  number("Red", 2);
  click("Save warnings");
  click("15 min");
  click("Start");
  shows("Ends");
  tick(180000);
  expect(screen.getByText("00:12:00")).toHaveClass("warning");
  expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "80");
  tick(480000);
  expect(screen.getByText("00:04:00")).toHaveClass("late");
  tick(120000);
  expect(screen.getByText("00:02:00")).toHaveClass("urgent");
  tick(123000);
  shows("+00:00:03");
});

test("templates restore the title, duration and display preferences", () => {
  const { unmount } = mount();
  click(/Edit exam title/);
  edit("Discrete Mathematics");
  click("120 min");
  click("Toggle seconds");
  click("Templates");
  click("Save current setup");
  click("30 min");
  click("Toggle seconds");
  unmount();
  mount();
  click("Templates");
  click(/Discrete Mathematics ·/);
  shows("02:00");
  shows("Discrete Mathematics");
});

test("announcements can be displayed and cleared mid-exam", () => {
  mount();
  click("Start");
  click("Announcement");
  fireEvent.change(screen.getByLabelText("Message"), { target: { value: "Check your ID" } });
  click("Display message");
  shows("Check your ID");
  click("Announcement");
  click("Clear");
  expect(screen.queryByText("Check your ID")).toBeNull();
});

test("signed adjustments update end time without losing elapsed time", () => {
  mount();
  click("Start");
  tick(2000);
  click("+1");
  click("+10");
  click("Adjust");
  number("Minutes", -3);
  click("Apply adjustment");
  shows("01:37:58");
});

test("wake lock is requested on start and released on pause", async () => {
  const release = jest.fn().mockResolvedValue(undefined);
  const request = jest.fn().mockResolvedValue({ release, addEventListener: jest.fn() });
  Object.defineProperty(navigator, "wakeLock", { value: { request }, configurable: true });
  try {
    mount();
    await act(async () => { click("Start"); });
    expect(request).toHaveBeenCalledWith("screen");
    click("Pause");
    expect(release).toHaveBeenCalledTimes(1);
  } finally {
    delete navigator.wakeLock;
  }
});

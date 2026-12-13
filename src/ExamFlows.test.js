import { act, fireEvent, render, screen } from "@testing-library/react";
import App from "./App";

jest.mock("./VisitorCounter", () => () => null);
jest.mock("./RadialWaveAnimation", () => () => null);

const click = name => fireEvent.click(screen.getByRole("button", {name}));
const advance = ms => act(() => jest.advanceTimersByTime(ms));
const press = (key, props = {}) => fireEvent.keyDown(document.body, {key,...props});

beforeEach(() => {
  localStorage.clear();
  jest.useFakeTimers("modern");
  jest.spyOn(window, "confirm").mockReturnValue(true);
  jest.spyOn(window, "alert").mockImplementation(() => {});
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test.each(["", "00:00:00", "00:60:00", "00:00:60", "5", "xx:yy:zz"])(
  "invalid duration %j cannot silently start the old duration on blur", value => {
    render(<App />);
    click(/Edit duration/);
    const field = screen.getByRole("textbox");
    fireEvent.change(field, {target:{value}});
    fireEvent.blur(field);
    click("Start");
    expect(screen.getByRole("alert")).toBeVisible();
    expect(screen.queryByRole("button",{name:"Pause"})).toBeNull();
    fireEvent.keyDown(field,{key:"Escape"});
    expect(screen.getByText("01:30:00")).toBeVisible();
  });

test("an adjustment dialog opened during an exam cannot reconfigure an expired exam", () => {
  render(<App />);
  click(/Edit duration/);
  const input = screen.getByRole("textbox");
  fireEvent.change(input,{target:{value:"00:00:01"}});
  fireEvent.keyDown(input,{key:"Enter"});
  click("Start");
  click("Adjust");
  advance(1000);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByText("Time's up!")).toBeVisible();
  click("Start");
  expect(screen.getByText("00:00:01")).toBeVisible();
});

test.each([["exam.preferences",{}],["exam.preferences",{warnings:"15"}],
  ["exam.templates",{}],["exam.templates",[null]],["exam.lock","true"]])(
  "a malformed %s record is isolated from the saved exam (%j)", (key, value) => {
    localStorage.setItem(key, JSON.stringify(value));
    localStorage.setItem("timerState",JSON.stringify({version:2,status:"paused",duration:60000,remaining:23000}));
    render(<App />);
    expect(screen.getByText("00:00:23")).toBeVisible();
    click("Resume");
    advance(1000);
    expect(screen.getByText("00:00:22")).toBeVisible();
    click("Reset");
    click("Templates");
    expect(screen.getByText("Save current setup")).toBeVisible();
  });

test("blocked saving warns the invigilator but the countdown still works", () => {
  jest.spyOn(Storage.prototype,"setItem").mockImplementation(() => {throw new Error("quota");});
  render(<App />);
  click("Start");
  advance(1000);
  expect(screen.getByText(/cannot save/i)).toBeVisible();
  expect(screen.getByText("01:29:59")).toBeVisible();
});

test("control lock survives a reload and ignores modified or repeated shortcuts", () => {
  const {unmount} = render(<App />);
  click("Start");
  click("Lock controls");
  unmount();
  render(<App />);
  press("l",{repeat:true});
  press("l",{metaKey:true});
  press("l",{ctrlKey:true});
  press("l",{altKey:true});
  press(" ");
  expect(screen.getByRole("button",{name:"Unlock controls"})).toBeVisible();
  press("l");
  click("Pause");
  advance(10000);
  expect(screen.getByText("01:30:00")).toBeVisible();
});

test("cancelled removal and disabled warnings preserve the running deadline", () => {
  render(<App />);
  click("15 min");
  click("Start");
  click("Display settings");
  fireEvent.click(screen.getByLabelText(/Color warnings/));
  click("Save warnings");
  window.confirm.mockReturnValue(false);
  click("Adjust");
  fireEvent.change(screen.getByRole("spinbutton"),{target:{value:"-3"}});
  click("Apply adjustment");
  advance(1000);
  expect(screen.getByText("00:14:59")).not.toHaveClass("warning");
});

test("expiry reveals a blank screen and removes the lock", () => {
  render(<App />);
  click("15 min");
  click("Start");
  click("Hide timer");
  expect(screen.queryByText("00:15:00")).toBeNull();
  advance(900000);
  expect(screen.getByText("Time's up!")).toBeVisible();
  expect(screen.getByRole("button",{name:"Start"})).toBeEnabled();
});

test("a rejected fullscreen request leaves time and controls usable", async () => {
  render(<App />);
  click("Start");
  await act(async () => {click("Toggle fullscreen");});
  expect(screen.getByRole("alert")).toHaveTextContent("unavailable");
  advance(1000);
  expect(screen.getByText("01:29:59")).toBeVisible();
});

test("no warnings or display changes affect the exam deadline", () => {
  render(<App />);
  click("Start");
  click("Display settings");
  fireEvent.change(screen.getByLabelText("Amber"), {target:{value:"2"}});
  click("Save warnings");
  expect(window.alert).toHaveBeenCalledTimes(1);
  click("Close");
  click("Switch theme");
  click("Animation settings");
  fireEvent.click(screen.getByLabelText("Background animation"));
  fireEvent.change(screen.getByRole("slider"),{target:{value:"30"}});
  click("Close");
  advance(2000);
  expect(screen.getByText("01:29:58")).toBeVisible();
});

test("setup, group and template removal require explicit choices", () => {
  render(<App />);
  click("Extra time groups");
  click("Add group");
  click("Extra time groups");
  click("Remove");
  click("Close");
  expect(screen.queryByText("+30 min")).toBeNull();
  click("Templates");
  click("Save current setup");
  click("Templates");
  window.confirm.mockReturnValueOnce(false);
  click("Delete");
  click("Delete");
  expect(screen.queryByText("Delete")).toBeNull();
});

test("storage read errors do not prevent starting a timer", () => {
  jest.spyOn(Storage.prototype,"getItem").mockImplementation(() => {throw new Error("blocked");});
  render(<App />);
  expect(screen.getByRole("alert")).toHaveTextContent("could not be restored");
  click("Start");
  advance(1000);
  expect(screen.getByText("01:29:59")).toBeVisible();
});

test("fullscreen changes made outside the toolbar update its state", () => {
  render(<App />);
  try {
    Object.defineProperty(document, "fullscreenElement", { configurable:true, value:document.documentElement });
    fireEvent(document, new Event("fullscreenchange"));
    expect(screen.getByRole("button",{name:"Toggle fullscreen"})).toHaveAttribute("aria-pressed","true");
  } finally {
    Reflect.deleteProperty(document, "fullscreenElement");
  }
});

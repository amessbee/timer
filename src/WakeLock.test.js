import { act, renderHook } from "@testing-library/react";
import useWakeLock from "./useWakeLock";

const request = jest.fn();
function sentinel() {
  const lock = new EventTarget();
  lock.release = jest.fn(async () => lock.dispatchEvent(new Event("release")));
  return lock;
}
const visibility = async hidden => {
  Object.defineProperty(document, "hidden", {configurable:true, value:hidden});
  await act(async () => { document.dispatchEvent(new Event("visibilitychange")); });
};

beforeEach(() => {
  request.mockReset();
  Object.defineProperty(navigator, "wakeLock", {configurable:true, value:{request}});
});
afterEach(() => {
  delete navigator.wakeLock;
  delete document.hidden;
});

test("denial falls back to an awake indicator only after successful recovery", async () => {
  const lock = sentinel();
  request.mockRejectedValueOnce(new Error("denied")).mockResolvedValueOnce(lock);
  const { result, unmount } = renderHook(() => useWakeLock(true));
  await visibility(true);
  expect(result.current).toBe(false);
  await visibility(false);
  expect(result.current).toBe(true);
  await visibility(false);
  expect(request).toHaveBeenCalledTimes(2);
  unmount();
  expect(lock.release).toHaveBeenCalledTimes(1);
});

test("a late request cannot keep the screen awake after pausing", async () => {
  let grant;
  request.mockImplementation(() => new Promise(resolve => { grant = resolve; }));
  const { result, rerender } = renderHook(enabled => useWakeLock(enabled), {initialProps:true});
  rerender(false);
  const lock = sentinel();
  await act(async () => { grant(lock); });
  expect(lock.release).toHaveBeenCalledTimes(1);
  expect(result.current).toBe(false);
});

test("release while hidden reacquires only when visible again", async () => {
  await visibility(true);
  const first = sentinel();
  request.mockResolvedValueOnce(first).mockResolvedValueOnce(sentinel());
  const { result } = renderHook(() => useWakeLock(true));
  expect(request).not.toHaveBeenCalled();
  await visibility(false);
  expect(result.current).toBe(true);
  await visibility(true);
  await act(async () => { await first.release(); });
  expect(result.current).toBe(false);
  await visibility(false);
  expect(result.current).toBe(true);
  expect(request).toHaveBeenCalledTimes(2);
});

test("a rejected release is handled during cleanup", async () => {
  const lock = sentinel();
  lock.release.mockRejectedValueOnce(new Error("device already released"));
  request.mockResolvedValueOnce(lock);
  const { result, unmount } = renderHook(() => useWakeLock(true));
  await visibility(false);
  expect(result.current).toBe(true);
  unmount();
  expect(lock.release).toHaveBeenCalledTimes(1);
});

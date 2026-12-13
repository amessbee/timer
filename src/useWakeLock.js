import { useEffect, useState } from "react";

export default function useWakeLock(enabled) {
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (!enabled || !navigator.wakeLock) return;
    let disposed = false;
    let pending = false;
    let lock;
    async function acquire() {
      if (document.hidden || pending || lock) return;
      pending = true;
      try {
        const handle = await navigator.wakeLock.request("screen");
        if (disposed || document.hidden) {
          await handle.release();
          return;
        }
        lock = handle;
        setHeld(true);
        handle.addEventListener("release", () => {
          if (!disposed) {
            lock = null;
            setHeld(false);
          }
        });
      } catch {
        if (!disposed) setHeld(false);
      } finally {
        pending = false;
      }
    }
    acquire();
    document.addEventListener("visibilitychange", acquire);
    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", acquire);
      lock?.release().catch(() => {});
      setHeld(false);
    };
  }, [enabled]);
  return held;
}

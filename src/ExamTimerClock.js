import React, { useEffect, useRef, useState } from "react";
import {
  ArrowsPointingOutIcon, ArrowsPointingInIcon, EyeIcon, EyeSlashIcon,
  MoonIcon, SunIcon, LockClosedIcon, LockOpenIcon, PlayIcon, PauseIcon,
  PencilSquareIcon, AdjustmentsHorizontalIcon, ClockIcon, MegaphoneIcon,
  PlusIcon, XMarkIcon, BookmarkIcon, SparklesIcon, StopIcon, ArrowPathIcon,
} from "@heroicons/react/24/outline";
import useExamTimer, { validGroups, validMinutes } from "./useExamTimer";
import useWakeLock from "./useWakeLock";
import RadialWaveAnimation from "./RadialWaveAnimation";
import VisitorCounter from "./VisitorCounter";
import "./ExamTimer.css";

function legacyDarkMode() {
  try { return localStorage.getItem("theme") === "dark"; }
  catch { return false; }
}

const defaults = {
  title: "Exam Timer", dark: legacyDarkMode(), seconds: true, clock: true, awake: true,
  overtime: false, animations: false, intensity: 10, warnings: [15, 5, 1],
};

function validPreferences(p) {
  return p && typeof p.title === "string" && p.title.trim() &&
    ["dark", "seconds", "clock", "awake", "overtime", "animations"].every(k => typeof p[k] === "boolean") &&
    Number.isInteger(p.intensity) && p.intensity >= 1 && p.intensity <= 100 &&
    Array.isArray(p.warnings) && [0, 3].includes(p.warnings.length) &&
    p.warnings.every((n, i) => validMinutes(n) && (!i || n < p.warnings[i - 1]));
}

function validTemplate(item) {
  return item && typeof item.name === "string" && validPreferences(item.prefs) &&
    validGroups(item.groups) && Number.isSafeInteger(item.left) && item.left > 0;
}

function useSaved(key, fallback, validate) {
  const [value, set] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      return validate(saved) ? saved : fallback;
    }
    catch { return fallback; }
  });
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* memory only */ }
  }, [key, value]);
  return [value, set];
}

function digits(value, seconds = true) {
  const t = seconds ? value : Math.ceil(value / 60) * 60;
  const parts = [Math.floor(t / 3600), Math.floor(t / 60) % 60];
  if (seconds) parts.push(t % 60);
  return parts.map((n) => String(n).padStart(2, "0")).join(":");
}

const wall = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
function ending(time, now) {
  const day = new Date(time);
  return wall.format(day) + (day.toDateString() === new Date(now).toDateString()
    ? " · " + day.toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "");
}

function Tool({ icon: Icon, label, children, ...props }) {
  return <button type="button" aria-label={label} title={label} {...props}>
    {Icon && <Icon aria-hidden="true" />}{children}
  </button>;
}

function Sheet({ title, close, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog.showModal) dialog.showModal();
    else dialog.open = true;
    return () => dialog.close?.();
  }, []);
  return <dialog ref={ref} aria-label={title} onCancel={close}
    onKeyDown={e => { if (e.key === "Escape") { e.preventDefault(); close(); } }}>
    <header><h2>{title}</h2><Tool label="Close" icon={XMarkIcon} onClick={close} /></header>
    {children}
  </dialog>;
}

export default function ExamTimerClock({ durationInMinutes = 90 }) {
  const [prefs, save] = useSaved("exam.preferences", defaults, validPreferences);
  const [templates, store] = useSaved("exam.templates", [], items => Array.isArray(items) && items.every(validTemplate));
  const [message, announce] = useState("");
  const [locked, lock] = useSaved("exam.lock", false, value => typeof value === "boolean");
  const [blank, hide] = useState(false);
  const [quiet, conceal] = useState(false);
  const [panel, show] = useState("");
  const [editing, edit] = useState("");
  const [invalid, error] = useState(false);
  const [full, setFull] = useState(false);
  const [notice, notify] = useState("");
  const pendingEdit = useRef(null);
  const titleRef = useRef(null);
  const timeRef = useRef(null);
  const restoreFocus = useRef(null);
  useEffect(() => {
    if (!editing && restoreFocus.current) {
      restoreFocus.current.current?.focus();
      restoreFocus.current = null;
    }
  }, [editing]);
  const lastTrigger = useRef(null);
  const t = useExamTimer(durationInMinutes, prefs.overtime);
  const awake = useWakeLock(t.isRunning && prefs.awake);
  const { isPaused, isRunning, active, finished, groups, now, deadline } = t;
  const exam = active || finished;
  const left = t.seconds();
  const update = (key, value) => save({ ...prefs, [key]: value });
  const toggle = key => update(key, !prefs[key]);
  const open = name => event => { lastTrigger.current = event.currentTarget; show(name); };
  function close() { show(""); lastTrigger.current?.focus(); }
  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
      notify("");
    } catch { notify("Full screen is unavailable in this browser."); }
  }

  useEffect(() => {
    const sync = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  useEffect(() => {
    conceal(false);
    if (!isRunning || panel) return;
    let timeout;
    const reveal = event => {
      if (event?.key?.toLowerCase() === "h") return;
      clearTimeout(timeout);
      conceal(false);
      timeout = setTimeout(() => {
        if (document.activeElement?.closest(".toolbar, footer")) document.activeElement.blur();
        conceal(true);
      }, 5000);
    };
    reveal();
    const events = ["pointermove", "pointerdown", "keydown", "focusin"];
    events.forEach(name => window.addEventListener(name, reveal));
    return () => {
      clearTimeout(timeout);
      events.forEach(name => window.removeEventListener(name, reveal));
    };
  }, [isRunning, panel, blank, locked]);

  useEffect(() => {
    function shortcut(event) {
      if (panel || editing || event.repeat || event.ctrlKey || event.altKey || event.metaKey ||
          event.target.closest?.("input,textarea,select,[contenteditable]")) return;
      const key = event.key.toLowerCase();
      if (key === "l" && active && !blank) lock(!locked);
      else if (locked) return;
      else if (key === "f") fullscreen();
      else if (key === "h" && isRunning) conceal(v => !v);
      else if (key === " " && !blank && !event.target.closest?.("button,a")) {
        event.preventDefault();
        if (isRunning) t.pauseTimer();
        else t.startTimer();
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  });

  useEffect(() => {
    if (!active) lock(false);
    if (finished) {
      hide(false);
      show(current => current === "Adjust time" ? "" : current);
    }
  }, [active, finished, lock]);

  function editable(field) {
    const title = field === "title";
    const ref = title ? titleRef : timeRef;
    const label = title ? "Edit exam title" : "Edit duration (HH:MM:SS)";
    const value = title ? prefs.title : digits(left, prefs.seconds);
    const style = title ? "heading" : "digits";
    if (editing !== field) {
      const start = () => { pendingEdit.current = field; error(false); edit(field); };
      return <button className={style} ref={ref} aria-label={label + ", " + value}
        title={label} onDoubleClick={start} onClick={start}>
        {value}{title && <PencilSquareIcon aria-hidden="true" />}
      </button>;
    }
    function finish(input, cancel, focus) {
      if (pendingEdit.current !== field) return;
      if (!cancel && title) update("title", input.trim() || prefs.title);
      if (!cancel && !title) {
        if (!/^\d{2}:[0-5]\d:[0-5]\d$/.test(input) || input === "00:00:00") {
          error(true);
          if (focus) timeRef.current?.focus();
          return;
        } else {
          const [h, m, s] = input.split(":").map(Number);
          t.configure(h * 3600 + m * 60 + s);
        }
      }
      error(false);
      pendingEdit.current = null;
      edit("");
      if (focus) restoreFocus.current = ref;
    }
    return <>

      <input ref={ref} autoFocus aria-label={label} aria-invalid={invalid} className={style} maxLength={title ? 70 : 8}
        defaultValue={title ? value : digits(left)} onFocus={e => e.target.select()}
        onBlur={e => finish(e.target.value, false, false)}
        onKeyDown={e => {
          if (["Enter", "Escape"].includes(e.key)) {
            e.preventDefault();
            finish(e.currentTarget.value, e.key === "Escape", true);
          }
        }} />
      {invalid && <span role="alert">Enter a positive duration as HH:MM:SS.</span>}
    </>;
  }

  const severity = seconds => seconds <= 0 ? "urgent" :
    ["", "warning", "late", "urgent"][prefs.warnings.filter(n => seconds <= n * 60).length];
  const display = n => n < 0 && prefs.overtime ? "+" + digits(-n) : digits(Math.max(0, n), prefs.seconds);
  const phase = isPaused ? "Paused" : finished ? "Finished" : isRunning ? "In progress" : "Exam setup";
  const options = [
    ["seconds", "Show seconds"], ["clock", "Show current time"], ["dark", "Dark background"],
    ["awake", "Keep screen awake"], ["overtime", "Count up after expiry"],
    ["animations", "Background animation"],
  ];
  const controls = quiet && isRunning;
  return <main className={["timer", prefs.dark && "dark", exam && "exam", controls && "quiet",
      !prefs.seconds && left >= 0 && "short", (left < 0 || left >= 360000) && "wide"].filter(Boolean).join(" ")}>
    {prefs.animations && !blank && <RadialWaveAnimation animationIntensity={prefs.intensity} />}
    <header className="toolbar" aria-hidden={controls}>
      <div className="brand"><ClockIcon />{phase}</div>
      {locked ? <Tool label="Unlock controls" icon={LockClosedIcon} onClick={() => lock(false)}>Unlock</Tool> :
        <nav aria-label="Display controls">
          {!exam && <Tool disabled={invalid} label="Templates" icon={BookmarkIcon} onClick={open("Templates")}>Templates</Tool>}
          {active && !blank && <Tool label="Lock controls" icon={LockOpenIcon} onClick={() => lock(true)} />}
          <Tool label="Announcement" icon={MegaphoneIcon} onClick={open("Announcement")} />
          <Tool label="Toggle seconds" aria-pressed={prefs.seconds} onClick={() => toggle("seconds")}>:59</Tool>
          <Tool label="Switch theme" icon={prefs.dark ? SunIcon : MoonIcon} onClick={() => toggle("dark")} />
          <Tool label="Hide timer" aria-pressed={blank} icon={blank ? EyeSlashIcon : EyeIcon} onClick={() => hide(!blank)} />
          <Tool label="Animation settings" icon={SparklesIcon} onClick={open("Animation")} />
          <Tool label="Display settings" icon={AdjustmentsHorizontalIcon} onClick={open("Settings")} />
          <Tool label="Toggle fullscreen" aria-pressed={full} icon={full ? ArrowsPointingInIcon : ArrowsPointingOutIcon}
            onClick={fullscreen} />
        </nav>}
    </header>
    <div className="timer-notices">
      {notice && <p role="alert">{notice}</p>}
      {t.saveFailed ? <p role="alert">Cannot save this exam. Keep this tab open.</p> :
        t.recoveryFailed && <p role="alert">Saved exam could not be restored. Check the duration before starting.</p>}
    </div>
    {!blank && <>
      <section className="stage">
        <h1>{exam ? prefs.title : editable("title")}</h1>
        {exam && <div className="phase" role="status">
          {isPaused && "Paused · "}{left <= 0 ? (groups.length ? "Standard time ended" : "Time's up!") :
            "Time remaining"}
          {finished && groups.length > 0 && " · All finished"}
        </div>}
        {exam ? <div className={"digits " + severity(left)}>{display(left)}</div> : editable("time")}
        {!exam && <div className="presets">
          {[15,30,60,90,100,120,150,180].map(n =>
            <button key={n} aria-pressed={left === n * 60} onClick={() => { pendingEdit.current = null; edit(""); error(false); t.configure(n * 60); }}>{n} min</button>)}
        </div>}
        {exam && <div className="times">
          {prefs.clock && <span>Now <strong>{wall.format(now)}</strong></span>}
          {deadline && !isPaused && <span>{left > 0 ? "Ends" : "Ended"} <strong>{ending(deadline, now)}</strong></span>}
        </div>}
        {groups.length > 0 && <div className="groups">{groups.map(n =>
          <div key={n}><span>+{n} min</span> <strong className={exam ? severity(t.seconds(n)) : ""}>
            {display(t.seconds(n))}</strong>
            {exam && deadline && !isPaused && <span>{ending(deadline + n * 60000, now)}</span>}
          </div>)}</div>}
        {message && <p className="announcement" aria-live="polite">{message}</p>}
      </section>
      {!locked && <footer aria-hidden={controls}>
        <div className="actions">
          {!exam && <Tool disabled={invalid} label="Extra time groups" icon={PlusIcon} onClick={open("Extra time")}>Extra time</Tool>}
          {isRunning ? <Tool label="Pause" icon={PauseIcon} className="primary" onClick={t.pauseTimer}>Pause</Tool> :
            <Tool disabled={invalid} label={isPaused ? "Resume" : "Start"} icon={PlayIcon} className="primary" onClick={t.startTimer}>
              {isPaused ? "Resume" : finished ? "Restart" : "Start exam"}</Tool>}
          {finished && <button disabled>Pause</button>}
          {active && <Tool label="Stop" icon={StopIcon} onClick={() => t.resetTimer("Stopping")} />}
          {exam && <Tool label="Reset" icon={ArrowPathIcon} onClick={() => t.resetTimer("Resetting")}>Reset</Tool>}
          {!finished && <>
            {active && <button onClick={() => t.adjust(1)}>+1</button>}
            <Tool disabled={invalid} label="Add five minutes" onClick={() => t.adjust(5)}>+5 min</Tool>
            {active && <button onClick={() => t.adjust(10)}>+10</button>}
            <button disabled={invalid} onClick={open("Adjust time")}>Adjust</button>
          </>}
        </div>
        <small>{isRunning && prefs.awake && (awake ? "Screen awake · " : "Wake lock unavailable · ")}
          {exam ? "Space  Pause / resume     F  Full screen     H  Controls     L  Lock" :
            "Select the title or time to edit     ·     Space to start     ·     F for full screen"}</small>
      </footer>}
      {exam && <div className="track" role="progressbar" aria-label="Standard time remaining"
        aria-valuenow={Math.round(t.progress * 100)}><div className={severity(left)} style={{ width: t.progress * 100 + "%" }} /></div>}
    </>}
    {panel && <Sheet title={panel} close={close}>
      {panel === "Settings" && <>
        {options.map(([key, label]) => <label key={key}>{label}
          <input type="checkbox" checked={prefs[key]} onChange={() => toggle(key)} /></label>)}
        <form onSubmit={e => {
          e.preventDefault();
          const values = new FormData(e.currentTarget);
          const warnings = values.has("enabled") ? values.getAll("warning").map(Number) : [];
          if (warnings.some((n,i) => !validMinutes(n) || (i && n >= warnings[i-1]))) {
            window.alert("Use three decreasing whole minutes, for example 15, 5, 1."); return;
          }
          update("warnings", warnings); close();
        }}>
          <label>Color warnings (minutes)<input type="checkbox" name="enabled" defaultChecked={!!prefs.warnings.length} /></label>
          <div className="row">{(prefs.warnings.length ? prefs.warnings : defaults.warnings).map((n,i) =>
            <input key={i} aria-label={["Amber","Orange","Red"][i]} type="number" min="1" max="1440" name="warning" defaultValue={n} />)}</div>
          <button className="primary">Save warnings</button>
        </form>
      </>}
      {panel === "Animation" && <>
        <label>Background animation<input type="checkbox" checked={prefs.animations} onChange={() => toggle("animations")} /></label>
        <label>Intensity {prefs.intensity}%<input type="range" min="1" max="100" value={prefs.intensity}
          onChange={e => update("intensity", Number(e.target.value))} /></label>
      </>}
      {panel === "Announcement" && <form onSubmit={e => {
        e.preventDefault(); announce(e.currentTarget.elements.message.value.trim()); close();
      }}>
        <textarea name="message" aria-label="Message" placeholder="Please write your roll number" maxLength="160" defaultValue={message} />
        <div className="row"><button className="primary">Display message</button>
          <button type="button" onClick={() => { announce(""); close(); }}>Clear</button></div>
      </form>}
      {panel === "Adjust time" && <form onSubmit={e => {
        e.preventDefault(); t.adjust(Number(e.currentTarget.elements.minutes.value)); close();
      }}>
        <p>Enter whole minutes. Use a minus sign to shorten all timers.</p>
        <input aria-label="Minutes" name="minutes" type="number" required min="-1440" max="1440" defaultValue="5" />
        <button className="primary">Apply adjustment</button>
      </form>}
      {panel === "Extra time" && <>
        <p>Each group starts with the main exam and gets the extra minutes shown. Pause and adjustments apply to everyone.</p>
        {groups.map(n => <div key={n} className="row">+{n} min
          <button onClick={() => t.configure(left, "", groups.filter(m => m !== n))}>Remove</button></div>)}
        {groups.length < 4 && <form onSubmit={e => {
          e.preventDefault();
          const n = Number(e.currentTarget.elements.minutes.value);
          if (!groups.includes(n)) t.configure(left, "", [...groups,n].sort((a,b) => a-b));
          close();
        }}>
          <input type="number" aria-label="Extra minutes" name="minutes" min="1" max="1440" required defaultValue="30" />
          <button className="primary">Add group</button>
        </form>}
      </>}
      {panel === "Templates" && <>
        <form onSubmit={e => {
          e.preventDefault();
          const name = e.currentTarget.elements.template.value.trim();
          if (!name || (templates.some(x => x.name === name) && !window.confirm("Replace this template?"))) return;
          store([...templates.filter(x => x.name !== name), { name, prefs, groups, left }]); close();
        }}>
          <input name="template" aria-label="Template name" required maxLength="60" defaultValue={prefs.title} />
          <button className="primary">Save current setup</button>
        </form>
        {templates.map(item => <div className="row" key={item.name}>
          <button onClick={() => { save(item.prefs); t.configure(item.left, "", item.groups); announce(""); close(); }}>
            {item.name} · {digits(item.left)}</button>
          <button onClick={() => { if (window.confirm("Delete this template?")) store(templates.filter(x => x !== item)); }}>Delete</button>
        </div>)}
      </>}
    </Sheet>}
    <VisitorCounter />
  </main>;
}

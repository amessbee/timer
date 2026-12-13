import React, { useState, useEffect, useRef } from "react";
import {
  SunIcon,
  MoonIcon,
  PlayIcon,
  PauseIcon,
  PlusCircleIcon,
  ArrowsPointingOutIcon,
  ArrowsPointingInIcon,
  EyeIcon,
  EyeSlashIcon,
  SpeakerWaveIcon,
} from "@heroicons/react/24/solid";
import useExamTimer from "./useExamTimer";
import RadialWaveAnimation from "./RadialWaveAnimation";
import VisitorCounter from "./VisitorCounter";

const ExamTimerClock = ({ durationInMinutes = 60 }) => {
  const { isRunning, isPaused, timeRemaining, configure, startTimer,
    pauseTimer, resetTimer, addFiveMinutes } = useExamTimer(durationInMinutes);
  const [heading, setHeading] = useState("Exam Timer");
  const [editor, setEditor] = useState(null);
  const titleButton = useRef(null);
  const timeButton = useRef(null);
  const animationButton = useRef(null);
  const returnFocus = useRef(null);

  useEffect(() => {
    if (!editor && returnFocus.current) {
      returnFocus.current.current?.focus();
      returnFocus.current = null;
    }
  }, [editor]);

  const [theme, setTheme] = useState(
    () => localStorage.getItem("theme") || "light",
  );
  const [animationsEnabled, setAnimationsEnabled] = useState(true);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [isHidden, setIsHidden] = useState(false);
  const [animationIntensity, setAnimationIntensity] = useState(10); // 0-100 scale
  const [showSeconds, setShowSeconds] = useState(true);

  // Animation control popup state
  const [showAnimationControls, setShowAnimationControls] = useState(false);
  const animationControlsRef = useRef(null);
  // Preset durations in minutes
  const presetDurations = [15, 30, 60, 90, 100, 120, 150, 180];

  const toggleTheme = () => {
    const newTheme = theme === "light" ? "dark" : "light";
    setTheme(newTheme);
    localStorage.setItem("theme", newTheme);
  };

  const toggleFullScreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen();
    } else if (document.exitFullscreen) {
      document.exitFullscreen();
    }
  };

  const toggleVisibility = () => {
    setIsHidden((prev) => !prev);
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        animationControlsRef.current &&
        !animationControlsRef.current.contains(event.target) &&
        !animationButton.current?.contains(event.target)
      ) {
        setShowAnimationControls(false);
      }
    };
    const onFullScreenChange = () => {
      setIsFullScreen(!!document.fullscreenElement);
    };

    // Add event listener
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("fullscreenchange", onFullScreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", onFullScreenChange);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  useEffect(() => {
    document.body.className =
      theme === "dark" ? "bg-gray-900 text-white" : "bg-gray-100 text-black";
  }, [theme]);

  const formatTime = (seconds, full = showSeconds) => {
    if (!full) seconds = Math.ceil(seconds / 60) * 60;
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remainingSeconds = seconds % 60;
    if (full) {
      return `${hours.toString().padStart(2, "0")}:${minutes
        .toString()
        .padStart(2, "0")}:${remainingSeconds.toString().padStart(2, "0")}`;
    } else {
      return `${hours.toString().padStart(2, "0")}:${minutes
        .toString()
        .padStart(2, "0")}`;
    }
  };

  function editField(field) {
    const title = field === "title";
    const label = title ? "Edit exam title" : "Edit duration (HH:MM:SS)";
    const display = title ? heading : formatTime(timeRemaining);
    const ref = title ? titleButton : timeButton;
    const style = title ? "text-5xl font-bold mb-8" :
      "text-[8rem] sm:text-[10rem] md:text-[12rem] font-mono p-8 rounded-lg shadow-lg";
    if (editor?.field !== field) {
      const open = () => {
        const value = title ? heading : formatTime(timeRemaining, true);
        setEditor({ field, value, initial: value });
      };
      return (
        <button ref={ref} className={style} aria-label={label + ", " + display}
          title={label} onDoubleClick={open}
          onClick={(event) => { if (event.detail === 0) open(); }}>
          {display}
        </button>
      );
    }
    const close = (save, focus) => {
      if (save && title) setHeading(editor.value.trim() || heading);
      if (save && !title) {
        if (!/^\d{2}:[0-5]\d:[0-5]\d$/.test(editor.value) || editor.value === "00:00:00") {
          if (focus) {
            setEditor({ ...editor, error: true });
            return;
          }
        } else if (editor.value !== editor.initial) {
          const [h, m, sec] = editor.value.split(":").map(Number);
          configure(h * 3600 + m * 60 + sec);
        }
      }
      if (focus) returnFocus.current = ref;
      setEditor(null);
    };
    return (
      <>
        <input autoFocus aria-label={label} value={editor.value}
          className={style + " max-w-full bg-transparent text-center"}
          onFocus={(event) => event.target.select()}
          onChange={(event) => setEditor({ ...editor, value: event.target.value, error: false })}
          onBlur={() => close(true, false)}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === "Escape") {
              event.preventDefault();
              close(event.key === "Enter", true);
            }
          }} />
        {editor.error && <span role="alert">Enter a positive duration as HH:MM:SS.</span>}
      </>
    );
  }

  // Custom icons for seconds toggle
  const SecondsIcon = ({ className }) => (
    <svg
      viewBox="0 0 34 34"
      fill="none"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect
        x="2"
        y="2"
        width="32"
        height="32"
        rx="6"
        fill="#fff"
        stroke="#2563eb"
        strokeWidth="2"
      />
      <text x="4" y="22" fontFamily="monospace" fontSize="14" fill="#2563eb">
        :59
      </text>
    </svg>
  );
  const SecondsOffIcon = ({ className }) => (
    <svg
      viewBox="0 0 34 34"
      fill="none"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect
        x="2"
        y="2"
        width="32"
        height="32"
        rx="6"
        fill="#f3f4f6"
        stroke="#6b7280"
        strokeWidth="2"
      />
      <text x="4" y="22" fontFamily="monospace" fontSize="14" fill="#6b7280">
        :59
      </text>
      <line
        x1="6"
        y1="26"
        x2="26"
        y2="6"
        stroke="#ef4444"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );

  return (
    <div
      className={`flex flex-col items-center justify-center h-screen transition-colors duration-1000 ${theme === "dark" ? "bg-gray-900 text-white" : "bg-gray-100 text-black"}`}
    >
      {animationsEnabled && (
        <RadialWaveAnimation animationIntensity={animationIntensity} />
      )}

      <div className="absolute top-4 right-4 flex flex-col items-center">
        {/* Previous icons */}
        <button aria-label="Switch theme" aria-pressed={theme === "dark"} onClick={toggleTheme}>
          {theme === "light" ? (
            <MoonIcon className="w-8 h-8 text-gray-800 hover:text-gray-600" />
          ) : (
            <SunIcon className="w-8 h-8 text-yellow-400 hover:text-yellow-200" />
          )}
        </button>

        {/* Toggle seconds display */}
        <div className="mt-4">
          <button aria-label="Toggle seconds" aria-pressed={showSeconds}
            onClick={() => setShowSeconds((prev) => !prev)}
            className={`w-8 h-8 hover:text-gray-600 transition`}
            title={showSeconds ? "Hide Seconds" : "Show Seconds"}
          >
            {showSeconds ? (
              <SecondsIcon className="w-6 h-6" />
            ) : (
              <SecondsOffIcon className="w-6 h-6" />
            )}
          </button>
        </div>

        {/* Animation controls with popup */}
        <div className="relative mt-4">
          <button aria-label="Animation settings" ref={animationButton} aria-expanded={showAnimationControls}
            onClick={() => setShowAnimationControls(!showAnimationControls)}
            // onMouseEnter={() => setShowAnimationControls(true)}
            className="relative"
          >
            {animationsEnabled ? (
              <PauseIcon className="w-8 h-8 text-red-500 hover:text-red-400" />
            ) : (
              <PlayIcon className="w-8 h-8 text-green-500 hover:text-green-400" />
            )}
          </button>

          {/* Animation Controls Popup */}
          {showAnimationControls && (
            <div
              ref={animationControlsRef}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  setShowAnimationControls(false);
                  animationButton.current.focus();
                }
              }}
              className={`absolute right-10 top-0 p-4 rounded-lg shadow-lg z-50 w-64
                ${theme === "dark" ? "bg-gray-800" : "bg-white"}`}
            >
              <div className="flex items-center justify-between mb-4">
                <SpeakerWaveIcon className="w-6 h-6" />
                <span className="ml-2">Animation Intensity</span>
              </div>

              <div className="flex items-center space-x-2">
                <input
                  type="range" aria-label="Animation intensity"
                  min="0"
                  max="100"
                  value={animationIntensity}
                  onChange={(e) =>
                    setAnimationIntensity(Number(e.target.value))
                  }
                  className={`w-full h-2 rounded-lg appearance-none cursor-pointer
                    ${theme === "dark" ? "bg-gray-600" : "bg-gray-200"}
                    [&::-webkit-slider-thumb]:appearance-none
                    [&::-webkit-slider-thumb]:w-4
                    [&::-webkit-slider-thumb]:h-4
                    [&::-webkit-slider-thumb]:rounded-full
                    [&::-webkit-slider-thumb]:bg-blue-500
                    [&::-webkit-slider-thumb]:cursor-pointer
                    [&::-moz-range-thumb]:w-4
                    [&::-moz-range-thumb]:h-4
                    [&::-moz-range-thumb]:rounded-full
                    [&::-moz-range-thumb]:bg-blue-500
                    [&::-moz-range-thumb]:cursor-pointer`}
                />
                <span className="w-8 text-center">{animationIntensity}%</span>
              </div>

              <div className="flex justify-between mt-4">
                <button
                  onClick={() => setAnimationsEnabled(!animationsEnabled)}
                  className={`px-3 py-1 rounded ${
                    animationsEnabled
                      ? "bg-red-500 hover:bg-red-600"
                      : "bg-green-500 hover:bg-green-600"
                  } text-white`}
                >
                  {animationsEnabled ? "Disable" : "Enable"}
                </button>
                <button
                  onClick={() => setAnimationIntensity(50)}
                  className="px-3 py-1 rounded bg-gray-500 hover:bg-gray-600 text-white"
                >
                  Reset
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Rest of the icons */}
        <button aria-label="Add five minutes"  onClick={addFiveMinutes} className="mt-4">
          <PlusCircleIcon className="w-8 h-8 text-blue-500 hover:text-blue-400" />
        </button>

        <button aria-label="Toggle fullscreen" aria-pressed={isFullScreen} onClick={toggleFullScreen} className="mt-4">
          {isFullScreen ? (
            <ArrowsPointingInIcon
              className={`w-8 h-8 cursor-pointer ${theme === "dark" ? "text-gray-200 hover:text-gray-400" : "text-gray-800 hover:text-gray-600"}`}
            />
          ) : (
            <ArrowsPointingOutIcon
              className={`w-8 h-8 cursor-pointer ${theme === "dark" ? "text-gray-200 hover:text-gray-400" : "text-gray-800 hover:text-gray-600"}`}
            />
          )}
        </button>

        <button aria-label="Hide timer" aria-pressed={isHidden} onClick={toggleVisibility} className="mt-4">
          {isHidden ? (
            <EyeSlashIcon className="w-8 h-8 text-red-500 hover:text-red-400 cursor-pointer" />
          ) : (
            <EyeIcon className="w-8 h-8 text-green-500 hover:text-green-400 cursor-pointer" />
          )}
        </button>
      </div>

      {!isHidden && (
        <>
          <h1>{editField("title")}</h1>

          {/* Preset Duration Buttons */}
          <div className="flex flex-wrap justify-center gap-2 mb-8 max-w-4xl px-4">
            {presetDurations.map((duration) => (
              <button
                key={duration}
                onClick={() => configure(duration * 60)}
                className={`px-4 py-2 rounded-lg text-white transition-colors
                  ${
                    timeRemaining === duration * 60
                      ? "bg-blue-600 ring-2 ring-blue-400"
                      : "bg-blue-500 hover:bg-blue-600"
                  }
                  ${isRunning || isPaused ? "opacity-50" : "opacity-100"}
                `}
              >
                {duration} min
              </button>
            ))}
          </div>

          {editField("time")}
          <div role="status">
            {timeRemaining === 0 && (
              <p className="mt-8 text-4xl font-bold text-red-600">Time's up!</p>
            )}
          </div>

          <div className="mt-8 flex flex-wrap justify-center gap-4">
            <button
              onClick={startTimer}
              disabled={isRunning}
              className={`px-6 py-3 text-white rounded-lg shadow ${
                isRunning
                  ? "bg-gray-500 cursor-not-allowed"
                  : "bg-green-500 hover:bg-green-600"
              }`}
            >
              {isPaused ? "Resume" : "Start"}
            </button>
            <button
              onClick={pauseTimer}
              disabled={!isRunning}
              className={`px-6 py-3 text-white rounded-lg shadow ${
                !isRunning
                  ? "bg-gray-500 cursor-not-allowed"
                  : "bg-yellow-500 hover:bg-yellow-600"
              }`}
            >
              Pause
            </button>
            <button
              onClick={() => resetTimer("Stopping")}
              disabled={!isRunning && !isPaused}
              className={`px-6 py-3 text-white rounded-lg shadow ${
                !isRunning && !isPaused
                  ? "bg-gray-500 cursor-not-allowed"
                  : "bg-red-500 hover:bg-red-600"
              }`}
            >
              Stop
            </button>
            <button
              onClick={() => resetTimer("Resetting")}
              className="px-6 py-3 bg-blue-500 text-white rounded-lg shadow hover:bg-blue-600"
            >
              Reset
            </button>
          </div>
        </>
      )}

      <a
        href="https://github.com/amessbee/timer"
        target="_blank"
        rel="noopener noreferrer"
        className="signature absolute bottom-4 right-6 text-xs text-gray-500 z-20"
      >
        amessbee/timer
      </a>
      <VisitorCounter />
    </div>
  );
};

export default ExamTimerClock;

import { Action, ActionPanel, Detail, Form, Toast, showToast, environment } from "@raycast/api";
import { useEffect, useMemo, useRef, useState } from "react";
import * as path from "path";
import { playAlarmSound } from "./utils/windowsAudio";

type Mode = "form" | "countdown" | "done";

const PRESET_MINUTES = [1, 5, 10, 15, 20, 25, 30, 45, 60];

export default function Command() {
  const [mode, setMode] = useState<Mode>("form");
  const [durationSeconds, setDurationSeconds] = useState<number>(0);
  const [timeLeft, setTimeLeft] = useState<number>(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (mode !== "countdown") return;
    if (intervalRef.current) clearInterval(intervalRef.current);

    intervalRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(intervalRef.current as ReturnType<typeof setInterval>);
          intervalRef.current = null;
          setMode("done");
          // Kick off alarm and toast after state change
          (async () => {
            await playAlarmSound();
            await showToast({ style: Toast.Style.Success, title: "⏰ Time's up!" });
          })();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      intervalRef.current = null;
    };
  }, [mode]);

  const formattedTimeLeft = useMemo(() => formatSeconds(timeLeft), [timeLeft]);
  const progress = useMemo(() => (durationSeconds > 0 ? (durationSeconds - timeLeft) / durationSeconds : 0), [durationSeconds, timeLeft]);

  if (mode === "form") {
    return <TimerForm onStart={(seconds) => {
      setDurationSeconds(seconds);
      setTimeLeft(seconds);
      setMode("countdown");
    }} />;
  }

  if (mode === "countdown") {
    return (
      <Detail
        markdown={`# ⏳ ${formattedTimeLeft}\n\nCountdown running...`}
        metadata={<Detail.Metadata>
          <Detail.Metadata.Label title="Total" text={formatSeconds(durationSeconds)} />
          <Detail.Metadata.Label title="Remaining" text={formattedTimeLeft} />
          <Detail.Metadata.Progress title="Progress" progress={progress} />
        </Detail.Metadata>}
        actions={<ActionPanel>
          <Action title="Reset" onAction={() => {
            if (intervalRef.current) clearInterval(intervalRef.current);
            intervalRef.current = null;
            setMode("form");
          }} />
        </ActionPanel>}
      />
    );
  }

  // done
  const alarmAssetPath = path.join(environment.assetsPath, "alarm.wav");
  return (
    <Detail
      markdown={`# ⏰ Time's up!\n\nYour timer has finished.\n\nIf you didn't hear a sound, add a WAV file at:\n\n- ${alarmAssetPath}`}
      actions={<ActionPanel>
        <Action title="Start Another Timer" onAction={() => setMode("form")} />
      </ActionPanel>}
    />
  );
}

function TimerForm(props: { onStart: (seconds: number) => void }) {
  const [preset, setPreset] = useState<string>(String(PRESET_MINUTES[4])); // default 20
  const [customMinutes, setCustomMinutes] = useState<string>("");
  const [customSeconds, setCustomSeconds] = useState<string>("");

  function handleSubmit() {
    const minutesNum = parseInt(customMinutes, 10);
    const secondsNum = parseInt(customSeconds, 10);
    const hasCustom = !Number.isNaN(minutesNum) || !Number.isNaN(secondsNum);

    let totalSeconds = 0;
    if (hasCustom) {
      const m = Number.isNaN(minutesNum) ? 0 : Math.max(0, minutesNum);
      const s = Number.isNaN(secondsNum) ? 0 : Math.max(0, Math.min(59, secondsNum));
      totalSeconds = m * 60 + s;
    } else {
      totalSeconds = Number.parseInt(preset, 10) * 60;
    }

    if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) {
      showToast({ style: Toast.Style.Failure, title: "Please enter a valid duration" });
      return;
    }

    props.onStart(totalSeconds);
  }

  return (
    <Form
      actions={<ActionPanel>
        <Action.SubmitForm title="Start Timer" onSubmit={handleSubmit} />
      </ActionPanel>}
    >
      <Form.Description text="Choose a preset or enter a custom duration" />
      <Form.Dropdown id="preset" title="Preset Minutes" value={preset} onChange={setPreset}>
        {PRESET_MINUTES.map((m) => (
          <Form.Dropdown.Item key={m} value={String(m)} title={`${m} minutes`} />
        ))}
      </Form.Dropdown>
      <Form.Separator />
      <Form.TextField id="minutes" title="Custom Minutes" placeholder="e.g. 0, 5, 25" value={customMinutes} onChange={setCustomMinutes} />
      <Form.TextField id="seconds" title="Custom Seconds" placeholder="0-59" value={customSeconds} onChange={setCustomSeconds} />
    </Form>
  );
}

function formatSeconds(total: number): string {
  const m = Math.floor(total / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return `${mm}:${ss}`;
}



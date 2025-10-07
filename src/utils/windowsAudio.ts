import { environment } from "@raycast/api";
import * as fs from "fs";
import * as path from "path";
import { spawn } from "child_process";

export async function playAlarmSound(): Promise<void> {
  if (process.platform !== "win32") {
    return; // Only implemented for Windows
  }

  const alarmFilePath = path.join(environment.assetsPath, "alarm.wav");
  const hasAlarmFile = fs.existsSync(alarmFilePath);

  return new Promise((resolve) => {
    const psCommand = hasAlarmFile
      ? // Play bundled WAV synchronously so we wait until at least one loop finishes
        `
        $path = '${alarmFilePath.replace(/'/g, "''")}';
        $sp = New-Object System.Media.SoundPlayer;
        $sp.SoundLocation = $path;
        $sp.Load();
        # Play it twice to be noticeable
        1..2 | ForEach-Object { $sp.PlaySync() }
        `
      : // Fallback: console beeps if no WAV present
        `
        1..5 | ForEach-Object { [console]::Beep(1000, 500); Start-Sleep -Milliseconds 150 }
        `;

    const child = spawn("powershell.exe", [
      "-NoLogo",
      "-NoProfile",
      "-NonInteractive",
      "-ExecutionPolicy",
      "Bypass",
      "-Command",
      psCommand,
    ], { windowsHide: true });

    child.on("exit", () => resolve());
    child.on("error", () => resolve());
  });
}



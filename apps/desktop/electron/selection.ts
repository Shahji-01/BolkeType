import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';

// Request only a selection from a focused, non-password control. No simulated copy or clipboard changes.
export async function readSelection(pid: number, signal: AbortSignal) {
  if (!Number.isSafeInteger(pid) || pid <= 0 || pid === process.pid) return '';
  const script = `
 $ErrorActionPreference='Stop'
 [Console]::OutputEncoding=New-Object System.Text.UTF8Encoding($false)
 Add-Type -AssemblyName UIAutomationClient
 $element=[System.Windows.Automation.AutomationElement]::FocusedElement
 if(!$element -or $element.Current.IsPassword -or $element.Current.ProcessId -ne [int]$env:BYTE_SELECTION_PID){exit 0}
 $pattern=$element.GetCurrentPattern([System.Windows.Automation.TextPattern]::Pattern)
 foreach($range in $pattern.GetSelection()){[Console]::Write($range.GetText(10000));break}
 `;
  try {
    const { stdout } = await promisify(execFile)(
      path.join(
        process.env.SystemRoot || 'C:\\Windows',
        'System32',
        'WindowsPowerShell',
        'v1.0',
        'powershell.exe',
      ),
      ['-NoProfile', '-NonInteractive', '-Command', script],
      { signal, windowsHide: true, timeout: 6000, env: { ...process.env, BYTE_SELECTION_PID: String(pid) } },
    );
    return stdout.trim();
  } catch {
    return '';
  }
}

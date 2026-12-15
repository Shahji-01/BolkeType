import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';

// Request only a selection from a focused, non-password control. No simulated copy or clipboard changes.
export async function readSelection(pid: number, signal: AbortSignal, nearby = false) {
  if (!Number.isSafeInteger(pid) || pid <= 0 || pid === process.pid) return '';
  const script = `
 $ErrorActionPreference='Stop'
 [Console]::OutputEncoding=New-Object System.Text.UTF8Encoding($false)
 Add-Type -AssemblyName UIAutomationClient
 $element=[System.Windows.Automation.AutomationElement]::FocusedElement
 if(!$element -or $element.Current.IsPassword -or $element.Current.ProcessId -ne [int]$env:BYTE_SELECTION_PID){exit 0}
 $pattern=$element.GetCurrentPattern([System.Windows.Automation.TextPattern]::Pattern)
 foreach($range in $pattern.GetSelection()){
 if($env:BYTE_NEARBY -eq 'yes'){
   if($range.GetText(1).Length){exit 0}
   [void]$range.MoveEndpointByUnit([System.Windows.Automation.Text.TextPatternRangeEndpoint]::Start,[System.Windows.Automation.Text.TextUnit]::Character,-300)
   [void]$range.MoveEndpointByUnit([System.Windows.Automation.Text.TextPatternRangeEndpoint]::End,[System.Windows.Automation.Text.TextUnit]::Character,100)
   [Console]::Write($range.GetText(400))
 }else{[Console]::Write($range.GetText(10001))}
 break
 }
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
      {
        signal,
        windowsHide: true,
        timeout: 6000,
        env: { ...process.env, BYTE_NEARBY: nearby ? 'yes' : 'no', BYTE_SELECTION_PID: String(pid) },
      },
    );
    return stdout.length > 10000 ? '' : stdout;
  } catch {
    return '';
  }
}
export async function selectPrevious(pid: number, text: string) {
  if (!text || text.length > 2000 || pid === process.pid) return false;
  const script = `
 $ErrorActionPreference='Stop'
 Add-Type -AssemblyName UIAutomationClient
 $e=[System.Windows.Automation.AutomationElement]::FocusedElement
 if(!$e -or $e.Current.IsPassword -or $e.Current.ProcessId -ne [int]$env:BYTE_SELECTION_PID){exit 1}
 $p=$e.GetCurrentPattern([System.Windows.Automation.TextPattern]::Pattern)
 $ranges=$p.GetSelection()
 if($ranges.Length -ne 1){exit 2}
 $r=$ranges[0]
 if($r.GetText(-1).Length){exit 3}
 [void]$r.MoveEndpointByUnit([System.Windows.Automation.Text.TextPatternRangeEndpoint]::Start,[System.Windows.Automation.Text.TextUnit]::Character,-([int]$env:BYTE_PREVIOUS.Length))
 if(![string]::Equals($r.GetText(-1),$env:BYTE_PREVIOUS,[StringComparison]::Ordinal)){exit 4}
 $r.Select()
 Start-Sleep -Milliseconds 100
 if(![string]::Equals($p.GetSelection()[0].GetText(-1),$env:BYTE_PREVIOUS,[StringComparison]::Ordinal)){exit 5}
 `;
  try {
    await promisify(execFile)(
      path.join(
        process.env.SystemRoot || 'C:\\Windows',
        'System32',
        'WindowsPowerShell',
        'v1.0',
        'powershell.exe',
      ),
      ['-NoProfile', '-NonInteractive', '-Command', script],
      {
        timeout: 4500,
        windowsHide: true,
        env: { ...process.env, BYTE_SELECTION_PID: String(pid), BYTE_PREVIOUS: text },
      },
    );
    return true;
  } catch {
    return false;
  }
}

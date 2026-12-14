import { spawn } from 'node:child_process';
import path from 'node:path';
import type { MessageDraft } from '../../../packages/shared/contracts';
import { address } from './intents';

// Called only after a native review of this exact draft. Never retry a send.
export async function sendBusiness(d: MessageDraft, id: string, version: string, key: string) {
  const response = await fetch('https://graph.facebook.com/' + version + '/' + id + '/messages', {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(20000),
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: address(d),
      type: 'text',
      text: { preview_url: false, body: d.body },
    }),
  });
  if (!response.ok)
    throw Error('WhatsApp rejected the request. Check your business account and messaging permissions.');
  const result = (await response.json()) as { messages?: { id: string }[] };
  if (!result.messages?.[0]?.id)
    throw Error('WhatsApp did not confirm submission. Check the conversation before retrying.');
}
export function sendOutlook(d: MessageDraft) {
  const exe = path.join(
    process.env.SystemRoot || 'C:\\Windows',
    'System32',
    'WindowsPowerShell',
    'v1.0',
    'powershell.exe',
  );
  const script = `
 $ErrorActionPreference='Stop'
 [Console]::InputEncoding=[Text.Encoding]::UTF8
 $d=ConvertFrom-Json -InputObject ([Console]::In.ReadToEnd())
 $client=New-Object -ComObject Outlook.Application
 $mail=$client.CreateItem(0)
 $mail.To=$d.to
 $mail.Subject=$d.subject
 $mail.Body=$d.body
 if(!$mail.Recipients.ResolveAll() -or $mail.Recipients.Count -ne 1){throw 'Unresolved recipient'}
 $entry=$mail.Recipients.Item(1).AddressEntry
 $smtp=$entry.Address
 if($entry.Type -eq 'EX'){$smtp=$entry.GetExchangeUser().PrimarySmtpAddress}
 if($smtp -ne $d.to){throw 'Recipient mismatch'}
 $mail.Send()
 `;
  return new Promise<void>((resolve, reject) => {
    const proc = spawn(exe, ['-NoProfile', '-NoLogo', '-NonInteractive', '-Command', script], {
      windowsHide: true,
      timeout: 60000,
      stdio: ['pipe', 'ignore', 'ignore'],
    });
    const fail = () =>
      reject(
        Error('Classic Outlook did not confirm submission. Check Sent Items and Outbox before retrying.'),
      );
    proc.stdin.on('error', fail);
    proc.on('error', fail);
    proc.on('close', (code) => (code === 0 ? resolve() : fail()));
    proc.stdin.end(JSON.stringify(d), 'utf8');
  });
}

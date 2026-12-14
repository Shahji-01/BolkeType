## Why
A failed recording can obstruct the destination app. A user also needs to record only while holding a button or shortcut.

## What Changes
- Give the popup a direct dismissal action and a timeout for errors.
- Offer a separate configurable push-to-talk shortcut and a held control on Home alongside the existing toggle.

## Capabilities
### New Capabilities
- `hold-dictation` covers press and release, cancellation and overlay dismissal.

### Modified Capabilities
None.

## Impact
Electron, the existing private Windows service, saved settings, desktop tests and user documentation.

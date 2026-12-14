## Context
Byte should be useful offline without giving model output control of desktop tools.

## Goals / Non-Goals
Route chat and actions separately from dictation. Support a fixed action set. Leave arbitrary command execution out of scope.

## Decisions
Keep four exchanges in memory for model context. Restrict actions to recognized commands. Use editable drafts, validated recipients and a native confirmation with Cancel selected for every send. Reuse the vault for the optional WhatsApp token. Use local Windows speech synthesis.

## Risks / Trade-offs
OS voices and app integrations depend on installed software. Model answers require an explicit model choice. A receipt from a delivery adapter does not prove delivery.

## Context
A lightweight always-on-top window must leave the target editor focused during recording.

## Goals / Non-Goals
Use the approved Byte design without a continuous 3D renderer. Keep all speech processing in the existing pipeline.

## Decisions
Composite a transparent shell with a programmable pixel display. Only send state and meter data to the companion. Use a movement threshold and short hold delay to distinguish drag, double-click and voice input.

## Risks / Trade-offs
A non-focusable window needs explicit pointer capture. Stop abandoned holds on hide, lock or renderer loss. Clamp saved positions to available displays.

---
name: code-comment-discipline
description: Hard comment rule for every code edit. Use whenever writing or changing code, in any language, so every important block, function, variable and non-obvious line carries a short accurate comment.
---

# Code comment discipline

Applies to **every** code change, no exceptions.

## The rule
Put a short comment above every important block, function, variable and non-obvious line saying **what it does and why**, precisely. A reader should understand the code without reading all of it.

## Do
- One line where one line is enough; say the *why* (constraint, intent, trade-off) not just the *what*.
- Note units, ranges, coordinate spaces and invariants (e.g. "scene-local u, 0..1", "fixed light count so shaders never recompile").
- Flag hazards: NaN sources, perf hot paths, platform quirks.
- When you change code, update or delete the comments it touches so they stay true.

## Don't
- Pad, or restate the obvious (`// increment i`).
- Leave stale comments, commented-out code, or "changed X" history notes (git holds history).
- Write essays: longer explanations belong in `docs/`.

## Check before finishing
Scan the diff: every new function, exported value, shader block, magic number and tricky line has an accurate comment above it.

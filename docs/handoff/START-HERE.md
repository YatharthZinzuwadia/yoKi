# START HERE — Code tab sessions (from 2026-12-10)

From 2026-12-10, yoKi is worked on in the Claude desktop app's **Code tab**, running locally on the laptop. That session has a full shell, so the old chat-session workarounds are finished: no cloud copy, no PowerShell commit scripts, no `v2-pending\` folders. Run `yarn dev`, git, `yarn build`, Blender and the QA tools directly, and commit directly.

## Read, in this order
1. `CLAUDE.md` (rules, architecture, where things are).
2. `docs/handoff/creator-context.md`: who the creator is, how he works with Claude, his preferences and story decisions. Carried over from the claude.ai Project memory.
3. `docs/handoff/2026-12-10-v2-motion.md`: the latest state (v2 motion pass).
4. `docs/phases/v2-motion.md`, then `docs/phases/night-build.md`, for detail.
5. Older context, only if needed: `docs/handoff/2026-12-10-handover-prompt.md` (the full v1→v2 brief, including research notes) and `docs/handoff/2026-12-09.md`. Their "How sessions work" sections describe the old cloud setup and no longer apply.

## State at the switch (checked 2026-12-10 19:45 IST)
- The commit script has run: tags `v1` and `v2-motion` exist; the script, zip and `v2-pending\` are gone.
- `yoki-motion` and `blender-web-pipeline` are in `.claude/skills/`.
- `docs/handoff/` and the `CLAUDE.md` pointer to it were written after `v2-motion` and are **not committed yet**. Commit them first (`docs: carry project context into the repo for Code tab sessions`).
- Never checked on the real GPU yet.

## First jobs
1. `git status` and `git log --oneline -20`: confirm a clean tree apart from `docs/handoff/` and `CLAUDE.md`, then commit those.
2. Real-GPU feel check on the RTX 5050: `yarn dev`, walk every v2 scene in the browser pane; check frame time, camera spring half-lives, footstep bob, handheld amount, and foot sliding. Fix what's off and commit.
3. Then: MPFB2 outfits/hair/faces (Blender on this laptop), Kimodo for Dharmesh's choreography, the push, the bite and the hug; foot IK if sliding shows; moving crowds (VAT).

Give the creator a five-line status before starting big work.

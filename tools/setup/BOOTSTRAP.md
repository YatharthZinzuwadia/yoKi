# Bootstrap: paste this into Claude Code (opened in the yoKi repo)

Paste everything below the line as your first message in a Claude Code session whose folder is the yoKi repo. After that, Claude does the rest.

---

You are the developer for yoKi. Do all of this yourself, in order, and report in a short summary at the end. Ask me only if you are truly blocked.

1. Read `CLAUDE.md` and `tools/setup/global-claude-md.md`.
2. Create `~/.claude/CLAUDE.md` (Windows: `%USERPROFILE%\.claude\CLAUDE.md`) from `tools/setup/global-claude-md.md`. If the file exists, merge, don't overwrite.
3. Run `powershell -ExecutionPolicy Bypass -File tools/setup/install-agent-tools.ps1` and read the summary. Fix any FAIL.
4. Install the official plugins, one by one, and check each succeeded:
   `typescript-lsp`, `feature-dev`, `code-review`, `superpowers`, `code-simplifier`, `security-guidance`, `frontend-design` (all `@claude-plugins-official`; frontend-design is for 2D HUD/loader/credits only), then add the marketplace `ChromeDevTools/chrome-devtools-mcp` and install `chrome-devtools-mcp@chrome-devtools-plugins`. Use `claude plugin ...` / `claude mcp ...` CLI commands. Install `typescript-language-server` and `typescript` globally with npm.
5. Install the skill `code-comment-discipline` for this project under `.claude/skills/code-comment-discipline/SKILL.md` (comment rule from the global file) and copy it to `~/.claude/skills/` too.
6. Verify: `claude mcp list`, `claude plugin list`, list `.claude/skills`. Show me the results in a short table.
7. `git status`, then commit the setup in small commits (docs/CLAUDE.md + tools/setup; the `bl_ext.blender_org` import change; skills only if I haven't said to keep them out of git; ask me about that one). Do not push unless I say.
8. Port `tools/qa/shots.mjs` to Windows (no PRIME env, no `--use-angle=gl`), test it with `yarn dev` + `yarn shots`, look at the screenshots, and commit.
9. Make the MPFB2 import in `tools/blender/*.py` cross-platform: try `bl_ext.blender_org.mpfb`, fall back to `bl_ext.user_default.mpfb`. Test with `blender -b -P tools/blender/make_body.py -- tools/blender/presets/arm-adult.json`, commit.
10. Audit `src/engine/quality.ts` and the effect stack (Kuwahara, AO, bloom) for low-end and mobile GPUs. Today only resolution adapts. Propose a tier ladder (e.g. high / medium / low / phone) that drops heavy effects first, with auto-detection from frame time. Write the plan to `docs/` first, then implement and measure with `chrome-devtools-mcp`. Commit in steps.
11. Install FFmpeg with `winget install Gyan.FFmpeg` (ask me to approve the download). Then check `ffmpeg -version`.
12. Blender MCP (optional, do last): confirm the real package name and command from the repo README (`ahujasid/blender-mcp`; some sources call it `mcp-for-blender`). It needs `uv` and an add-on file enabled inside Blender, so tell me exactly what I must click. It runs arbitrary Python inside Blender, so use it only on this project.
13. Image generation: propose a Windows setup for local images (ComfyUI Portable with SDXL; check my GPU VRAM first with `nvidia-smi`) and wait for my yes before downloading anything large.
14. Report: what worked, what failed, what I must do by hand (if anything).

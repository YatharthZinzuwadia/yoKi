# Global rules (all projects)

## Roles
- Claude owns development and code decisions: design, fixes, refactors, checking changes, committing. The user owns creative direction, story and instructions, and checks the result. Do the work yourself; ask for manual help only when truly blocked (sign-ins, passwords, GUI-only steps) and say exactly what is needed.
- Flag real risks (perf, compatibility, data loss, security) in one line. Otherwise decide and build.

## Comment rule (hard, every code change)
Put a short comment above every important block, function, variable and non-obvious line: what it does and why, precisely. Understandable without reading all the code; no padding, no restating the obvious. Update comments when code changes. Skill: `code-comment-discipline`.

## Explaining to the user
Short plain text, not AI filler. One or two sentences per change, outcome first. Longer explanations go in docs, not in chat or code.

## Skill routing (call only when the task matches; never "just in case")
| Task | Use |
|---|---|
| Any code edit | `code-comment-discipline` (always) |
| New multi-file feature | `feature-dev` |
| Before committing a risky change | `code-review`, `security-guidance` |
| Cleaning code I just wrote | `code-simplifier` |
| Bug or failing test | `superpowers` (systematic debugging, test-first) |
| Library/API question (drei, Vite, Lenis, postprocessing...) | Context7 MCP |
| three.js / R3F / shaders / loaders / perf | the `threejs-*` skills in `.claude/skills` |
| Look at the running page, screenshots, flows | `playwright-cli` |
| Frame time, memory, load, network traces | `chrome-devtools-mcp` |
| 2D UI, HUD, overlays, accessibility | `frontend-design` (look), `web-design-guidelines` (audit) |
| Blender scripting/export | `blender-agent-skills` |
| Type errors, go-to-definition | `typescript-lsp` (automatic) |
Do not load a skill for trivial edits, plain questions or docs-only work.

## Git
Small commits with clear messages after typecheck/build pass. Never commit secrets. Never touch a user's backup files.

# Creator context (carried over from the claude.ai Project memory, 2026-12-10)

The creator's latest message always overrides this file. Update it when he states something new and lasting.

## Who
Yatharth Zinzuwadia ("yoKi"). yoKi is an audio-visual mythobiography of his life: a single-take, first-person web film in five chapters, meant as the culmination of his life. His latest photos are on LinkedIn (yatharth-zinzuwadia), his GitHub profile picture and Instagram.

## How he works with Claude (standing rules)
- **Claude owns all development and code decisions**: checking changes, committing, changing code, installing tools. He owns creative direction, instructions and the storyline; he runs and checks the result. Playwright is used for QA.
- **Do things yourself**: installs, commits, code checks. Ask for his manual help only when truly blocked, and say exactly what is needed. He replies to specific quoted lines and expects each one actioned.
- **Comment rule (every project, hard):** in all code changes, a comment above each important block, function, variable or line explaining it precisely. Not bloated, not uselessly detailed, enough to understand the code without reading all of it.
- **Explanations to him are short and plain**, no bloated AI text; long explanations go in docs.
- Use skills and plugins only where the task needs them (routing table: `tools/setup/global-claude-md.md` and `CLAUDE.md`). He wants the best set of plugins and skills for development, based on the latest research.
- He uses PowerShell on Windows and wants important dev tools installed (nvm etc.).

## Machine
HP Victus laptop: NVIDIA RTX 5050, 24 GB RAM, 1 TB SSD, Windows (previously CachyOS Linux). Setup done 2026-12-09: Node via nvm, Yarn, Git, VS Code, GitHub CLI, Blender 5.3.1 on PATH, MPFB2 add-on plus MakeHuman system assets; `tools/blender/make_body.py` builds `arm-adult.glb`. This laptop is his main device; he drives sessions from other devices with Remote Control and also uses Claude Code at his office.

## Goals for the film
- Must run on any system, phones included, on any OS (Linux, Mac, Windows).
- Images, media and audio: placeholders or online samples for now; he will replace them himself. Image generation is parked (free Perchance prompts or a local generator are both fine later).
- Music is wanted inside the chapters, as song-led experiences (e.g. Vayudevtha by Dhanji, Let It Happen by Tame Impala, Rabbit Run by Eminem). Music slots are wired in `src/audio/music.ts`; he drops the mp3s in.

## Story decisions (they keep changing)
- 2026-12-09: he is now alone after breaking up with his latest girlfriend; hungry for work, motivated, wants success, money and power, and wants the film to show that.
- Finale: a beaten, battered king on a throne after winning everything and losing everyone; dark, grim atmosphere; the throne sits on a gory pile of bodies that symbolise abandoned relations; then he moves forward to forge his own path.

## Visual feedback he has given
- Chapter 01 (2026-12-09): on-screen text was too random and edgy; it must be relevant, poetic, artistic (`docs/11-voice.md`). Drawings of him looked cartoonish; he wants a badass, stoic, fit, rich-looking man. The parents in the house scene looked like stick figures. Cave paintings should symbolise things more accurately.
- The sigil/illustration of him: front-facing, handsome, skinny-fit healthy Indian build (not jacked), with properly defined elements (kada etc.), not cheap doodles.
- v1 (2026-12-10): a well-made first draft, but animation, character movement, camera angles, ambience and lighting need a lot of work. Animations must be fluid and humane: "this is not a newbie site, this is my life." The v2 motion pass answered this; it has not been checked on the real GPU yet.

// PAGE COPY — About, Contact, Finish (credits) and the memory map's lines.
// SAMPLE CONTENT (2026-12-14): written in the film's voice (docs/11-voice.md) as placeholders.
// The creator replaces any of it here; no component needs to change. Media paths point to
// public/; swap the files (same names) or change the paths.

export const ABOUT = {
  eyebrow: 'about the film',
  title: 'A life, made into a world.',
  lead: 'yoKi is a film you scroll through. Five chapters of one life, told in first person: the light that watched a child, the many things he tried to be, the force he learned, the people who stayed and left, and the throne at the end of it.',
  portrait: { src: '/images/placeholder/portrait.svg', alt: 'Portrait of the creator (placeholder)', caption: 'the creator · placeholder portrait' },
  paragraphs: [
    'Nothing here is a video. Every frame is drawn live in your browser as you scroll, so the camera only moves when you do. Stop, and the memory holds still with you.',
    'Some of it happened exactly like this. Some of it is a pattern that happened a hundred times, folded into one night. Some of it is only true the way dreams are true.',
  ],
  facts: [
    ['format', 'a single-take, first-person web film'],
    ['length', 'about forty minutes at an easy pace'],
    ['best with', 'headphones, a desktop, the lights low'],
    ['rated', '18+ · violence · gore · sexuality · psychosis · death'],
  ] as [string, string][],
  making: [
    { k: 'world', v: 'three.js and React Three Fiber, one camera, one clock, every scene mounted once' },
    { k: 'bodies', v: 'Blender, scripted headless; people moved by motion capture' },
    { k: 'look', v: 'a painted post stack: Kuwahara brush, ink lines, grain, a grade per shot' },
    { k: 'sound', v: 'everything synthesised in the browser: beds, one-shots and the chapter score' },
  ],
}

export const CONTACT = {
  eyebrow: 'contact',
  title: 'Write to me.',
  lead: 'For collaborations, screenings, or if something in here was yours too.',
  // placeholder address: replace with the real one
  email: 'hello@yoki.example',
  links: [
    { label: 'Instagram', href: '#', handle: '@placeholder' },
    { label: 'GitHub', href: 'https://github.com/YatharthZinzuwadia', handle: 'YatharthZinzuwadia' },
    { label: 'LinkedIn', href: '#', handle: 'placeholder' },
    { label: 'X', href: '#', handle: '@placeholder' },
  ],
  formNote: 'Sending opens your mail app with the message written in. Nothing is stored here.',
}

export const FINISH = {
  // the ending dissolves the summit into a present-day photograph (after Persepolis's last hall)
  photo: { src: '/images/placeholder/present-day.svg', alt: 'The creator today (placeholder photograph)', caption: 'today · placeholder photograph' },
  closing: 'I am still here. That is the whole ending.',
  credits: [
    { role: 'A life by', names: ['Yatharth Zinzuwadia'] },
    { role: 'Story and direction', names: ['Yatharth Zinzuwadia'] },
    { role: 'Code, motion and sound', names: ['Claude (Anthropic)', 'with Yatharth Zinzuwadia'] },
    { role: 'Score', names: ['Procedural chapter stems, composed in code', 'placeholder until the real music arrives'] },
    { role: 'Bodies and cast', names: ['MakeHuman / MPFB2 (CC0)', 'Blender'] },
    { role: 'Motion capture', names: ['CMU Graphics Lab Motion Capture Database'] },
    { role: 'Textures', names: ['ambientCG (CC0)'] },
    { role: 'Typefaces', names: ['Fraunces', 'IBM Plex Mono', 'Noto Serif Gujarati', 'Tiro Devanagari Sanskrit'] },
    { role: 'Built with', names: ['three.js', 'React Three Fiber', 'postprocessing', 'N8AO', 'Lenis', 'Vite'] },
    { role: 'Thank you', names: ['Everyone in these rooms', 'and you, for staying to the end'] },
  ],
}

/** One line per chapter for the memory map (a sample; the film's own subtitles are used too). */
export const MAP_LINES: Record<number, string> = {
  1: 'A cradle, a camera, a house of frosted glass.',
  2: 'Dance, strings, a court, the first machine.',
  3: 'The street, the club, the calls, the fight.',
  4: 'The ones who stayed, and the ones who left.',
  5: 'Everything won. Everyone lost.',
}

/**
 * THEN / NOW rings: small rings pinned to things in the film (3D anchors, see engine/anchors.ts).
 * Clicking one opens the real photograph through an iris; a switch flips to the same place today.
 * SAMPLE: the gallery's photos stand in for "then", one placeholder for every "now".
 */
export interface Memory {
  scene: string
  /** Anchor name registered by the scene (setAnchor). The ring sits a little below it. */
  anchor: string
  title: string
  when: string
  text: string
  then: string
  now: string
}

export const MEMORIES: Memory[] = [
  {
    scene: 'p1.gallery',
    anchor: 'p1.g2',
    title: 'Annual day, centre stage',
    when: 'age 9',
    text: 'The first time a hall went quiet for me. I remember the heat of the light more than the lines.',
    then: '/images/p1/stage.webp',
    now: '/images/placeholder/present-day.svg',
  },
  {
    scene: 'p1.gallery',
    anchor: 'p1.g4',
    title: 'The debate',
    when: 'age 15',
    text: 'I argued for a country I had never seen, and won. I learned that a room can be moved with a voice.',
    then: '/images/p1/debate.webp',
    now: '/images/placeholder/present-day.svg',
  },
]

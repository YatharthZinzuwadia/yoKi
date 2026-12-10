// ALL WORDS IN THE FILM. Edit freely — no rendering code here.
// Times are scene-local units (`from`/`to`), see film.ts for scene lengths.
// Statements are project-authored first-person lines (not literal quotes)
// unless marked `quote: true`. Voice rules (docs/11-voice.md): quiet, certain, concrete images
// (light, glass, money, the hand, the throne), one thought per line, no slogans or shock.

import type { SigilPart } from "../ui/sigil/paths";

export interface Statement {
  scene: string;
  from: number;
  to: number;
  text: string;
  /** Where on screen: lower third (default), centre, left or right negative space. */
  at?: "low" | "mid" | "left" | "right" | "high";
  /** Dark lettering, for scenes on bright paper. */
  ink?: boolean;
  /** A real (or reconstructed) spoken line → shown in quotation style. */
  quote?: boolean;
  /** Script: devanagari / gujarati lines use their own faces. */
  script?: "latin" | "devanagari" | "gujarati";
  /** A translation shown under the line (subtitles for non-English speech). */
  tr?: string;
}

export const STATEMENTS: Statement[] = [
  // 01 THE NAME
  {
    scene: "p1.ghodiyu",
    from: 0.45,
    to: 1.4,
    text: "Before I had a name, the light already knew my face.",
  },
  // the family's Gujarati, confirmed by the creator (2026-12-10)
  {
    scene: "p1.ghodiyu",
    from: 1.6,
    to: 2.3,
    text: "કેવો રૂપાળો છે!",
    tr: "how handsome he is!",
    script: "gujarati",
  },
  {
    scene: "p1.ghodiyu",
    from: 3.7,
    to: 4.25,
    text: "આપણો રાજા",
    tr: "our little king",
    script: "gujarati",
  },
  {
    scene: "p1.ghodiyu",
    from: 6.35,
    to: 7.3,
    text: "The first weight I learned to carry was the silence between two people.",
  },
  {
    scene: "p1.ghodiyu",
    from: 7.75,
    to: 8.45,
    text: "ધીમે બોલ, છોકરો જાગી જશે.",
    tr: "[whispered] quiet, the boy will wake up.",
    script: "gujarati",
  },
  {
    scene: "p1.ghodiyu",
    from: 10.0,
    to: 11.15,
    text: "My first throne was a cradle. The whole house knelt to it, and fought behind it.",
  },
  {
    scene: "p1.gallery",
    from: 3.6,
    to: 6.4,
    text: "Smile. Again. Bigger.",
    at: "high",
  },
  // the argument behind the glass — authored lines (FICTION), subtitled
  {
    scene: "p1.house",
    from: 1.3,
    to: 1.95,
    text: "પૈસા ક્યાંથી લાવશું?",
    tr: "[through the glass] where will the money come from?",
    script: "gujarati",
  },
  {
    scene: "p1.house",
    from: 1.95,
    to: 2.55,
    text: "તમે કંઈ જ નથી કરતા!",
    tr: "you don’t do anything!",
    script: "gujarati",
  },
  {
    scene: "p1.house",
    from: 2.6,
    to: 3.2,
    text: "બસ કરો!",
    tr: "enough!",
    script: "gujarati",
  },
  {
    scene: "p1.house",
    from: 3.3,
    to: 3.95,
    text: "છોકરાઓ સાંભળે છે…",
    tr: "the children can hear…",
    script: "gujarati",
  },
  {
    scene: "p1.house",
    from: 4.45,
    to: 5.6,
    text: "Be the elder. Don’t cry.",
    at: "left",
  },
  {
    scene: "p1.name",
    from: 2.2,
    to: 3.9,
    text: "They gave me a frame. I gave myself a name.",
  },
  // 02 THE MANY
  {
    scene: "p2.paper",
    from: 1.2,
    to: 4.2,
    text: "I wanted to be everything. So I tried.",
    at: "high",
    ink: true,
  },
  // the dance: the count in his head is the only text until the end (P2-01)
  {
    scene: "p2.stage",
    from: 0.45,
    to: 1.5,
    text: "5, 6, 7, 8",
  },
  {
    scene: "p2.stage",
    from: 12.5,
    to: 13.6,
    text: "I danced until my hand gave out. I never got the floor back.",
  },
  {
    scene: "p2.converge",
    from: 1.4,
    to: 3.6,
    text: "Every extreme. Same man.",
    at: "mid",
  },
  // 03 THE LAW OF FORCE
  {
    scene: "p3.street",
    from: 2.4,
    to: 5.2,
    text: "Rooms changed when I walked in. I noticed. I liked it.",
  },
  {
    scene: "p3.calls",
    from: 3.4,
    to: 5.6,
    text: "Whenever something broke, they called me. I always came.",
  },
  // the turf war's words: authored (FICTION), subtitled
  {
    scene: "p3.fight",
    from: 0.25,
    to: 0.75,
    text: "એ! આ મેદાન અમારું છે.",
    tr: "hey! this ground is ours.",
    script: "gujarati",
  },
  {
    scene: "p3.fight",
    from: 0.8,
    to: 1.2,
    text: "તારા બાપનું છે?",
    tr: "your father’s, is it?",
    script: "gujarati",
  },
  {
    scene: "p3.fight",
    from: 1.22,
    to: 1.6,
    text: "हाथ लगा के दिखा।",
    tr: "touch me and see.",
    script: "devanagari",
  },
  {
    scene: "p3.fight",
    from: 8.9,
    to: 9.3,
    text: "फिर से तू?",
    tr: "you, again?",
    script: "devanagari",
  },
  {
    scene: "p3.fight",
    from: 13.0,
    to: 13.95,
    text: "The same hands that held people together.",
  },
  {
    scene: "p3.fight",
    from: 14.35,
    to: 14.8,
    text: "પોલીસ! ભાગો!",
    tr: "police! run!",
    script: "gujarati",
  },
  {
    scene: "p3.ward",
    from: 4.8,
    to: 6.8,
    text: "I learned to live with the voices. Some days I still negotiate.",
  },
  // 04 LOVE, LOYALTY & THE COST OF STAYING
  {
    scene: "p4.sukki",
    from: 4.2,
    to: 5.9,
    text: "I knew. I stayed. Then I let her go properly.",
  },
  {
    scene: "p4.panditaein",
    from: 3.0,
    to: 4.6,
    text: "Take it to a therapist. Not me.",
    quote: true,
    at: "right",
  },
  {
    scene: "p4.panditaein",
    from: 6.0,
    to: 7.8,
    text: "I wanted a future with her. I just couldn’t hand her the key to me.",
  },
  {
    scene: "p4.group",
    from: 5.0,
    to: 6.9,
    text: "Some of them left me. Some of them, I left. I’d do it again.",
  },
  // Shivi: her words that never reach us (empty subtitles), the statement, the reassurance, the note
  {
    scene: "p4.shivi",
    from: 3.7,
    to: 4.3,
    text: "…",
    quote: true,
  },
  {
    scene: "p4.shivi",
    from: 4.5,
    to: 5.2,
    text: "…",
    quote: true,
  },
  {
    scene: "p4.shivi",
    from: 6.0,
    to: 7.2,
    text: "She stayed through everything. She could never reach where I was.",
  },
  {
    scene: "p4.shivi",
    from: 14.6,
    to: 15.8,
    text: "You’re not a bad person. You’re just misunderstood.",
    quote: true,
  },
  {
    scene: "p4.shivi",
    from: 16.5,
    to: 17.5,
    text: "I loved her. My pride loved me more.",
    at: "right",
  },
  // 05 THE THRONE
  {
    scene: "p5.landing",
    from: 2.2,
    to: 3.9,
    text: "I fell. I got up. That’s all that happened.",
  },
  {
    scene: "p5.cut",
    from: 1.0,
    to: 2.6,
    text: "कर्मण्येवाधिकारस्ते मा फलेषु कदाचन ।",
    script: "devanagari",
    at: "high",
  },
  {
    scene: "p5.cut",
    from: 4.0,
    to: 5.8,
    text: "Nothing was taken from me. I let go of it, one hand at a time.",
  },
  {
    scene: "p5.hunger",
    from: 2.0,
    to: 3.9,
    text: "Money was the third voice in every argument. Now it answers to me.",
  },
  {
    scene: "p5.climb",
    from: 5.5,
    to: 8.4,
    text: "Every one of them, I loved once. Every one of them is beneath me now.",
  },
  {
    scene: "p5.summit",
    from: 5.2,
    to: 6.6,
    text: "I won everything I wanted. The price was everyone I had.",
    at: "high",
  },
];

export interface Annotation {
  scene: string;
  from: number;
  to: number;
  /** Name of a 3D anchor registered by the scene (see engine/anchors.ts). */
  anchor: string;
  text: string;
  /** Optional second line in smaller, dimmer type (catalogue detail, measurements). */
  sub?: string;
  side?: "left" | "right";
  /** Optional counter: `{n}` in text is replaced with an animated number. */
  counter?: { from: number; to: number; decimals?: number; suffix?: string };
}

export const ANNOTATIONS: Annotation[] = [
  // Chapter 01 keeps only two quiet context cards (creator, 2026-12-09: no callouts, labels,
  // counters or graphs — the images and the few statements carry the meaning)
  {
    scene: "p1.ghodiyu",
    from: 0.25,
    to: 1.5,
    anchor: "screen.context",
    text: "I · the first throne",
    sub: "a house of five",
  },
  {
    scene: "p1.house",
    from: 0.15,
    to: 1.4,
    anchor: "screen.context",
    text: "home · ages 7–12",
    sub: "two rooms, a corridor, and me in it",
  },
];

export interface Threshold {
  scene: string;
  from: number;
  to: number;
  /** Parts that ignite now. */
  ignite: SigilPart[];
  /** Previously earned parts shown as embers. */
  keep: SigilPart[];
  /** Backdrop tint of the veil behind the sigil. */
  backdrop: string;
  /** Corner mini-sigil instead of full-screen. */
  mini?: boolean;
  /** The broken, wrong sigil (madness). */
  shattered?: boolean;
  /** Ends on the wordmark. */
  final?: boolean;
  /**
   * P1-15: instead of dissolving, hand over to the next chapter on paper of this colour: the
   * sigil turns graphite and un-draws into one line that runs off the bottom of the screen,
   * where the next scene's own line picks it up. Match the next scene's opening veil.
   */
  handover?: string;
}

export const THRESHOLDS: Threshold[] = [
  {
    scene: "p1.name",
    from: 3.9,
    to: 6.0,
    ignite: ["kada"],
    keep: [],
    backdrop: "#efe4cf",
    handover: "#f6f2ea",
  },
  {
    scene: "p2.converge",
    from: 3.7,
    to: 6.0,
    ignite: ["thread", "capsule"],
    keep: ["kada"],
    backdrop: "#0e1a2b",
  },
  {
    scene: "p4.corridor",
    from: 0.0,
    to: 2.2,
    ignite: ["scar"],
    keep: ["kada", "thread", "capsule"],
    backdrop: "#1a0f1f",
  },
  {
    scene: "p4.shivi",
    from: 2.3,
    to: 3.5,
    ignite: ["bite"],
    keep: ["kada", "thread", "capsule", "scar"],
    backdrop: "#b0002a",
    mini: true,
  },
  {
    scene: "p5.madness",
    from: 0.0,
    to: 1.8,
    ignite: [],
    keep: ["kada", "thread", "capsule", "scar", "bite"],
    backdrop: "#000000",
    shattered: true,
  },
  {
    scene: "p5.summit",
    from: 6.6,
    to: 9.0,
    ignite: ["moustache", "beard", "moon"],
    keep: ["kada", "thread", "capsule", "scar", "bite"],
    backdrop: "#0d1024",
    final: true,
  },
];

/** Takiya-kalaams per phase — empty until the creator supplies them (never shown when empty). */
export const QUOTES: Record<number, string> = {};

// --- Core Sprites (Trimmed, scaled to same head radius) ---
import { staticFile } from 'remotion';

// Hero: Full body, facing camera
export const hero = {
  src: staticFile('frame0_wombat_with_cube.png'),
  naturalWidth: 2352,
  naturalHeight: 3520,
  // Bounding box of the VISIBLE (opaque) artwork, so the on-screen size can
  // be normalised across files that carry different amounts of padding.
  visible: { x: 160, y: 812, w: 2022, h: 1951 },
  headRadius: 150,
  depth: 1000,
};

// Beat 1: Curious shrug
export const shrug = {
  src: staticFile('beat1_wombat_shrug.png'),
  naturalWidth: 832,
  naturalHeight: 1248,
  visible: { x: 52, y: 199, w: 730, h: 813 },
  headRadius: 150,
  depth: 1000,
};

// Beat 2: Pointing at gut
export const pointing = {
  src: staticFile('beat2_xray_colon.png'),
  naturalWidth: 912,
  naturalHeight: 1152,
  visible: { x: 16, y: 10, w: 880, h: 1141 },
  headRadius: 150,
  depth: 1000,
};

// Beat 3: Colon section 'squeezing'
export const colonSqueeze = {
  src: staticFile('beat3_colon_squeeze.png'),
  naturalWidth: 1024,
  naturalHeight: 1024,
  visible: { x: 0, y: 244, w: 1023, h: 504 },
  headRadius: 150,
  depth: 1000,
};

// Beat 4: Stool with corners/eyes
export const corneredStool = {
  src: staticFile('beat5_final_cube.png'),
  naturalWidth: 832,
  naturalHeight: 1248,
  visible: { x: 42, y: 219, w: 773, h: 793 },
  headRadius: 150,
  depth: 1000,
};

// Beat 5: Final cube + smile
export const finalCube = {
  src: staticFile('beat5_final_cube.png'),
  naturalWidth: 832,
  naturalHeight: 1248,
  visible: { x: 42, y: 219, w: 773, h: 793 },
  headRadius: 150,
  depth: 1000,
};

// --- Physics Prop: The Cube ---
export const cube = {
  src: staticFile('cube_sprite.png'),
  headRadius: 80,
  depth: 3000,
  initialPos: { x: 0, y: -200, z: 1000 },
};

// --- Set Pieces ---
// The colon set piece is drawn in code (see Root.tsx), so it has no image
// asset. The old entry pointed at a non-existent colon_bg.png; staticFile()
// only validates the path lazily, but a dead reference is confusing.
export const colonBackground = {
  src: '',
  depth: 5000,
};

// --- Wombat Layers Array for Composition ---
export const wombatLayers = [
  { name: 'hero', sprite: hero, beat: 0 },
  { name: 'shrug', sprite: shrug, beat: 1 },
  { name: 'pointing', sprite: pointing, beat: 2 },
  { name: 'colonSqueeze', sprite: colonSqueeze, beat: 3 },
  { name: 'corneredStool', sprite: corneredStool, beat: 4 },
  { name: 'finalCube', sprite: finalCube, beat: 5 },
];

/**
 * Which artwork is on screen during each beat.
 * Index -> artwork:
 *   0 hero              premise (frame 0)
 *   1 shrug             "poop cubes?" - gestures at the cube
 *   2 x-ray colon       "Basically, the answer is inside its gut"
 *   3 colon squeeze     "are stiffer than others" / "muscles squeeze"
 *   4 cornered stool    "these uneven sections" / "it develops corners"
 *   5 final cube        "it comes out" / "it's already a cube"
 */
export const BEAT_ARTWORK = [
  'hero',
  'shrug',
  'pointing',
  'colonSqueeze',
  'corneredStool',
  'finalCube',
];

/**
 * Beat sheet — times (seconds) taken from the REAL word timings measured
 * off the rendered voiceover (images/wombat-cubes/scripts/words_take2.json,
 * faster-whisper word timestamps). Every visual lands on its spoken word.
 *
 *  0.00  "So, why does a bare-nosed wombat..." -> premise (frame 0)
 *  2.84  "poop cubes?"                        -> cube premise lands
 *  3.86  "Basically, the answer is inside..."  -> x-ray reveal
 * 10.52  "are stiffer than others"            -> stiff segment
 * 12.58  "muscles squeeze"                    -> squeeze
 * 14.58  "these uneven sections"              -> uneven sections
 * 16.10  "it develops corners"                -> corners form
 * 18.64  "it comes out"                       -> exit
 * 20.32  "it's already a cube"                -> payoff (loops to frame 0)
 */
export const BEATS = [
  { at: 0.0, index: 0 }, //   premise
  { at: 2.84, index: 1 }, //  "poop cubes?"      -> shrug at the cube
  { at: 3.86, index: 2 }, //  "Basically..."     -> x-ray reveal
  { at: 10.52, index: 3 }, // "stiffer"          -> stiff colon
  { at: 12.58, index: 3 }, // "squeeze"          -> muscles squeeze the colon
  { at: 14.58, index: 4 }, // "uneven sections"  -> stool with corners
  { at: 16.1, index: 4 }, //  "develops corners" -> corners form
  { at: 18.64, index: 5 }, // "it comes out"     -> cube exits
  { at: 20.32, index: 5 }, // "already a cube"   -> payoff
];

/** Voice length (seconds) — measured off the rendered MP3 (21.075s). */
export const VOICE_DURATION = 21.075;

/** Tail after the last word so the last frame can loop back to frame 0. */
export const TAIL = 1.1;

/** Total composition length in seconds. */
export const DURATION_SECONDS = VOICE_DURATION + TAIL;

/** Sound effect cues: file, start time (s), dB. */
export const SFX_CUES = [
  { f: 'thoughtful_pop.wav', at: 2.84, db: -16 }, // "poop cubes?" — the cube pops
  { f: 'thoughtful_pop.wav', at: 3.86, db: -16 }, // "Basically" — the reveal pop
  { f: 'thoughtful_pop.wav', at: 10.52, db: -15 }, // "stiffer" — the stiff ring
  { f: 'thoughtful_pop.wav', at: 12.58, db: -15 }, // "squeeze" — the press
  { f: 'thoughtful_pop.wav', at: 14.58, db: -16 }, // "uneven sections"
  { f: 'thoughtful_pop.wav', at: 16.1, db: -14 }, // "develops corners" — the snap
  { f: 'thoughtful_pop.wav', at: 18.64, db: -13 }, // "comes out" — the release
  { f: 'thoughtful_pop.wav', at: 20.32, db: -12 }, // "already a cube" — the payoff
];

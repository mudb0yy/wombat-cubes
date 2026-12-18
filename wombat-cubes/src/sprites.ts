// --- Core Sprites (Trimmed, scaled to same head radius) ---
import { staticFile } from 'remotion';

// Hero: Full body, facing camera
export const hero = {
  src: staticFile('hero_wombat.png'),
  headRadius: 150,
  depth: 1000,
};

// Beat 1: Curious shrug
export const shrug = {
  src: staticFile('beat1_wombat_shrug.png'),
  headRadius: 150,
  depth: 1000,
};

// Beat 2: Pointing at gut
export const pointing = {
  src: staticFile('beat2_xray_colon.png'),
  headRadius: 150,
  depth: 1000,
};

// Beat 3: Colon section 'squeezing'
export const colonSqueeze = {
  src: staticFile('beat3_colon_squeeze.png'),
  headRadius: 150,
  depth: 1000,
};

// Beat 4: Stool with corners/eyes
export const corneredStool = {
  src: staticFile('beat4_cornered_stool.png'),
  headRadius: 150,
  depth: 1000,
};

// Beat 5: Final cube + smile
export const finalCube = {
  src: staticFile('beat5_final_cube.png'),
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
export const colonBackground = {
  src: staticFile('colon_bg.png'),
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
 * Beat sheet — times (seconds) taken from the ElevenLabs word timings in
 * images/wombat-cubes/scripts/words.json so every visual lands on its word.
 *
 *  0.00  "so why does a wombat poop cubes"   -> premise (frame 0)
 *  3.52  "the answer is inside its gut"      -> x-ray reveal
 *  6.96  "parts of its colon are stiffer"     -> stiff segment
 *  9.92  "muscles squeeze the drying stool"  -> squeeze
 * 12.58  "it gets corners"                   -> corners form
 * 15.41  "by the time it comes out"          -> exit
 * 17.75  "it's already a cube"               -> payoff (loops to frame 0)
 */
export const BEATS = [
  { at: 0.0, index: 0 },
  { at: 3.52, index: 1 },
  { at: 6.96, index: 2 },
  { at: 9.92, index: 3 },
  { at: 12.58, index: 4 },
  { at: 15.41, index: 5 },
];

/** Voice length (seconds) — 18.96s per words.json */
export const VOICE_DURATION = 18.96;

/** Tail after the last word so the last frame can loop back to frame 0. */
export const TAIL = 0.9;

/** Total composition length in seconds. */
export const DURATION_SECONDS = VOICE_DURATION + TAIL;

/** Sound effect cues: file, start time (s), dB. */
export const SFX_CUES = [
  { f: 'thoughtful_pop.wav', at: 3.52, db: -16 }, // the "reveal" pop
  { f: 'thoughtful_pop.wav', at: 9.92, db: -15 }, // the "squeeze" pop
  { f: 'thoughtful_pop.wav', at: 12.58, db: -15 }, // the "corners" pop
  { f: 'thoughtful_pop.wav', at: 15.41, db: -14 }, // the "out" pop
];

import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
} from 'remotion';
import { BEATS, BEAT_ARTWORK, SFX_CUES, wombatLayers } from './sprites';

/* ------------------------------------------------------------------ */
/* 2.5D multiplane camera                                              */
/* ------------------------------------------------------------------ */

type Cam = { x: number; y: number; z: number };

const Layer: React.FC<{
  children: React.ReactNode;
  cam: Cam;
  z: number;
  minDepth?: number;
  blur?: number;
}> = ({ children, cam, z, minDepth = 300, blur = 0 }) => {
  const { width, height } = useVideoConfig();
  const centerX = width / 2;
  const centerY = height / 2;
  const F = 1000;

  // The camera sits IN FRONT of every layer: cam.z < layer.z.
  // d = z - cam.z is the distance from the camera to this layer and must
  // stay positive. k = F / d is the perspective scale (near layers grow
  // faster than far ones, which is what creates real depth on a dolly).
  const d = z - cam.z;
  if (d < minDepth) return null;

  const k = F / d;
  // Camera pan. The children are already positioned in SCREEN space (left:
  // 50%, top: GROUND_Y), so the wrapper must NOT add centerX/centerY - that
  // would shift the whole layer half a screen off the bottom-right and hide
  // the character. The pan is just the negative of the camera offset.
  const tx = -cam.x;
  const ty = -cam.y;

  return (
    <AbsoluteFill style={{ filter: blur ? `blur(${blur}px)` : undefined }}>
      <div
        style={{
          position: 'absolute',
          // The wrapper MUST have explicit size, otherwise an absolutely
          // positioned div collapses to 0x0 and every child inside it
          // (which is positioned against this box) disappears.
          left: 0,
          top: 0,
          width: '100%',
          height: '100%',
          transformOrigin: `${centerX}px ${centerY}px`,
          transform: `translate(${tx}px, ${ty}px)`,
          // Expose the perspective scale so each child can scale itself
          // around its own anchor point (feet for the character, its own
          // centre for props) instead of the whole world box being scaled.
          // Scaling the world box would drag the ground line off screen.
          // String() so React emits a clean custom-property value.
          ['--k' as string]: String(k),
        }}
      >
        {children}
      </div>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ */
/* Easing helpers                                                      */
/* ------------------------------------------------------------------ */

const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** Screen y of the ground line the character stands on (composition is 1920 tall). */
const GROUND_Y = 1520;

/* ------------------------------------------------------------------ */
/* Camera path: wide premise -> push into the gut -> pull back out     */
/* ------------------------------------------------------------------ */

type CamKey = { t: number; z: number; y: number; blur: number };

/**
 * Camera Z must stay BELOW every layer depth so the layers are visible.
 *   character  z = 1000
 *   set piece  z = 2600
 * Camera z therefore runs 0 .. 650.
 *
 * cam.y is a vertical pan in SCREEN pixels. The ground bands are drawn
 * outside the camera Layer (screen-fixed), so any vertical pan would lift
 * the character's feet off the ground line. The dolly (cam.z) already gives
 * the push-in depth, so cam.y is kept at 0 to keep the character planted.
 */
const CAM_KEYS: CamKey[] = [
  { t: 0.0, z: 150, y: 0, blur: 2.6 }, //   wide establishing shot
  { t: 2.84, z: 260, y: 0, blur: 2.0 }, //   "poop cubes?" - settle in
  { t: 3.86, z: 380, y: 0, blur: 1.4 }, //    "Basically" - push toward the gut
  { t: 10.52, z: 540, y: 0, blur: 0.7 }, //  "stiffer" - close on the colon
  { t: 12.58, z: 500, y: 0, blur: 0.9 }, //  "squeeze" - hold close
  { t: 14.58, z: 360, y: 0, blur: 1.3 }, //   "uneven sections" - ease back
  { t: 16.1, z: 260, y: 0, blur: 1.7 }, //    "develops corners"
  { t: 18.64, z: 160, y: 0, blur: 2.1 }, //  "it comes out"
  { t: 20.32, z: 150, y: 0, blur: 2.6 }, //  "already a cube" - back to premise (loop)
];

const cameraAt = (t: number): Cam & { blur: number } => {
  const last = CAM_KEYS[CAM_KEYS.length - 1];
  if (t <= CAM_KEYS[0].t) return { x: 0, ...CAM_KEYS[0] };
  if (t >= last.t) return { x: 0, ...last };

  let i = 0;
  while (i < CAM_KEYS.length - 2 && t > CAM_KEYS[i + 1].t) i++;
  const a = CAM_KEYS[i];
  const b = CAM_KEYS[i + 1];
  const u = easeInOutCubic(clamp01((t - a.t) / (b.t - a.t)));

  // Interpolate the camera Z in log space so the dolly feels even: a linear
  // ramp in z would make the push accelerate at the end.
  const z = Math.exp(
    Math.log(a.z) + (Math.log(b.z) - Math.log(a.z)) * u,
  );

  return {
    x: 0,
    y: a.y + (b.y - a.y) * u,
    z,
    blur: a.blur + (b.blur - a.blur) * u,
  };
};

/* ------------------------------------------------------------------ */
/* The wombat: pose swaps with squash/stretch, breathing, shadow        */
/* ------------------------------------------------------------------ */

const Wombat: React.FC<{
  src: string;
  name: string;
  /** seconds since this pose became active */
  age: number;
  /** true when this pose was just swapped in (drives the squash pop) */
  justSwapped: boolean;
  /** native pixel size of the source artwork */
  naturalWidth: number;
  naturalHeight: number;
  /** bounding box of the visible (opaque) artwork inside the source file */
  visible: { x: number; y: number; w: number; h: number };
}> = ({ src, name, age, justSwapped, naturalWidth, naturalHeight, visible }) => {
  const { fps } = useVideoConfig();

  // Swap pop: squash toward the feet then stretch back (damped).
  const pop = justSwapped
    ? interpolate(age, [0, 0.09, 0.2, 0.32], [1, 0.86, 1.04, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      })
    : 1;

  // Breathing while holding a pose (~0.6 Hz), about the feet.
  const breathe = 1 + 0.009 * Math.sin(age * 0.6 * Math.PI * 2);

  // A small startled tremble on the scare beats.
  const tremble =
    name === 'colonSqueeze' || name === 'corneredStool'
      ? 1.4 * Math.sin(age * 22) * Math.max(0, 1 - age / 0.7)
      : 0;

  const sx = pop * breathe;
  const sy = (2 - pop) * breathe;

  // Normalise by the VISIBLE artwork, not the file size. The sources carry
  // very different amounts of transparent padding (frame0 shows 55% of its
  // height, beat2 shows 99%), so scaling by file height would make the
  // character jump in size on every pose swap.
  const TARGET_VISIBLE_HEIGHT = 640;
  const fit = TARGET_VISIBLE_HEIGHT / visible.h;
  // The element IS the visible artwork: the <img> is sized to the visible
  // bbox and pulled out of the full source with a negative offset.
  const visW = visible.w * fit;
  const visH = visible.h * fit;
  // Full source scaled by the same factor (needed for the offset).
  const offX = -visible.x * fit;
  const offY = -visible.y * fit;

  return (
    /* OUTER: positioned so its BOTTOM edge is exactly the ground line. */
    <div
      style={{
        position: 'absolute',
        left: '50%',
        top: GROUND_Y,
        width: visW,
        height: visH,
        transform: `translate(calc(-50% + ${tremble}px), -100%)`,
        // No scaling here: this box is the character's footprint on the
        // ground and must stay put while the camera dollies.
      }}
    >
      {/* INNER: scaled about its own BOTTOM-CENTER, which is the feet.
          The image inside is offset upward by the transparent padding below
          the visible artwork, so the feet line up with the outer box. */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: visW,
          height: visH,
          transform: `scale(${sx}, ${sy}) scale(var(--k, 1))`,
          transformOrigin: '50% 100%',
        }}
      >
        {/* Remotion's <Img> blocks the frame until the asset has decoded.
            A raw <img> can be captured before it loads, which is what left
            the artwork off screen in the previous renders. */}
        <Img
          src={src}
          alt={name}
          style={{
            position: 'absolute',
            left: offX,
            top: offY,
            width: naturalWidth * fit,
            height: naturalHeight * fit,
            maxWidth: 'none',
            maxHeight: 'none',
            display: 'block',
          }}
        />
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Code-drawn flat-style effect: the cube landing puff                 */
/* ------------------------------------------------------------------ */

const LandPuff: React.FC<{ at: number }> = ({ at }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const local = frame / fps - at;
  if (local < 0 || local > 0.6) return null;

  const puffs = [
    { x: -70, r: 26, d: 0 },
    { x: -30, r: 34, d: 0.06 },
    { x: 20, r: 30, d: 0.02 },
    { x: 70, r: 24, d: 0.1 },
  ];

  return (
    // Inside the character Layer, so it inherits --k from there.
    <AbsoluteFill>
      {puffs.map((p, i) => {
        const u = clamp01((local - p.d) / 0.45);
        if (u <= 0) return null;
        const r = p.r * (1 + u * 1.5);
        const y = GROUND_Y - 60 - u * 70;
        return (
          <svg
            key={i}
            width={1080}
            height={1920}
            style={{
              position: 'absolute',
              inset: 0,
              // Match the character's perspective scale.
              transform: 'scale(var(--k, 1))',
              transformOrigin: '540px 1520px',
            }}
          >
            <circle
              cx={540 + p.x}
              cy={y}
              r={r}
              fill="#E9E9E9"
              stroke="#222222"
              strokeWidth={5}
              opacity={1 - u * 0.85}
            />
          </svg>
        );
      })}
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ */
/* The cube: drawn in code, flat cartoon style, with a smug face       */
/* ------------------------------------------------------------------ */

const Cube: React.FC<{ size: number }> = ({ size }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  // It tumbles as it drops on "it comes out", then lands and settles.
  const fall = clamp01((t - 18.64) / 1.5);
  // Gravity drop: starts near the top of frame and accelerates down, landing
  // with its base ON the ground line, centred in front of the wombat (this is
  // where the LandPuff fires, x=540). The cube is 420px scaled by --k (~1.18),
  // so half-height ~248; centre rests at GROUND_Y - 248 = 1272. The old formula
  // (GROUND_Y - 150 - easeOutCubic*520) moved the cube UPWARD and left it
  // floating at y=850, on top of the wombat's face.
  const y = 200 + fall * fall * (1272 - 200);
  const rot = fall < 1 ? (1 - fall) * 18 : 0;
  const squash = t > 20.1 ? interpolate(t, [20.1, 20.32, 20.62], [1, 0.86, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  }) : 1;

  return (
    <div
      style={{
        position: 'absolute',
        left: '50%',
        top: y,
        width: size,
        height: size,
        transform: `translate(-50%, -50%) scale(var(--k, 1)) rotate(${rot}deg) scale(${squash}, ${2 - squash})`,
      }}
    >
      <svg width="100%" height="100%" viewBox="0 0 200 200">
      {/* Cube body: flat brown fill, thick black outline */}
      <rect
        x="20"
        y="20"
        width="160"
        height="160"
        rx="10"
        fill="#9C6B43"
        stroke="#222222"
        strokeWidth="14"
      />
      {/* Top face suggestion */}
      <path d="M20 70 L70 30 L180 30 L180 70" fill="#B07E52" stroke="#222222" strokeWidth="10" />

      {/* Smug "> <" eyes */}
      <path
        d="M62 96 L80 110 L62 124"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="13"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M138 96 L120 110 L138 124"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="13"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Smug little mouth */}
      <path
        d="M84 148 Q100 160 116 148"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="10"
        strokeLinecap="round"
      />
      </svg>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Main composition                                                    */
/* ------------------------------------------------------------------ */

export const WombatShort: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;

  // Which pose is showing?
  let activeIndex = 0;
  for (let i = 0; i < BEATS.length; i++) {
    if (t >= BEATS[i].at) activeIndex = i;
  }
  // Map the beat to the artwork that should be on screen for it. The BEATS
  // sheet carries an explicit `index` into BEAT_ARTWORK; the loop position is
  // NOT the artwork index (the sheet has 8 rows but only 6 artworks, so rows 6
  // and 7 — "it comes out" and "already a cube" — would fall off the end and
  // silently revert to the hero thumbnail).
  const artIndex = BEAT_ARTWORK[BEATS[activeIndex].index] ?? 'hero';
  const active =
    wombatLayers.find((l) => l.name === artIndex) ?? wombatLayers[0];
  const beatStart = BEATS[Math.min(activeIndex, BEATS.length - 1)].at;
  const age = t - beatStart;
  const justSwapped = age < 0.35;

  const cam = cameraAt(t);

  // Depth-of-field: blur the far layers while the camera is close.
  const farBlur = cam.blur;

  return (
    <AbsoluteFill style={{ backgroundColor: '#9BCFFD' }}>
      {/* Sky gradient (screen space, not a world layer) */}
      <AbsoluteFill
        style={{
          background: 'linear-gradient(180deg, #8FD3F4 0%, #CDEEF7 55%, #F2E4C9 100%)',
        }}
      />

      {/* Far set piece: the colon cross-section behind everything */}
      <Layer cam={cam} z={2600} blur={farBlur}>
        <div
          style={{
            position: 'absolute',
            left: '50%',
            // Stand the colon on the ground line behind the character.
            top: GROUND_Y,
            transform: 'translate(-50%, -100%) scale(var(--k, 1))',
            transformOrigin: '50% 100%',
            width: 2000,
            height: 1250,
            borderRadius: '340px 340px 60px 60px',
            background: '#F6C9A8',
            border: '12px solid #222222',
            opacity: 0.92,
          }}
        />
        {/* Haustra: the pouches that make the colon uneven */}
        {[0, 1, 2, 3, 4].map((i) => (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: '50%',
              top: `${14 + i * 15}%`,
              transform: 'translateX(-50%)',
              width: 1620 - i * 80,
              height: 84,
              borderRadius: 24,
              background: '#E8A97E',
              border: '9px solid #222222',
            }}
          />
        ))}
      </Layer>

      {/* Mid-ground ground band (flat colour, far band carries the horizon) */}
      <AbsoluteFill
        style={{
          alignItems: 'center',
          justifyContent: 'flex-start',
        }}
      >
        <div
          style={{
            width: '100%',
            height: 1920 - GROUND_Y,
            background: '#C9B79C',
            borderTop: '10px solid #222222',
            marginTop: GROUND_Y,
          }}
        />
      </AbsoluteFill>

      {/* Foreground band */}
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'flex-end' }}>
        <div style={{ width: '100%', height: 190, background: '#B9A184' }} />
      </AbsoluteFill>

      {/* Character layer — drawn ON TOP of the ground bands */}
      <Layer cam={cam} z={active.sprite.depth} minDepth={300}>
        {/* Contact shadow */}
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: GROUND_Y,
            transform: 'translate(-50%, -50%) scale(var(--k, 1))',
            transformOrigin: '50% 50%',
            width: 420,
            height: 58,
            borderRadius: '50%',
            background: 'rgba(72, 54, 42, 0.26)',
            filter: 'blur(3px)',
          }}
        />
        <Wombat
          src={active.sprite.src}
          name={active.name}
          age={age}
          justSwapped={justSwapped}
          naturalWidth={active.sprite.naturalWidth}
          naturalHeight={active.sprite.naturalHeight}
          visible={active.sprite.visible}
        />
        {/* Land puff when the cube drops */}
        <LandPuff at={20.15} />
        {/* The cube: drawn in code, drops into frame on "it comes out" */}
        {t >= 18.64 && <Cube size={420} />}
      </Layer>

      {/* ---- Audio layers ---- */}
      {/* Voice: 0 dB, placed at 0.1s */}
      <Sequence from={0} layout="none">
        <Audio src={staticFile('wombat-cubes/vo/take2.mp3')} volume={1} />
      </Sequence>

      {/* SFX cues, quiet under the voice */}
      {SFX_CUES.map((cue, i) => (
        <Sequence
          key={i}
          from={Math.round(cue.at * fps)}
          layout="none"
        >
          <Audio
            src={staticFile(`wombat-cubes/sfx/${cue.f}`)}
            volume={10 ** (cue.db / 20)}
          />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};

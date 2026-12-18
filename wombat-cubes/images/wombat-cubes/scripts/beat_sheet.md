# Wombat Cubes - Beat Sheet

## Rewritten Script (Natural Speech)

> so why does a wombat poop cubes
> the answer is inside its gut not at the exit
> parts of its colon are stiffer than others
> muscles squeeze the drying stool through and it gets corners
> by the time it comes out it's already a cube

Word count: ~35 words
Estimated duration: ~12-15 seconds at natural conversational pace

## Beat Sheet

| Beat | Time (est) | Words | Visual | Picture | Sound |
|------|-----------|-------|--------|---------|-------|
| 0 | 0.0 | (frame 0) | Wombat standing, one cube poop on ground beside it, bushes/rocks background | `frame0_wombat_with_cube` | Ambient bush sounds |
| 1 | ~1.5 | "so why does a wombat poop cubes" | Wombat looks at camera, shrugs with one paw on hip, other paw gestures to cube | `beat1_wombat_shrug` | Thoughtful "hmm" pop |
| 2 | ~3.5 | "the answer is inside its gut not at the exit" | X-ray view: wombat transparent, colon visible with stiff/soft sections highlighted | `beat2_xray_colon` | Organic squelch, interior rumble |
| 3 | ~6.5 | "parts of its colon are stiffer than others" | Close-up of colon sections - stiff parts glow, muscles squeeze | `beat3_colon_squeeze` | Muscle tension creak, squeeze sound |
| 4 | ~9.5 | "muscles squeeze the drying stool through and it gets corners" | Stool moving through colon, morphing from round to cube with *pop* at each corner | `beat4_stool_transform` | Corner *pops* (3-4), wet squish |
| 5 | ~12.5 | "by the time it comes out it's already a cube" | Wombat back in frame 0 pose, cube drops with perfect *plop*, wombat gives thumbs up | `beat5_final_cube` | Perfect cube *plop*, cheerful ding |

Total estimated: ~14 seconds + 0.5s buffer = 14.5s composition

## Visual Gags

- Beat 1: Wombat's cube poop wiggles like it's alive when he gestures to it
- Beat 2: Colon has little cartoon eyes that blink when "stiffer" is said
- Beat 3: Stiff colon section flexes like a bodybuilder
- Beat 4: Each corner formation = a tiny "ping" and the stool flashes
- Beat 5: The final cube lands perfectly upright, wombat nods "nailed it"

## Picture List

### Character Poses (STYLE_CHAR)
1. `frame0_wombat_with_cube` - Full body, 2:3, standing relaxed, cube on ground at feet
2. `beat1_wombat_shrug` - Full body, 2:3, shrugging, one paw on hip, other gesturing to cube
3. `beat5_final_cube` - Full body, 2:3, same as frame0 but cube mid-drop, thumbs up

### X-ray/Internal (STYLE_OBJ)
4. `beat2_xray_colon` - Waist-up, 4:5, transparent wombat showing colon with stiff sections highlighted
5. `beat3_colon_squeeze` - Close-up 1:1, colon cross-section with muscles squeezing
6. `beat4_stool_transform` - 1:1, stool at 3 stages: round → 2 corners → cube

### Props (STYLE_OBJ)
7. `prop_cube_poop` - 1:1, single cube poop alone (for flying/dropping)
8. `prop_colon_section_stiff` - 1:1, stiff colon segment with eyes
9. `prop_colon_section_soft` - 1:1, soft colon segment

### Set Pieces (STYLE_OBJ)
10. `set_bushes_rocks` - 3:2, background bushes and rocks
11. `set_ground_shadow` - 3:2, ground plane with contact shadows

## Timing Constants (T)

```js
const T = {
  intro: 0.0,
  shrug: 1.5,
  xray: 3.5,
  squeeze: 6.5,
  transform: 9.5,
  final: 12.5,
  end: 14.5
};
```
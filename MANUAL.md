# vibe-synth manual

A drone synth you play by drawing one line. Describes the version of 2026-12-30; keep it in step with the app.

## Play it
Open `index.html` in a browser. Press anywhere and draw; a line of text beside the circle says so until your first stroke. The sound follows your hand. When you let go, it travels along the line by itself, at the speed you drew.

- **Across:** left is dark and muffled, right is bright and open.
- **Up:** the bottom is a deep, uneven rumble, the top is high voices. High voices stay silent in the lower quarter and then come in gradually. The sound also swells on the way up: the top is the fullest and strongest place, with some bass left under it.
- **Open line:** the sound travels back and forth.
- **Line that ends near its start:** joins into a loop and goes round and round.
- **A single click:** the sound stays in that place.
- **Speed:** slow drawing gives slow change. The line shows it: blue is slow, pale is medium, orange is fast. A stop of the hand counts for one second at most.
- **The bass moves by itself:** every 30 seconds it slides to another note, while the notes above it stay. Near Ominous it goes D, C, E flat, B flat; near Longing D, B flat, F, C; then round again. With Pulse on, it moves on a beat and the throb follows it. Stopping the sound brings it back to D. The ring around the circle shows it: the deeper the bass, the wider the ring. Each note also has its own shape: D is a circle, F has three points, B flat four, C five and E flat seven. The more a note rubs against D, the more points. About six seconds before a move, the ring slowly begins to turn into the next shape. With Pulse on, every throb sends a wave in that shape outwards, like a stone dropped in water.
- **A new line** replaces the old one. There is only ever one.

| Control | Range | What it does |
|---|---|---|
| Ominous - Longing | 0-100 | Ominous: D and A with a clashing E flat. In the lower half, a deep A flat and E flat creep in and out under it. Longing: a soft D minor chord with C and E, and more waver. In between, both sound together |
| Pulse | 0-100 | A soft, low throb on every beat, like a slow heart, and the drone gives way to it a little. 0 is no pulse |
| BPM | 30-160 | Tempo of the pulse. Starts at 60, one throb a second |
| Line speed | x0.25-x4 | Plays the line slower or faster than you drew it |
| Reset | | Stops the sound and removes the line |
| Space / Escape | | Sound on or off / remove the line |

The terminal at the side shows what is really happening. Its first reading is the version: the date and name of the latest change. Then: mood, chord, the bass note and when it moves next, position, speed, the round of the line, the beat, how far the tone opens, rumble, loudness and the strongest notes. Below it, a log gets a new line every second and whenever something changes. At its top are three graphs. Frequency: deep pitches left, high ones right, with the strongest notes named. Oscilloscope: the shape of the sound wave, 0.07 seconds long. Stereo figure: upright when left and right are alike, wide when they differ. Every part folds away with its chevron, and the page remembers it; the stereo figure starts folded. When height is short, the log shrinks first, then the terminal scrolls.

With Pulse on, the line's speed is nudged by a few percent so that it fits a whole number of beats. The tempo stays exact.

## What it cannot do yet
- The notes above the bass are always built on D. No key choice, no keyboard, no MIDI.
- One line, one drone. No separate melody or bass line.
- No saving, no export and no recording in the app.
- It runs in a browser. It is not a plugin and does not follow FL Studio or Ableton.
- The echo is fixed. There are no drums, only the soft pulse.

## Play it without hands
For testing, a written performance can be played through the real synth and recorded. Write `listen/takes/NAME.json`:

```json
{ "about": "Rise out of the dark, then the pulse arrives",
  "seconds": 40, "mood": 10, "pulse": 0, "bpm": 60, "speed": 1,
  "line": [[10, 5, 0], [30, 40, 4], [80, 75, 9], [40, 30, 12]],
  "changes": [[20, "pulse", 60], [30, "mood", 70]] }
```

- `line`: points of the hand as `[across, height, seconds]`. Across: 0 dark to 100 bright. Height: 0 deep to 100 high. The points are joined smoothly. One point is a single click.
- To close a loop, end within about 3 of the first point.
- `changes`: a slider moved during the piece, as `[seconds, name, value]`. Names: `mood`, `pulse`, `bpm`, `speed`.
- `seconds`: 2 to 120. Everything except `line` may be left out.

Then run `bash listen/play.sh NAME`. It takes a few seconds, prints a report and writes beside the performance:
- `NAME.txt`: the report
- `NAME.png`: a picture of the sound. Time runs to the right, pitch upwards, brighter is stronger, the orange line is loudness
- `NAME.wav`: the recording, for people to listen to

### Reading the result
- "Level" is the raw strength in dB. "As heard" counts each pitch the way the ear does, so use that one to judge whether something gets louder. The orange line in the picture shows it too.
- The strongest notes include overtones. An F#4 or a high A can be part of a lower D and need not be a voice of its own.
- With a strong Pulse, the sinking throb shows up as notes in the octave above the bass. Ignore those names.
- Notes below about C3 are blurred: two close low notes cannot be told apart.
- The first second is quieter because the sound fades in and the echo fills up.
- The echo is made from new random noise each time, so two recordings of the same piece differ slightly.

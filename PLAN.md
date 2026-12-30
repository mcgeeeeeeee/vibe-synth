# Plan

## Now: drawing proof of concept (2026-12-28)
The main page is only the canvas, the cursor and one drone. Regions and the four sound sliders are set aside, still working, in `full/`.
- [x] Draw smooth lines on an empty canvas
- [x] First drone: right = brighter, higher = more upper voices and less sub (tune with the user)
- [x] Reset button: stops the sound, removes all lines, returns the cursor to its start
- [x] Axis labels on the canvas: Dark to Bright across, Deep bass to High voices upwards
- [x] One line at a time; the sound travels back and forth along it and the circle shows where it is
- [x] The sound follows the hand while drawing, then travels back and forth at the speed the line was drawn
- [x] A line that ends near its start joins into a smooth loop and plays round and round
- [x] Clearer height: low notes fade out and high notes fade in, also on the dark side (user barely heard a difference before)
- [x] Line colour shows speed: blue = slow, pale = medium, orange = fast (tick marks were tried and rejected: hard to see). The one use of strong colour in the near-monochrome look
- [x] Mood sliders at the top blend Ominous, Sacred and Longing (note sets on the same root). Moods as map areas is a later option
- [x] Pulse slider: kick, light hiss, and the drone dips with the beat; the circle beats too. The user does not want the name "Night club"
- [x] BPM slider (60-160, exact) and Line speed slider (x0.25-x4). The line is nudged a few percent to stay on the beat, not the tempo
- [x] Only two moods, on one slider from Ominous to Longing. Sacred and the fourth mood are dropped (Sacred is in git, commit 1f640f6)
- [x] Musician agent: plays the synth from a written performance, reads a report and a picture of the sound, and gives direct feedback. Learns the synth from MANUAL.md
- [x] Consumer agent: plays at home for fun, without technical knowledge
- [x] Climb with impact: the sound swells towards the top and keeps some bass; the output limiter no longer flattens it
- [x] Deeper, rumblier bottom: two D1 voices that throb against each other and a slow roll of dark noise, only in the lower part
- [x] Dark area stays dark: high voices silent in the lower quarter; Ominous gets low A flat and E flat that creep in and out
- [x] Terminal beside the canvas: three graphs (frequency, oscilloscope, stereo figure), sections that fold, live readings and a running log, real values only. A sound trail (notes over time) was tried and removed
- [x] Low resolution: slimmer terminal and tighter controls in small windows, checked at 1024x600 and 800x600
- [x] First visit: "Press and draw" beside the circle until the first stroke; the stereo figure starts folded
- [x] Public on GitHub, playable at https://mcgeeeeeeee.github.io/vibe-synth/
- [x] House music dropped (2026-12-30, wish of the user; new pulse accepted the same day). Pulse is now one soft, low throb: no kick drum, no hiss, a gentler dip of the drone. BPM goes down to 30 and starts at 60. This replaces the kick and hiss described above
- [x] Version in the terminal: date and name of the latest change, first of the readings
- [x] One ring shows the bass (wish of the user, 2026-12-30: the app always shows what is happening): deeper = wider, and each note has its own shape, with more points the more it rubs against D. Every pulse ripples outwards like a stone in water. An arc counting to the next move, and ripples on the move, were tried and rejected; so were three rings, which got in the way of the ripples. The ring turns into the next shape during the six seconds before a move. The idle breathing of the ring is much smaller, so it is not mistaken for the bass.
- [ ] Moving bass, first step of the evolving chords (taken off hold by the user on 2026-12-30): one bass note moves every 30 seconds, a path per mood, the notes above stay. Built, waiting for the user's ears
- [ ] Next, if the user likes the moving bass: the chords above it evolve too
- [ ] Decide what comes back from `full/`, and the design changes the user has in mind

## Milestones
1. Breakthrough: size the moods, draw, hear it. "This is the instrument."
2. MVP: make a dark drone, with or without a pulse, and keep the result.
3. MMP: someone new uses it without explanation and wants to come back.

## Backlog (reorder freely)
Breakthrough
- [x] Standalone web app from the design
- [ ] Live drone: mood mix and four sound sliders change the sound
- [ ] Drawn lines play as notes locked to the region's scale

MVP
- [ ] Lines loop, with Clear (proposed, not yet confirmed)
- [x] Pulse: a simple, soft throb with its own tempo
- [ ] Save a sound, record to WAV

MMP
- [x] Terminal shows real engine values
- [ ] Touch, performance, other browsers
- [ ] First-time experience

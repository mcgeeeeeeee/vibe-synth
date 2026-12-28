# Plan

## Now: drawing proof of concept (2026-12-28)
The main page is only the canvas, the cursor and one drone. Moods, regions, sliders and terminal are set aside, still working, in `full/`.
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
- [ ] Decide what comes back from `full/`, and the design changes the user has in mind

## Milestones
1. Breakthrough: size the moods, draw, hear it. "This is the instrument."
2. MVP: make a dark drone and a melodic house tune, and keep the result.
3. MMP: someone new uses it without explanation and wants to come back.

## Backlog (reorder freely)
Breakthrough
- [x] Standalone web app from the design
- [ ] Live drone: mood mix and four sound sliders change the sound
- [ ] Drawn lines play as notes locked to the region's scale

MVP
- [ ] Lines loop, with Clear (proposed, not yet confirmed)
- [ ] Pulse brings kick, bass and tempo
- [ ] Save a sound, record to WAV

MMP
- [ ] Terminal shows real engine values
- [ ] Touch, performance, other browsers
- [ ] First-time experience

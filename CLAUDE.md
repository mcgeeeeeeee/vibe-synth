# vibe-synth

A simple drone synthesizer for people with little music or synth knowledge: beautiful dark, ominous drones, and also more melodic house tunes. The user is designer and customer; you are the engineer. Read PLAN.md too.

## Rules of working
- The app must run after every change. Make one change at a time and say how to try it.
- Requirements may change at any time. Record changes in PLAN.md.
- Commit each version the user accepts (`git init` first if there is no repository).
- You cannot hear the app. Ask the user what they hear.

## Design rules
- Minimal, near-monochrome, precise and sharp. No blur. Very thin lines, minimal sliders.
- Four mood sliders (Ominous, Sacred, Longing, and a fourth that is no longer called Night club) size four coastline-like regions.
- The user draws on the map; drawn lines are smooth.
- Every setting is visible: Fog = more echo rings, Unease = wobble, Weight = larger core, Pulse = stronger beat. Weight and Pulse show on the circle only.
- A terminal at the side shows musical and technical output.

## Code
- Plain HTML, CSS and JavaScript. No framework, no build step.
- Main page = drawing proof of concept (see PLAN.md). `synth.js`: state, line geometry. `audio.js`: the drone. `app.js`: page updates and input. `style.css`: look.
- `full/`: the earlier full design (moods, regions, sliders, terminal), set aside and without sound.
- Audio uses the Web Audio API and reads from `synth.state`. Start the AudioContext from a user gesture.

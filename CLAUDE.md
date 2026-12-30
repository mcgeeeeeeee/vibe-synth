# vibe-synth

A simple drone synthesizer for people with little music or synth knowledge: beautiful dark, ominous drones, with a simple pulse if wanted. No house music. The user is designer and customer; you are the engineer. Read PLAN.md too.

## Rules of working
- The app must run after every change. Make one change at a time and say how to try it.
- Requirements may change at any time. Record changes in PLAN.md.
- Commit each version the user accepts (`git init` first if there is no repository).
- You cannot hear the app. Ask the user what they hear.

## Design rules
- Minimal, near-monochrome, precise and sharp. No blur. Very thin lines, minimal sliders.
- One mood slider, from Ominous to Longing. (The earlier four moods and map regions live in `full/`.)
- The user draws on the map; drawn lines are smooth.
- Every setting is visible: Fog = more echo rings, Unease = wobble, Weight = larger core, Pulse = stronger beat. Weight and Pulse show on the circle only. The ring shows the bass note: its shape and size. Whatever happens in the sound has a visual counterpart.
- A terminal at the side shows musical and technical output.

## Code
- Plain HTML, CSS and JavaScript. No framework, no build step.
- Main page = drawing proof of concept (see PLAN.md). `synth.js`: state, line geometry. `audio.js`: the drone. `app.js`: page updates and input. `terminal.js`: live readings and log at the side, `graphs.js`: the three graphs above them; real values only. `style.css`: look.
- Version: `<meta name="version">` in `index.html`, date and a short name (at most 28 characters). Update it with every change to the app; the terminal shows it.
- `MANUAL.md`: how to play the synth, for people and for the musician. Update it with every change to the app.
- `listen/`: plays written performances through the real synth and describes the sound. `listen/ears.md`: record what the user says about a sound.
- `.claude/agents/`: two critics who play the synth. `musician`: a working producer. `consumer`: plays at home for fun. Pass on their verdicts undiluted, including what is unwelcome. To compare them, ask both the same question and do not tell either what the other or the user thinks. Save every verdict in full in `docs/reviews/DATE.md`, with the version they played; the critics do not read these.
- `full/`: the earlier full design (moods, regions, sliders, terminal), set aside and without sound.
- Audio uses the Web Audio API and reads from `synth.state`. Start the AudioContext from a user gesture.

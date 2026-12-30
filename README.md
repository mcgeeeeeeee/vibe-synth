# vibe-synth

A drone synth you play by drawing one line. No music knowledge needed.

**[Play it in your browser](https://mcgeeeeeeee.github.io/vibe-synth/)**

![A drawn line on a black canvas, blue where it was drawn slowly and orange where it was drawn fast, with live graphs at the side](docs/screenshot.png)

Press anywhere and draw: the sound follows your hand. Let go, and it keeps travelling along your line, at the speed you drew it.

- **Left to right** goes from dark to bright.
- **Bottom to top** goes from a deep rumble to high voices.
- **Slow drawing** gives slow change. The line shows it: blue is slow, orange is fast.
- **End near your starting point** and the line becomes a loop.
- **Ominous to Longing** changes the mood, and **Pulse** adds a soft, low throb that your line falls in step with.

Use headphones or large speakers. Much of the sound is too deep for a laptop.

## Try it

[Open it in your browser](https://mcgeeeeeeee.github.io/vibe-synth/). To run it on your own computer, download this repository and open `index.html`. There is nothing to install or build.

It is developed and tested in Chrome on Windows. Other browsers and touch screens have not been tested yet.

The [manual](MANUAL.md) explains every control.

## Where it stands

This is an early version. It plays a single drone on D, with one line at a time. You cannot save or export a sound yet, and it is not a plugin for music software. The [plan](PLAN.md) shows what is being considered.

## How it is made

Plain HTML, CSS and JavaScript with the Web Audio API. All sound is generated live, without samples. It is designed by Jürgen Rehak and built with Claude Code.

`listen/` contains a small test bench: it plays written performances through the real synth and turns them into a recording, a report and a picture of the sound. The manual describes the format.

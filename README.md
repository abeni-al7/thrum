# Thrum

Thrum measures how a thing shakes from an ordinary film of it. Open a few seconds of video, and it says how many times a second, how far and where, and shows the movement large enough to see.

Live: https://thrum-video.vercel.app

![Thrum demo](docs/media/thrum-demo.gif)

In the recording the measuring is shown faster than it is.

## The problem

A shake of a twentieth of a pixel is in the film, but nobody can see it. Research programs can enlarge it, and they need a set-up computer and give a picture but no number. Phone apps that measure vibration want the phone to lie on the machine.

There is also a trap. A phone takes 30 pictures a second, and a drum that turns 22.7 times a second looks in those pictures exactly as if it turned 7.3 times. The picture cannot tell the two apart, and most tools do not mention it.

## What it does

- Follows some 900 places of the picture from frame to frame, to about a hundredth of a pixel.
- Takes out the trembling of a camera held in hand, by measuring against the part of the scene that stands still.
- Finds every steady movement, with its rate, its doubt, its size and the places where it happens. Both halves of the film have to agree, so a bump or a passing shadow does not count.
- Asks the sound. A machine that shakes 22.7 times a second hums at two, three, four times that, and these tones name the true rate. If the sound does not settle it, Thrum lists the rates it could be.
- Says when a "shake" may be a lamp, a display, or the camera.
- Keeps overtones with the movement they belong to, also those that are too fast for the film and show up somewhere else.
- Draws the movement enlarged up to 1,000 times, as a slow loop or over the film itself, and saves the loop as a film and the numbers as a table.
- With a known length in the picture, gives sizes in millimetres.

The film is read in the browser tab. It is not uploaded.

## How well it works

| What | Result |
|---|---|
| 48 drawn films of 6 seconds with film noise, a part that swings 0.02 to 1 pixel | the rate was found in all 48, always within the stated doubt; nothing else was reported but overtones |
| 60 drawn movements of 0.033 pixels under noise of 0.03 | all found; the truth lies within the stated doubt in at least 56 |
| 60 films of noise and slow drift alone | at most 2 reports of something that is not there |
| A washing machine filmed by hand at 120 pictures a second | 22.75 a second from the picture alone |
| The same film cut down to 30 pictures a second | the picture shows 7.25, the sound picks 22.75 |
| A seconds pendulum in a clock | 1.001 a second, give or take 0.001 |

In the washing machine film the sound gives 22.66 and the picture 22.75. The two clocks of that file differ by 0.4 percent, probably since it was converted. The page shows 22.8 and counts the difference as doubt.

The sound check was also tried with 200 made-up rates on five other soundtracks. It named a rate twice where it should not have. One was the hum of the mains, which is now left out.

## Run it

Node 22.18 or newer.

```
npm install
npm run dev
npm test
```

With the site running, `npm run check -w web` goes through it like a visitor in a real browser, with films it draws itself.

## Limits

- It sees movement across the picture, not towards the camera.
- A surface without marks gives nothing to hold on to. A sticker helps.
- Very small movements come out too large: at 0.02 pixels the size was typically a third too high, because noise adds to it. The rate is not affected.
- The stated doubt is measured against the clock of the film. If a program changed the film's times, the rate is wrong by as much.
- Steady but short things are missed: a movement must last through both halves of the film.
- The sound can name the wrong rate if something else in the room hums.
- Films are stored with loss. Below 0.02 pixels nothing is reported, and nothing less than a tenth as large as a stronger movement in the same place.
- The browser has to be able to unpack the film. Some phones write HEVC, which Firefox and some Linux browsers cannot read.
- It gives a first look. It is not a calibrated instrument, and nothing about safety should rest on it.

## How it is made

`core/` is plain TypeScript without dependencies: the tracker, the camera, the spectrum, the sound. `web/` is React and WebGL; [mediabunny](https://mediabunny.dev) unpacks the film. [How the parts work together](docs/ARCHITECTURE.md) and [why it is built this way](docs/adr/).

Related work: [Eulerian and phase-based video magnification](https://people.csail.mit.edu/nwadhwa/phase-video/) from MIT made the idea known. [video2vibes](https://github.com/tbreunung/video2vibes) from the University of Wisconsin-Madison measures one marked spot live with a webcam, for teaching.

The example films are from Wikimedia Commons, see [CREDITS](web/public/examples/CREDITS.md).

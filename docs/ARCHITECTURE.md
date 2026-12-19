# How Thrum works

## From a film to a result

1. `web/src/lib/read.worker.ts` unpacks the film with the browser's own decoder and the true time of each picture. Every picture is drawn at 640 pixels on its longer side and turned to grey.
2. Up to eight copies of `track.worker.ts` share the picture by rows. Each has a `Tracker` (`core/src/track.ts`) that answers, for every cell, how far the first picture has to be moved to look like this one. At most six pictures wait in line, so a long film does not fill the memory.
3. `gather` (`core/src/motion.ts`) puts the answers together. Places that were lost in more than a tenth of the pictures are dropped.
4. `steady` fits the movement of the camera and takes it out.
5. `analyse` (`core/src/rhythm.ts`) looks for rhythms. If the camera moved more than 0.3 pixels, this is done without its movement, otherwise with it. The other way follows after the page is shown.
6. `listen` (`core/src/sound.ts`) asks the sound about each rhythm.
7. The page gets one `Reading` with the film measured one way, and soon after a `View` with the other. `field` (`core/src/field.ts`) turns a rhythm into a movement for every cell, and `web/src/lib/warp.ts` bends the picture with it in WebGL.

## The tracker

Near the right answer, the difference between two pictures is the slope of the picture times the shift. So the shift comes out of one weighted sum over a window of 23 by 23 pixels (Lucas and Kanade). The weights depend on the first picture only and are worked out once.

Before that, whatever a change of brightness or contrast could explain is taken out of the weights. A lamp that flickers therefore does not look like a shake.

A window that shows a straight edge cannot tell movement along the edge. It gives one direction instead of two, and is never asked for the other.

If a window does not fit, it is looked for in smaller copies of the picture first, and then where most of the others went. Jumps up to about seven pixels between two pictures come out exact. After one of 16 pixels a few places are some tenths off.

## The camera

A camera that moves and turns a little shifts a flat scene in a way that takes eight numbers to describe. They are fitted to all places at once. Then the places that do not go along are trusted less, and the fit is repeated eight times, with one trust for each place over the whole film. What moves on its own loses its say.

## Finding a rhythm

- Phones take pictures at uneven steps, and files round the times. Each picture is put on the nearest place of an even grid, and the small rest is made good inside the transform (`core/src/waves.ts`).
- For each place, a frequency counts by how far it stands above the frequencies around it.
- Places are judged in groups of three by three. A group has to stand out six times.
- The first and the second half of the film are looked at on their own. They have to show the same places moving in the same directions, in step.
- Each rhythm found is taken out before the next is judged, because the flanks of a strong wave look like weaker ones.
- The doubt has two parts: noise, and how far the wave gets out of step from one quarter of the film to the next.

## What is kept private

There is no server. The page may only load from its own address (`web/vercel.json`), so a film cannot leave by accident. File names go into the saved table, and a name that a spreadsheet would run as a formula is made harmless.

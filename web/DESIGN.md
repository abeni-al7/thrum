---
name: Thrum
description: A poster for each rhythm in a film, with its number at monumental size and its bars across the page.
colors:
  ink: "#101312"
  paper: "#fff"
  green: "#35b57f"
  coral: "#ff7a59"
  sky: "#63b3ea"
  ochre: "#f0b429"
  lilac: "#b7a0f2"
  pink: "#ff9dc0"
  lime: "#c2d644"
  aqua: "#45c8c6"
  sand: "#d8c08c"
  mint: "#a4e3bd"
  steel: "#a8b9cc"
  clay: "#dc9c7c"
  plain: "#dfe4e1"
typography:
  display:
    fontFamily: "Host Grotesk Variable, sans-serif"
    fontSize: "clamp(5rem, 13vw, 11.75rem)"
    fontWeight: 700
    lineHeight: 0.8
    letterSpacing: "-0.03em"
  display-long:
    fontFamily: "Host Grotesk Variable, sans-serif"
    fontSize: "clamp(4rem, 9.6vw, 8.75rem)"
    fontWeight: 700
    lineHeight: 0.8
    letterSpacing: "-0.03em"
  name:
    fontFamily: "Host Grotesk Variable, sans-serif"
    fontSize: "clamp(5rem, 13vw, 11rem)"
    fontWeight: 700
    lineHeight: 0.95
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Host Grotesk Variable, sans-serif"
    fontSize: "clamp(1.5rem, 2.4vw, 2.25rem)"
    fontWeight: 650
    lineHeight: 1.1
    letterSpacing: "-0.02em"
  poster-number:
    fontFamily: "Host Grotesk Variable, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Host Grotesk Variable, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 650
    lineHeight: 1.1
    letterSpacing: "-0.02em"
  lead:
    fontFamily: "Host Grotesk Variable, sans-serif"
    fontSize: "clamp(1.25rem, 1.9vw, 1.625rem)"
    fontWeight: 500
    lineHeight: 1.3
  body:
    fontFamily: "Host Grotesk Variable, sans-serif"
    fontSize: "1rem"
    fontWeight: 450
    lineHeight: 1.45
  label:
    fontFamily: "Host Grotesk Variable, sans-serif"
    fontSize: "1rem"
    fontWeight: 650
    lineHeight: 1.45
  aside:
    fontFamily: "Host Grotesk Variable, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 450
    lineHeight: 1.45
rounded:
  none: "0"
spacing:
  tight: "0.5rem"
  snug: "0.75rem"
  step: "1rem"
  block: "1.25rem"
  section: "3rem"
  edge: "clamp(1rem, 3.2vw, 3rem)"
components:
  button-main:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "0.5rem 1.1rem"
  button-main-hover:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
  button-open:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.none}"
    padding: "1rem 1.75rem"
  button-plain:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "0.5rem 1.1rem"
  button-plain-hover:
    backgroundColor: "{colors.paper}"
  choice:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "0 0.6rem"
  choice-chosen:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
  small-poster:
    backgroundColor: "{colors.coral}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "0.75rem 0.75rem 0"
  small-poster-current:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.coral}"
  field:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "0 0.5rem"
    height: "2.75rem"
  message:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "0.75rem 1rem"
---

# Design System: Thrum

## Overview

**Creative North Star: "One poster for each rhythm"**

Thrum looks like the Swiss concert posters of the 1950s. One flat colour covers the whole page, black and white bars run across it, and a large grotesque stands at the left edge. A rhythm found in a film gets a poster of its own: its number, the film hung beside it, and its bars below. The other rhythms wait as small posters and are one step away. Choosing one repaints the page.

The bars are the signature, and they carry a fact. One second is as wide as the page, with one bar for each swing in it. Slow and fast things therefore look as different as they are, without a scale to read. In the enlarged loop, the bars sway at the same place in the wave as the picture above them.

It is a tool, so the poster never gets in the way of the reading. The number comes first, then how sure it is, then what speaks against it. Controls are plain, square and worded. The film is the only place with shading, texture and many colours.

**Key Characteristics:**

- One flat ground for the whole page, changed with the rhythm.
- Ink and white for everything else.
- The number at monumental size, with its doubts written out beside the film.
- Bars that can be counted.
- One type family, set flush left.
- Two-pixel ink lines, square corners, no shadows on the page.

## Colors

Twelve clear, mid-bright poster colours, each used alone as a ground, under one ink and one white.

### Primary
- **Poster Green** (`green`): the ground of the first page, of the measuring page and of the first rhythm in every film. It is also the ground of the favicon.

### Secondary
The grounds of the rhythms after the first, always taken in this order:

- **Coral** (`coral`): the second rhythm.
- **Sky** (`sky`): the third.
- **Ochre** (`ochre`): the fourth.
- **Lilac** (`lilac`): the fifth.
- **Pink** (`pink`): the sixth.
- **Lime** (`lime`): the seventh.
- **Aqua** (`aqua`): the eighth.
- **Sand** (`sand`): the ninth.
- **Mint** (`mint`): the tenth.
- **Steel** (`steel`): the eleventh.
- **Clay** (`clay`): the twelfth. After it the order begins again with green.

### Neutral
- **Ink** (`ink`): text, bars, lines, focus rings, filled buttons and anything chosen. It is a black with a trace of green.
- **Paper** (`paper`): the gaps between bars, text on ink, the hover fill, fields and messages.
- **Plain Grey** (`plain`): the ground when nothing in the film shakes steadily. No rhythm means no poster colour.

### Named Rules

**The One Ground Rule.** The page has one ground at a time and all of it takes that colour, the bar of a phone browser included. Other grounds appear only on the small posters of other rhythms. Overtones keep the ground of the rhythm they belong to.

**The Ink On Ground Rule.** Text on a ground is ink. The lowest contrast is 7.2 to 1, on green. White text stands only on ink: on the grounds it reaches 2.6 to 1 at best.

**The Colour Is Never Alone Rule.** A ground tells rhythms apart only together with the number and the bars. Errors and doubts have no colour of their own. They are told in words, with a white panel or a line.

## Typography

**Display Font:** Host Grotesk Variable (with sans-serif)
**Body Font:** Host Grotesk Variable (with sans-serif)

**Character:** One sturdy, slightly warm grotesque does everything. Size and weight carry the rank, from a number as wide as its column down to a note. Figures are tabular throughout.

### Hierarchy
- **Display** (`display`): the number of the rhythm on the poster. A number of more than five characters takes `display-long` so that it stays in its column. Up to 860px wide the two become clamp(4.5rem, 27vw, 10rem) and clamp(3.75rem, 23vw, 9rem).
- **Name** (`name`): the word "thrum" on the first page. In the top bar of a result it returns at 1.75rem.
- **Headline** (`headline`): "times a second", in the same heading as the number.
- **Poster number** (`poster-number`): the number on a small poster.
- **Title** (`title`): section headings, and the name of the film while it is measured.
- **Lead** (`lead`): the sentence under the name, at most 30em wide.
- **Body** (`body`): running text and notes, at most 66ch wide. The facts under the number stand at 1.125rem.
- **Label** (`label`): the text on buttons, and the summary that opens more rates. Labels beside checkboxes and sliders use 550.
- **Aside** (`aside`): captions, credits and the small print of the measurement.

### Named Rules

**The Number First Rule.** Nothing on a poster comes near the size of its number. The unit stands under it, and the minute rate with its doubt comes next.

**The Open Point Rule.** The decimal point of a large number has a little extra room on both sides (0.03em). 2.39 must not be read as 239.

**The Lower Case Name Rule.** Only the name is set in lower case, where it stands as the wordmark. Everything else is in sentence case, and Thrum has its capital within a sentence.

## Layout

Everything hangs from the left edge. The margin is the `edge` step, which grows with the window, and the same step separates the columns. There is no outer container: the ground and the bars always run the full width.

The poster has two columns, 5 parts for the words and 8 for the film. The number and its facts stand at the top left with the notes below, and the film fills the right column beside both. The bars of one second follow, then the small posters, the measured trace and the buttons to save. Small posters fill a grid of columns at least 9.5rem wide with 1rem between them.

The first page starts with a field of bars, clamp(9rem, 30vh, 18rem) high. The name and the lead take 7 parts of the width below it, and the button to open a film takes 5. Three examples stand in equal columns, and the advice for filming has 4 parts for its heading and 8 for its text.

At 860px and below all of these become one column. On the poster the order is number, film, notes. The examples turn into rows with the picture at the left, and the bars of one second go from 7.5rem to 5rem high. Controls wrap rather than shrink. On a touch device the hint about dropping a file is left out.

### Named Rules

**The Flush Left Rule.** Headings, text, films and groups of controls start at the left of their column. Empty room falls to the right. The largest type is drawn back by about 0.04em so that its stem meets the margin.

**The Full Width Second Rule.** The bars of the chosen rhythm always run from one side of the window to the other. Their width is the second, so it never gets a margin.

## Elevation & Depth

The page is flat, as if printed in one pass. There are no shadows, blurs or see-through layers. Order comes from size, from the ground against white and ink, and from lines.

Marks on top of the film are the one special case, since they must be seen on any picture. They pair white with ink: the ends of the ruler are white with an ink outline, and the keyboard cross is white with a one-pixel ink halo. The halo serves legibility only and has no place on the page itself.

## Shapes

Corners are square everywhere, on buttons, fields, checkboxes, the slider handle, pictures and panels. Lines are two pixels of ink. They frame what can be pressed, and they separate one note from the next.

Form repeats the bar. The slider handle is a small upright bar on a line, progress is fifty bars that rise one after another, and a checked box holds a smaller solid square.

Circles appear only as data on the film: dots that mark what moves, larger where it moves more, and the two ends of the ruler. The mark in front of a closed summary is a plus drawn from two lines, and a minus when open. The app has no icons otherwise, and its controls carry words.

### Named Rules

**The Square Rule.** Interface parts have no radius. Something round on the screen is a measurement or a part of the film.

## Components

### Buttons
Solid, square and worded.

- **Shape:** square, at least 2.75rem high, with a two-pixel ink border.
- **Main:** ink with white text. It leads its group: open, play or stop, use, save.
- **Open a film:** the main button at 1.5rem text and more padding. It turns white while a file is held over the page.
- **Plain:** no fill, ink text and border, for everything of second rank.
- **Text:** an underlined phrase inside a sentence. Its underline grows to three pixels on hover.
- **Hover:** main and plain both fill with white and ink text. The change is immediate.
- **Focus:** a three-pixel ink outline, three pixels away. It is the same on every control, except on the picture, where it lies against the edge.
- **Disabled:** 0.6 opacity.

### Choices
Small square buttons for other possible rates and for overtones.

- **Style:** ink border, no fill, weight 600, at least 2.75rem in both directions.
- **State:** white on hover, ink with white text when chosen.

The switch between the slow swing and the film itself joins two choices within one border. The half that is on is ink with white text.

### Cards / Containers
There are no general cards. The two things that resemble them have their own work.

- **Small poster:** a miniature of a rhythm's poster, on its own ground, with number, size and bars inside a two-pixel border. It fills with white on hover. The one that is open has an ink upper part with text in its ground colour.
- **Example:** a picture with a bold title and a line of text, without a frame. On hover an ink frame of eight pixels grows around the picture in 0.15s.

### Inputs / Fields
- **Text field:** white, with a two-pixel ink border and 2.75rem high.
- **Checkbox:** 1.35rem square with an ink border. When checked it holds an ink square with a rim of ground around it.
- **Slider:** a two-pixel ink line with an upright handle, 0.875rem by 1.75rem. Its value is written out above it, as in "Enlarged 5 times".
- **Error:** a white panel with an ink border and weight 550. It says what is wrong and what can be done.
- **Ruler:** a white panel joined to the lower edge of the film. It asks for one thing at a time.

### Navigation
The top bar holds the name in lower case, the film's name beside it, and the controls for the film at the right. It wraps on a phone and does not stay when the page scrolls. The small posters lead from one rhythm to the next. Choosing one moves the focus and the view back to the number, smoothly unless less motion is asked for.

### The bars
Ink bars on white, each half a period wide. In the poster they hang between two ink lines with a caption below. They sway by 0.22 of a period in step with the picture, and stop when it stops. On small posters they stand still.

The first page has the only decorative bars: a progression in which each step is 0.82 of the one before. They move for about three seconds and rest. While a film is measured, fifty bars rise from the bottom of a white strip as the work goes on.

### The film
The film hangs on the ground without a frame, in its own proportions. A loop shows one swing in 1.4 seconds, however fast the real one is. The enlargement is always written beside it and goes into the saved film as a caption in white on ink. Play and stop come first among the controls. The loop starts by itself, except for people who ask for less motion.

### Notes
Each doubt is a short paragraph under its own ink line. The one that changes the number is heavier (550), not coloured. Notes stand beside the film and are not hidden behind a symbol.

### The trace
The measured movement is one two-pixel ink line straight on the ground, without axes or fill. The caption gives its length in time and its largest distance in words.

## Do's and Don'ts

### Do:
- **Do** set the ground of the whole page through the one ground property, and the colour of the browser bar with it.
- **Do** take grounds in their given order, so that the first rhythm is always green.
- **Do** keep text on a ground in ink, and put white text only on ink.
- **Do** draw one bar for each swing in a second, with bar and gap equally wide.
- **Do** write the doubt of a number and the factor of an enlargement in words, next to what they concern.
- **Do** show a chosen state by filling with ink, and hover on what is not chosen by filling with white.
- **Do** keep framed buttons, fields and checkbox rows at least 2.75rem high, and give every control the same three-pixel focus outline.
- **Do** let the moving picture be stopped, and let it stand still at first for people who ask for less motion.

### Don't:
- **Don't** put a second ground on the page, except on the small posters.
- **Don't** give errors, warnings or doubts a colour of their own.
- **Don't** round corners, add shadows or lay gradients over the ground.
- **Don't** centre headings, text or the film on the page.
- **Don't** add a second typeface, or set labels in capitals.
- **Don't** let bars stand for something that cannot be counted. The progression on the first page is the only decoration of this kind.
- **Don't** let more than the film and its bars move once a result is open.

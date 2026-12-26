// The scoreboard image on a 2D canvas, in the night colors.
import { colors, radius, sizing } from "@/styles/tokens";
import { drawFriendPicture } from "./drawFriendPicture";
import type { ImageContent } from "./imageContent";
import {
  HEADER,
  HEIGHT,
  INSIDE,
  layoutScoreboard,
  MARGIN,
  WIDTH,
  writer,
  type Card,
  type ImageFonts,
  type TextBlock,
  type Writer,
} from "./layoutScoreboard";

type Context = CanvasRenderingContext2D;

/** The page's pixels are about a third of the image's. */
const SCALE = 3;

function write(
  context: Context,
  block: TextBlock,
  x: number,
  y: number,
  align: CanvasTextAlign = "left",
) {
  context.font = block.font;
  context.fillStyle = block.color;
  context.textAlign = align;
  context.textBaseline = "middle";
  block.lines.forEach((line, index) => {
    context.fillText(line, x, y + (index + 0.5) * block.lineHeight, INSIDE);
  });
}

function disc(context: Context, x: number, y: number, r: number, fill: string) {
  context.fillStyle = fill;
  context.beginPath();
  context.arc(x, y, r, 0, 2 * Math.PI);
  context.fill();
}

/** A crescent moon and a few stars, in the corner the header leaves free. */
function drawSky(context: Context) {
  const x = WIDTH - MARGIN - 68;
  const y = MARGIN + 78;
  disc(context, x, y, 62, colors.moon);
  disc(context, x - 28, y - 18, 54, colors.background);
  const stars = [
    [-150, -38, 5],
    [-108, 46, 3],
    [-214, 20, 3],
    [52, 82, 4],
  ];
  for (const [left, top, size] of stars) {
    disc(context, x + left, y + top, size, colors.textMuted);
  }
}

function drawHeader(
  context: Context,
  text: Writer,
  content: ImageContent,
): void {
  const parts = [
    text(content.appName, INSIDE, {
      size: 40,
      color: colors.moon,
      heading: true,
    }),
    text(content.heading, INSIDE, {
      size: 90,
      color: colors.text,
      heading: true,
    }),
    text(content.date, INSIDE, { size: 36, color: colors.textMuted }),
  ];
  let y = MARGIN;
  for (const part of parts) {
    write(context, part, MARGIN, y);
    y += part.height;
  }
}

function box(context: Context, y: number, height: number, inset: number) {
  const left = MARGIN + inset;
  const right = MARGIN + INSIDE - inset;
  const top = y + inset;
  const bottom = y + height - inset;
  const corner = radius.surface * SCALE;
  context.beginPath();
  context.moveTo(left + corner, top);
  context.arcTo(right, top, right, bottom, corner);
  context.arcTo(right, bottom, left, bottom, corner);
  context.arcTo(left, bottom, left, top, corner);
  context.arcTo(left, top, right, top, corner);
  context.closePath();
}

function drawCard(
  context: Context,
  card: Card,
  photo: HTMLImageElement | null,
  y: number,
) {
  const { friend, name, place, points, picture, padding, height } = card;
  // The moon's thick edge marks who is ahead, as on the page.
  const edge = friend.first ? sizing.focusRing * SCALE : sizing.border * SCALE;
  context.fillStyle = colors.surface;
  box(context, y, height, 0);
  context.fill();
  context.strokeStyle = friend.first ? colors.moon : colors.borderStrong;
  context.lineWidth = edge;
  box(context, y, height, edge / 2);
  context.stroke();

  const left = MARGIN + padding;
  drawFriendPicture(context, friend.picture, photo, {
    x: left,
    y: y + (height - picture) / 2,
    size: picture,
  });
  const text = left + picture + padding;
  const right = MARGIN + INSIDE - padding;
  const second = card.below ? points.height : place.height;
  const top = y + (height - name.height - second) / 2;
  write(context, name, text, top);
  // Smaller than the points, a place below a long name is level with them.
  const drop = card.below ? (points.height - place.height) / 2 : 0;
  write(context, place, text, top + name.height + drop);
  const middle = y + (height - points.height) / 2;
  const level = card.below ? top + name.height : middle;
  write(context, points, right, level, "right");
}

/** `photos` follow the friends; null where the substitute stands. */
export function drawScoreboard(
  context: Context,
  content: ImageContent,
  photos: readonly (HTMLImageElement | null)[],
  fonts: ImageFonts,
) {
  context.fillStyle = colors.background;
  context.fillRect(0, 0, WIDTH, HEIGHT);
  drawSky(context);
  const text = writer(context, fonts);
  const layout = layoutScoreboard(text, content);
  drawHeader(context, text, content);

  let y = MARGIN + HEADER + layout.gap;
  write(context, layout.sentence, MARGIN, y);
  y += layout.sentence.height + layout.gap;
  layout.cards.forEach((card, index) => {
    drawCard(context, card, photos[index], y);
    y += card.height + layout.cardGap;
  });
  write(context, layout.rules, MARGIN, y - layout.cardGap + layout.gap);
}

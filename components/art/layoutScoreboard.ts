// Where each text of the scoreboard image goes. Sizes shrink together, down to
// what can still be read on a phone, until everything fits.
import { colors, typography } from "@/styles/tokens";
import type { ImageContent, ImageFriend } from "./imageContent";
import { wrapText } from "./wrapText";

export const WIDTH = 1080;
export const HEIGHT = 1350;
export const MARGIN = 56;
export const INSIDE = WIDTH - 2 * MARGIN;
/** The header's height: the app's name, the title and the date. */
export const HEADER = 214;
/** Kept for the points beside a short name: "20 pontos" fits in it. */
const POINTS_COLUMN = 310;

/** `heading`: the app's heading font, or the system's while it is not there. */
export type ImageFonts = { heading: string };

export type TextBlock = {
  lines: string[];
  font: string;
  color: string;
  lineHeight: number;
  height: number;
};

export type Card = {
  friend: ImageFriend;
  name: TextBlock;
  place: TextBlock;
  points: TextBlock;
  /** The name takes a line of its own, above the place and the points. */
  below: boolean;
  picture: number;
  padding: number;
  height: number;
};

export type Layout = {
  sentence: TextBlock;
  cards: Card[];
  rules: TextBlock;
  cardGap: number;
  /** Between the header, the sentence, the cards and the rules. */
  gap: number;
};

type Style = { size: number; color: string; heading?: boolean; bold?: boolean };

export type Writer = (text: string, width: number, style: Style) => TextBlock;

export function writer(
  context: CanvasRenderingContext2D,
  fonts: ImageFonts,
): Writer {
  return (text, width, { size, color, heading, bold }) => {
    const weight = heading || bold ? 700 : 400;
    const family = heading ? fonts.heading : typography.fontFamily;
    const font = `${weight} ${Math.round(size)}px ${family}`;
    context.font = font;
    const measure = (piece: string) => context.measureText(piece).width;
    const lines = wrapText(text, width, measure);
    const lineHeight = Math.round(size * 1.25);
    const height = lines.length * lineHeight;
    return { lines, font, color, lineHeight, height };
  };
}

type Sized = (base: number, least: number) => number;

/**
 * Name and place beside the picture, and the points to their right. A name too
 * long for that takes the whole width, with the points on the place's line.
 */
function card(write: Writer, friend: ImageFriend, sized: Sized): Card {
  const picture = sized(136, 88);
  const padding = sized(28, 16);
  const width = INSIDE - picture - 3 * padding;
  const lit = friend.first ? colors.moon : null;
  const points = write(friend.points, width / 2, {
    size: sized(64, 40),
    color: lit ?? colors.text,
    heading: true,
  });
  const place = write(friend.place ?? "", width / 2, {
    size: sized(40, 30),
    color: lit ?? colors.textMuted,
    heading: true,
  });
  const named = (room: number) =>
    write(friend.name, room, {
      size: sized(52, 32),
      color: colors.text,
      bold: true,
    });
  const beside = named(width - POINTS_COLUMN);
  const below = beside.lines.length > 1;
  const name = below ? named(width) : beside;
  const text = name.height + (below ? points.height : place.height);
  const height = Math.max(picture, text) + 2 * padding;
  return { friend, name, place, points, below, picture, padding, height };
}

function layoutAt(write: Writer, content: ImageContent, scale: number) {
  const sized: Sized = (base, least) => Math.max(least, base * scale);
  const sentence = write(content.sentence, INSIDE, {
    size: sized(50, 32),
    color: colors.text,
    bold: true,
  });
  const cards = content.friends.map((friend) => card(write, friend, sized));
  const rules = write(content.rules, INSIDE, {
    size: sized(34, 30),
    color: colors.textMuted,
  });
  const cardGap = sized(20, 12);
  const gap = sized(32, 16);
  const height =
    2 * MARGIN +
    HEADER +
    sentence.height +
    cards.reduce((sum, each) => sum + each.height, 0) +
    cardGap * (cards.length - 1) +
    rules.height +
    3 * gap;
  return { layout: { sentence, cards, rules, cardGap, gap }, height };
}

/** The largest layout that fits; room left over goes between the parts. */
export function layoutScoreboard(write: Writer, content: ImageContent): Layout {
  let scale = 1;
  let tried = layoutAt(write, content, scale);
  while (tried.height > HEIGHT && scale > 0.5) {
    scale -= 0.04;
    tried = layoutAt(write, content, scale);
  }
  const { layout, height } = tried;
  const spare = Math.max(0, HEIGHT - height) / 3;
  return { ...layout, gap: layout.gap + spare };
}

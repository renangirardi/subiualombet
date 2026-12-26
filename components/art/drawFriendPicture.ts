// A friend's picture on a canvas: the photo, or the substitute of
// FriendSubstitute, in the same colors and proportions.
import { friendInitials } from "@/lib/friends/friendInitials";
import { colors, sizing, typography } from "@/styles/tokens";
import { GHOST } from "./ghostShape";
import type { ImageFriend } from "./imageContent";

// By list position, as in FriendSubstitute.
const FILLS = [
  colors.primary,
  colors.success,
  colors.textMuted,
  colors.moon,
] as const;

type Circle = { x: number; y: number; size: number };

function circle(context: CanvasRenderingContext2D, at: Circle, inset = 0) {
  const radius = at.size / 2;
  context.beginPath();
  context.arc(at.x + radius, at.y + radius, radius - inset, 0, 2 * Math.PI);
}

function paint(
  context: CanvasRenderingContext2D,
  at: Circle,
  color: string,
): void {
  context.fillStyle = color;
  context.fillRect(at.x, at.y, at.size, at.size);
}

/** The middle square of the photo, as `object-fit: cover` shows it. */
function drawPhoto(
  context: CanvasRenderingContext2D,
  photo: HTMLImageElement,
  at: Circle,
) {
  const side = Math.min(photo.naturalWidth, photo.naturalHeight);
  const left = (photo.naturalWidth - side) / 2;
  const top = (photo.naturalHeight - side) / 2;
  // Shows through a transparent photo.
  paint(context, at, colors.surface);
  context.drawImage(photo, left, top, side, side, at.x, at.y, at.size, at.size);
}

function drawGhost(context: CanvasRenderingContext2D, at: Circle) {
  const [x, y, width] = GHOST.viewBox.split(" ").map(Number);
  context.translate(at.x, at.y);
  context.scale(at.size / width, at.size / width);
  context.translate(-x, -y);
  context.fillStyle = colors.text;
  context.fill(new Path2D(GHOST.body));
  context.fillStyle = colors.background;
  for (const eye of GHOST.eyes) {
    context.beginPath();
    context.ellipse(eye.cx, eye.cy, eye.rx, eye.ry, 0, 0, 2 * Math.PI);
    context.fill();
  }
  context.fill(new Path2D(GHOST.mouth));
}

function drawSubstitute(
  context: CanvasRenderingContext2D,
  picture: ImageFriend["picture"],
  at: Circle,
) {
  const { listPosition, name } = picture;
  const initials = friendInitials(name);
  const own = listPosition === null ? colors.surface : FILLS[listPosition];
  paint(context, at, initials ? own : colors.surface);
  if (!initials) return drawGhost(context, at);
  context.fillStyle = listPosition === null ? colors.text : colors.onPrimary;
  context.font = `700 ${Math.round(at.size * 0.38)}px ${typography.fontFamily}`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(initials, at.x + at.size / 2, at.y + at.size * 0.52);
}

export function drawFriendPicture(
  context: CanvasRenderingContext2D,
  picture: ImageFriend["picture"],
  photo: HTMLImageElement | null,
  at: Circle,
) {
  const border = (at.size * sizing.photoBorder) / sizing.photo;
  context.save();
  circle(context, at);
  context.clip();
  if (photo) drawPhoto(context, photo, at);
  else drawSubstitute(context, picture, at);
  context.restore();

  context.strokeStyle = colors.moon;
  context.lineWidth = border;
  circle(context, at, border / 2);
  context.stroke();
}

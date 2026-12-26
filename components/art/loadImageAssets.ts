// The photos and the heading font of the scoreboard image. Together they have a
// few seconds; the image is then made with what has arrived.
import { typography } from "@/styles/tokens";
import type { ImageFonts } from "./layoutScoreboard";

export const WAIT_MS = 5_000;
// Any size loads the font.
const SAMPLE_SIZE = 90;

/**
 * A photo the canvas may use: asked for with CORS and no cookies, so that only
 * one whose host allows it loads, and with no referrer. Asked for afresh, since
 * the browser may hold the page's copy, which came without that permission.
 * Null when refused.
 */
async function loadPhoto(url: string): Promise<HTMLImageElement | null> {
  let local: string | undefined;
  try {
    const answer = await fetch(url, {
      mode: "cors",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      cache: "reload",
    });
    if (!answer.ok) return null;
    local = URL.createObjectURL(await answer.blob());
    const photo = new Image();
    photo.src = local;
    await photo.decode();
    return photo.naturalWidth > 0 ? photo : null;
  } catch {
    return null;
  } finally {
    if (local) URL.revokeObjectURL(local);
  }
}

/** `next/font` gives the family a name of its own, in this CSS variable. */
function headingFamily(): string {
  return getComputedStyle(document.documentElement)
    .getPropertyValue("--font-grandstander")
    .trim();
}

/** The canvas does not wait for a font: it is loaded before any drawing. */
async function loadFont(family: string, text: string): Promise<void> {
  if (!family) return;
  try {
    // The text picks the subsets of the font to fetch.
    await document.fonts?.load(`700 ${SAMPLE_SIZE}px ${family}`, text);
  } catch {
    // The system font stands in.
  }
}

export type ImageAssets = {
  photos: (HTMLImageElement | null)[];
  fonts: ImageFonts;
};

/** `headingText`: all that is written in the heading font. */
export async function loadImageAssets(
  urls: readonly (string | null)[],
  headingText: string,
): Promise<ImageAssets> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), WAIT_MS);
  });
  const family = headingFamily();
  const [photos] = await Promise.all([
    Promise.all(
      urls.map((url) => (url ? Promise.race([loadPhoto(url), late]) : null)),
    ),
    Promise.race([loadFont(family, headingText), late]),
  ]);
  clearTimeout(timer);
  const system = typography.fontFamily;
  return {
    photos,
    fonts: { heading: family ? `${family}, ${system}` : system },
  };
}

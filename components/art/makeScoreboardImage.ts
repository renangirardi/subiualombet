import { drawScoreboard } from "./drawScoreboard";
import type { ImageContent } from "./imageContent";
import { HEIGHT, WIDTH } from "./layoutScoreboard";
import { loadImageAssets } from "./loadImageAssets";

function toPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("The canvas gave no image."));
    }, "image/png");
  });
}

/** The scoreboard as a PNG file, made in the browser. Rejects when it cannot. */
export async function makeScoreboardImage(
  content: ImageContent,
  fileName: string,
): Promise<File> {
  const { appName, heading, friends } = content;
  const headed = friends.flatMap(({ place, points }) => [place, points]);
  const { photos, fonts } = await loadImageAssets(
    friends.map(({ picture }) => picture.photoUrl),
    [appName, heading, ...headed].join(" "),
  );
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("No 2D canvas.");
  drawScoreboard(context, content, photos, fonts);
  const blob = await toPng(canvas);
  return new File([blob], fileName, { type: "image/png" });
}

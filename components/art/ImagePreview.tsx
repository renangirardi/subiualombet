import styles from "./ImagePreview.module.css";
import { HEIGHT, WIDTH } from "./layoutScoreboard";

type Props = { src: string; text: string };

/** The scoreboard image as it will be sent; `text` is all it says. */
export function ImagePreview({ src, text }: Props) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- an object URL of this browser, which next/image cannot serve
    <img
      className={styles.preview}
      src={src}
      alt={text}
      width={WIDTH}
      height={HEIGHT}
    />
  );
}

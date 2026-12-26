import { useRef, useState } from "react";
import { Icon } from "@/components/art/Icon";
import type { OverView } from "@/lib/draft/captain";
import { scoreboardImage } from "@/lib/draft/scoreboardImage";
import { scoreboardImageMessages } from "@/lib/messages/scoreboardImage";
import styles from "./draft.module.css";
import {
  scoreboardImageContent,
  type OpenedImage,
} from "./scoreboardImageContent";
import { ScoreboardImageDialog } from "./ScoreboardImageDialog";
import { useFocusRequest } from "./useFocusRequest";

type Props = { view: OverView; yearOver: boolean; today: string };

function opened({ view, yearOver, today }: Props): OpenedImage {
  const image = scoreboardImage(view, yearOver, today);
  // A friend still choosing sees the same points on the page.
  const choosing = view.own !== null && "names" in view.own;
  return {
    content: scoreboardImageContent(image),
    year: view.year,
    noted: !image.full && !choosing,
  };
}

/** The button under the scoreboard, and the dialog it opens. */
export function ScoreboardImageButton(props: Props) {
  const [image, setImage] = useState<OpenedImage | null>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const requestFocus = useFocusRequest();
  return (
    <div className={styles.part}>
      <button
        ref={opener}
        type="button"
        className={styles.button}
        onClick={() => setImage(opened(props))}
      >
        <Icon name="share" />
        {scoreboardImageMessages.button}
      </button>
      {image && (
        <ScoreboardImageDialog
          image={image}
          onBack={() => {
            setImage(null);
            requestFocus({ move: () => opener.current?.focus() });
          }}
        />
      )}
    </div>
  );
}

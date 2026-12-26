import { useId, type RefObject } from "react";
import { Icon } from "@/components/art/Icon";
import { imageText } from "@/components/art/imageContent";
import { ImagePreview } from "@/components/art/ImagePreview";
import { messages } from "@/lib/messages/messages";
import { scoreboardImageMessages as text } from "@/lib/messages/scoreboardImage";
import styles from "./draft.module.css";
import type { OpenedImage } from "./scoreboardImageContent";
import own from "./scoreboardImage.module.css";
import { useModal } from "./useModal";
import { useScoreboardImage, type MadeImage } from "./useScoreboardImage";
import { useShareFile } from "./useShareFile";

/** The state, read out as it changes. */
function State({ image, noted }: { image: MadeImage; noted: boolean }) {
  if (image.kind === "making") return <p>{text.making}</p>;
  if (image.kind === "failed") {
    return <p className={own.problem}>{text.makeFailed}</p>;
  }
  return (
    <>
      <p>{text.ready}</p>
      {noted && <p className={own.note}>{text.note}</p>}
    </>
  );
}

type ActionsProps = {
  image: MadeImage;
  fileName: string;
  /** The button that takes the focus. */
  safe: RefObject<HTMLButtonElement | null>;
  onShare: (file: File) => void;
  onRetry: () => void;
  onBack: () => void;
};

function Actions(props: ActionsProps) {
  const { image, fileName, safe, onShare, onRetry, onBack } = props;
  const ready = image.kind === "ready" ? image : null;
  return (
    <div className={`${styles.actions} ${own.actions}`}>
      {ready?.shareable && (
        <button
          type="button"
          className={styles.button}
          onClick={() => onShare(ready.file)}
        >
          <Icon name="share" />
          {text.share}
        </button>
      )}
      {/* A real link: iOS ignores a download started by a script. */}
      {ready && (
        <a
          className={ready.shareable ? styles.secondary : styles.button}
          href={ready.url}
          download={fileName}
        >
          {text.download}
        </a>
      )}
      {image.kind === "failed" && (
        <button type="button" className={styles.button} onClick={onRetry}>
          {text.retry}
        </button>
      )}
      <button
        ref={safe}
        type="button"
        className={styles.secondary}
        onClick={onBack}
      >
        {messages.draft.back}
      </button>
    </div>
  );
}

type Props = { image: OpenedImage; onBack: () => void };

/** The dialog that makes the image, shows it, and shares or downloads it. */
export function ScoreboardImageDialog({ image: opened, onBack }: Props) {
  const { content, year, noted } = opened;
  const fileName = text.fileName(year);
  const { dialog, safe } = useModal();
  const { image, retry } = useScoreboardImage(content, fileName);
  const { share, failed } = useShareFile();
  const titleId = useId();
  const stateId = useId();

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby={titleId}
      aria-describedby={stateId}
      // Escape.
      onCancel={(event) => {
        event.preventDefault();
        onBack();
      }}
      // A browser may close it anyway; `open` tells that from a re-run effect.
      onClose={() => {
        if (!dialog.current?.open) onBack();
      }}
    >
      <p id={titleId} className={own.title}>
        {text.title}
      </p>
      <div id={stateId} role="status" className={own.state}>
        <State image={image} noted={noted} />
      </div>
      {image.kind === "ready" && (
        <ImagePreview src={image.url} text={imageText(content)} />
      )}
      {failed && (
        <p role="alert" className={own.problem}>
          {text.shareFailed}
        </p>
      )}
      <Actions
        image={image}
        fileName={fileName}
        safe={safe}
        onShare={(file) => void share(file)}
        onRetry={() => {
          retry();
          safe.current?.focus();
        }}
        onBack={onBack}
      />
    </dialog>
  );
}

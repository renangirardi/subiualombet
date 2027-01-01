"use client";

import { Icon } from "@/components/art/Icon";
import { messages } from "@/lib/messages/messages";
import { ConfirmDialog } from "./ConfirmDialog";
import form from "./correction.module.css";
import { useCorrectionControls } from "./CorrectionProvider";
import { CORRECTION_PROBLEMS } from "./correctionProblems";
import styles from "./draft.module.css";
import own from "./pick.module.css";
import { CORRECTION_BACK_ID, CORRECTION_SAVE_ID } from "./titleIds";
import { useToldChange } from "./useToldChange";

type Props = { saved: string; chosen: string };

/** The second step: the saved name and the new one, before saving. */
export function ConfirmCorrection({ saved, chosen }: Props) {
  const { problem, pending, save, back } = useCorrectionControls();
  useToldChange(saved, chosen);
  const text = messages.correction;

  return (
    <ConfirmDialog
      question={text.confirmQuestion}
      confirmLabel={text.save}
      confirmId={CORRECTION_SAVE_ID}
      backId={CORRECTION_BACK_ID}
      icon={<Icon name="correct" />}
      pending={pending}
      onConfirm={() => save(saved)}
      onBack={back}
      message={
        problem && (
          <p role="alert" className={`${styles.message} ${form.problem}`}>
            {CORRECTION_PROBLEMS[problem]}
          </p>
        )
      }
    >
      <p>{text.saved}</p>
      <p className={own.chosen}>{saved}</p>
      <p>{text.newName}</p>
      <p className={own.chosen}>{chosen}</p>
      <p>{text.hint}</p>
    </ConfirmDialog>
  );
}

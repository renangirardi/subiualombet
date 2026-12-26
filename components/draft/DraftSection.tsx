import type {
  DraftState,
  StartResult,
  UndoResult,
} from "@/lib/draft/draftState";
import styles from "./draft.module.css";
import { DraftOrder } from "./DraftOrder";
import { DraftWaiting } from "./DraftWaiting";
import { StartDraft } from "./StartDraft";
import { UndoDraft } from "./UndoDraft";

type Props = {
  state: DraftState;
  startAction: (formData: FormData) => Promise<StartResult>;
  undoAction: (formData: FormData) => Promise<UndoResult>;
};

/** The draft on `/`: the order of a started one, and the start of another. */
export function DraftSection({ state, startAction, undoAction }: Props) {
  const { order, start } = state;
  return (
    <div className={styles.draft}>
      {/* The undo is always here, so that it outlives the undo it makes. */}
      <div className={styles.ordered}>
        {order && (
          <DraftOrder
            year={order.year}
            players={order.players}
            hasPicks={order.hasPicks}
          />
        )}
        <UndoDraft
          draft={order && { year: order.year, startedAt: order.startedAt }}
          hasPicks={order?.hasPicks}
          action={undoAction}
        />
      </div>
      {start?.kind === "waiting" && (
        <DraftWaiting names={start.names} missing={start.missing} />
      )}
      {/* Always here, so that it outlives the start it makes. */}
      <StartDraft
        years={start?.kind === "ready" ? start.years : []}
        draftShown={order ? `${order.startedAt} ${order.hasPicks}` : "none"}
        action={startAction}
      />
    </div>
  );
}

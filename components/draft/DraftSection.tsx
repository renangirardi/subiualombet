import type { DraftState, StartResult } from "@/lib/draft/draftState";
import styles from "./draft.module.css";
import { DraftOrder } from "./DraftOrder";
import { DraftWaiting } from "./DraftWaiting";
import { StartDraft } from "./StartDraft";

type Props = {
  state: DraftState;
  startAction: (formData: FormData) => Promise<StartResult>;
};

/** The draft on `/`: the order of a started one, and the start of another. */
export function DraftSection({ state, startAction }: Props) {
  const { order, start } = state;
  return (
    <div className={styles.draft}>
      {order && <DraftOrder year={order.year} players={order.players} />}
      {start?.kind === "waiting" && (
        <DraftWaiting names={start.names} missing={start.missing} />
      )}
      {/* Always here, so that it outlives the start it makes. */}
      <StartDraft
        years={start?.kind === "ready" ? start.years : []}
        action={startAction}
      />
    </div>
  );
}

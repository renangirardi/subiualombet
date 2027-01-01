"use client";

import type { OverView } from "@/lib/draft/captain";
import { turnsOf } from "@/lib/draft/death";
import { TURN_LIMIT } from "@/lib/draft/turnPosition";
import { messages } from "@/lib/messages/messages";
import { SeasonLists } from "../lists/SeasonLists";
import { ConfirmDeathUndo } from "./ConfirmDeathUndo";
import { DeathControl } from "./DeathControl";
import { DeathUndo } from "./DeathUndo";
import { RecordDeathDialog, type NameGroup } from "./RecordDeathDialog";
import type { DeathActions, DeathControls } from "./useDeaths";

/** Every listed name with its turn, by friend, in draft order. */
function listed(view: OverView): NameGroup[] {
  return view.friends.map(({ player, names }) => {
    const turns = turnsOf(player.position, TURN_LIMIT);
    return {
      position: player.position,
      friend: player.name || messages.draft.nameless,
      names: names.map((name, index) => {
        const number = turns[index];
        const day = view.pickedOn?.find((each) => each.number === number);
        return { number, name, pickedOn: day?.date };
      }),
    };
  });
}

function withoutDeath(groups: NameGroup[], view: OverView): NameGroup[] {
  const dead = new Set(view.deaths.map((each) => each.number));
  return groups
    .map((group) => ({
      ...group,
      names: group.names.filter(({ number }) => !dead.has(number)),
    }))
    .filter((group) => group.names.length > 0);
}

type DialogsProps = {
  view: OverView;
  /** The names that can be recorded. */
  groups: NameGroup[];
  deaths: DeathControls;
};

/** The dialog that records, or the question before an undo. */
function Dialogs({ view, groups, deaths }: DialogsProps) {
  const { record, undo } = deaths;
  const { year, startedAt } = view;
  const { confirming } = undo;
  return (
    <>
      {record.open && (
        <RecordDeathDialog
          year={year}
          groups={groups}
          pending={deaths.pending}
          failed={record.failed}
          onSave={(death) => record.save({ ...death, year, startedAt })}
          onBack={record.back}
        />
      )}
      {confirming && (
        <ConfirmDeathUndo
          name={confirming.name}
          date={confirming.date}
          pending={deaths.pending}
          onConfirm={() => undo.confirm(confirming)}
          onBack={undo.back}
        />
      )}
    </>
  );
}

type Props = {
  view: OverView;
  actions: DeathActions;
  deaths: DeathControls;
};

/** The four lists, with what records and undoes a death. */
export function DeathLists({ view, actions, deaths }: Props) {
  const { notice, pending } = deaths;
  const { year, startedAt } = view;
  const groups = listed(view);
  const left = withoutDeath(groups, view);
  const nameOf = (turn: number) =>
    groups.flatMap((group) => group.names).find((each) => each.number === turn)!
      .name;

  return (
    <>
      <SeasonLists
        view={view}
        control={
          <DeathControl
            year={year}
            open={actions.open}
            anyoneLeft={left.length > 0}
            pending={pending}
            notice={notice}
            nameOf={nameOf}
            onRecord={deaths.openRecord}
          />
        }
        undoOf={(death, name) => (
          <DeathUndo
            number={death.number}
            name={name}
            pending={pending}
            notice={notice}
            onUndo={() => deaths.askUndo({ ...death, year, startedAt, name })}
          />
        )}
      />
      <Dialogs view={view} groups={left} deaths={deaths} />
    </>
  );
}

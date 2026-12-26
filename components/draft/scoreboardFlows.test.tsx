// Criteria 5 and 6 of docs/features/scoreboard.md, in the browser: the page that
// comes with the answer has the new scoreboard, and the message and focus after
// a record, an undo and a choice stay as they were.
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { CaptainView } from "@/lib/draft/captain";
import {
  action,
  captainLine,
  confirmName,
  holdAction,
  setUpHeldAction,
} from "@/testing/captainRoom.harness";
import {
  alerts,
  dead,
  hold,
  record,
  recordButton,
  recordCall,
  removeCall,
  setUpDeathRoom,
  status,
  undo,
  withDeaths,
} from "@/testing/deathRoom.harness";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import { readScoreboard } from "@/testing/scoreboard.harness";
import { CaptainRoom } from "./CaptainRoom";

setUpFakeDialog();
setUpDeathRoom();
setUpHeldAction();

const actions = { record: recordCall, remove: removeCall, open: true };

function draw(view: CaptainView) {
  const tree = (shown: CaptainView) => (
    <CaptainRoom
      view={shown}
      action={action}
      deaths={actions}
      yearOver={false}
    />
  );
  const drawn = render(tree(view));
  return {
    ...drawn,
    page: (shown: CaptainView) => drawn.rerender(tree(shown)),
    board: () => readScoreboard(drawn.container.innerHTML),
  };
}

describe("scoreboard criterion 5: the page that comes with the answer", () => {
  it("has Duda first after a record, with today's message and focus", async () => {
    const { page, board } = draw(withDeaths());
    expect(board()!.verdict).toBe("Ninguém pontuou ainda.");
    const answer = hold(recordCall);
    await record(6);
    await answer(null, () => page(withDeaths({ deaths: dead(6) })));
    expect(board()!.friends[0]).toBe("Duda 1º lugar 1 ponto");
    expect(status()).toBe("Morte registrada: Famoso 6, 28/07/2027.");
    expect(alerts()).toEqual([]);
    expect(document.activeElement).toBe(recordButton());
  });

  it("has nobody with points after the undo, with today's message and focus", async () => {
    const { page, board } = draw(withDeaths({ deaths: dead(6) }));
    const answer = hold(removeCall);
    await undo("Famoso 6");
    await answer(null, () => page(withDeaths()));
    expect(board()!.friends).toStrictEqual([
      "Caio 0 pontos",
      "Ana 0 pontos",
      "Duda 0 pontos",
      "Bia 0 pontos",
    ]);
    expect(status()).toBe("Registro desfeito: Famoso 6.");
    expect(document.activeElement).toBe(recordButton());
  });

  it("counts the others' captains 2 after the choice, with focus on one's captain", async () => {
    const stored = { captains: [null, null, 6], deaths: dead(6) };
    const { page, board } = draw(withDeaths(stored));
    expect(board()!.friends[0]).toBe("Duda 1º lugar 1 ponto");
    const answer = holdAction();
    await confirmName("Famoso 1");
    await answer(null, () =>
      page(withDeaths({ ...stored, captains: [1, null, 6] })),
    );
    expect(board()!.friends[0]).toBe("Duda 1º lugar 2 pontos");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(document.activeElement).toBe(captainLine());
  });

  it("goes with the lists when the draft is gone", async () => {
    const { page, board } = draw(withDeaths({ deaths: dead(6) }));
    page({ kind: "no_draft", year: 2027 });
    expect(board()).toBeNull();
    expect(screen.queryByRole("heading", { name: "Placar" })).toBeNull();
  });

  it("is left out when the page does not say whether the year is over", () => {
    render(<CaptainRoom view={withDeaths()} action={action} />);
    expect(screen.queryByRole("heading", { name: "Placar" })).toBeNull();
  });
});

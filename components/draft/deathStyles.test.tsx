// Criterion 6 of docs/features/death-record.md, as far as stylesheets tell it
// (jsdom lays nothing out; the widths are checked by hand,
// docs/accessibility.md): the checks of the sibling sheets, for the deaths'.
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { cssRules } from "@/testing/cssRules";
import { overOf } from "@/testing/captainRoom.harness";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import { CaptainRoom } from "./CaptainRoom";

setUpFakeDialog();

const rules = cssRules("components/draft/death.module.css");
const properties = [...rules.values()].flatMap((each) => Object.keys(each));

describe("death-record criterion 6: styles", () => {
  it("draws the date field's calendar icon for a dark background", () => {
    expect(rules.get(".date")).toStrictEqual({ "color-scheme": "dark" });
  });

  it("gives the empty status no room", () => {
    expect(rules.get(".status:empty")).toStrictEqual({ position: "absolute" });
  });

  it("sets no color, edge, size or outline of its own", () => {
    expect(
      properties.filter((property) =>
        /color$|^background|^border|^outline|width|height/.test(property),
      ),
    ).toEqual([]);
  });

  it("gives a death's mark a line of its own that may wrap and shrink", () => {
    const lists = cssRules("components/lists/lists.module.css");
    expect(lists.get(".death")).toMatchObject({
      "flex-basis": "100%",
      "flex-wrap": "wrap",
      "min-width": "0",
    });
  });

  it("uses the shared parts, which have the focus rings", () => {
    const view = {
      ...overOf(),
      deaths: [{ number: 1, date: "2027-07-28" }],
    };
    const actions = {
      record: async () => ({ problem: null }),
      remove: async () => ({ problem: null }),
      open: true,
    };
    render(
      <CaptainRoom
        view={view}
        action={async () => ({ problem: null })}
        deaths={actions}
      />,
    );
    const record = screen.getByRole("button", { name: "Registrar morte" });
    const undo = screen.getByRole("button", { name: /^Desfazer/ });
    expect(record.className).toMatch(/_button_/);
    expect(undo.className).toMatch(/_secondary_/);
    fireEvent.click(record);
    expect(screen.getByLabelText("Nome").className).toMatch(/_input_/);
    const date = screen.getByLabelText("Data da morte");
    expect(date.className).toMatch(/_input_/);
    expect(date.className).toMatch(/_date_/);
  });
});

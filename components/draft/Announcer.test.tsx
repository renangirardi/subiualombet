// What a draft's page tells by itself, without its dialogs' providers.
// The waiting for another dialog is in `announcementWaiting.test.tsx`.
import { act, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Shown } from "@/lib/draft/liveBoard";
import { dialogs, duda, shown } from "@/testing/announcement.harness";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import { AGAIN, announcer, dialog, press } from "@/testing/liveDraft.harness";
import { Announcer } from "./Announcer";

setUpFakeDialog();

const none = () => false;

async function draw(board: Shown) {
  const tree = (now: Shown) => (
    <Announcer board={now} notice={null} ownSave={none} />
  );
  const view = render(tree(board), { reactStrictMode: true });
  await act(async () => {});
  return (now: Shown) => act(async () => view.rerender(tree(now)));
}

describe("Announcer", () => {
  it("opens nothing with the picks the page is drawn with", async () => {
    await draw(duda({ picks: ["Pelé"] }));
    expect(dialog()).toBeNull();
    expect(announcer().textContent).toBe("");
  });

  it("opens the announcement of a new pick, and says nothing in `status`", async () => {
    const next = await draw(duda());
    await next(duda({ picks: ["Pelé"] }));
    expect(shown()[0]).toBe("Caio escolheu: Pelé");
    expect(dialogs()).toBe(1);
    expect(announcer().textContent).toBe("");
  });

  it("counts them as told once closed", async () => {
    const next = await draw(duda());
    await next(duda({ picks: ["Pelé"] }));
    await press("Continuar");
    await next(duda({ picks: ["Pelé"] }));
    expect(dialog()).toBeNull();
    expect(announcer().textContent).toBe("");
  });

  it("opens nothing for a draw that already has picks", async () => {
    const next = await draw(duda());
    await next(duda({ startedAt: AGAIN, picks: ["a", "b"] }));
    expect(dialog()).toBeNull();
    expect(screen.getByRole("status").textContent).not.toBe("");
  });

  it("keeps `status` as the page's own, with no `aria-live` of its own", async () => {
    await draw(null);
    expect(announcer().getAttribute("aria-live")).toBeNull();
    expect(announcer().getAttribute("aria-atomic")).toBeNull();
  });
});

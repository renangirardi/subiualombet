// Criterion 3 of docs/features/pick-announcement-look.md: the picture of who
// picked last, on the live page.
import { fireEvent } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import avatar from "@/components/art/FriendAvatar.module.css";
import { duda, listenTo, live, textOf } from "@/testing/announcement.harness";
import { useFakeDialog as setUpFakeDialog } from "@/testing/fakeDialog";
import {
  announcer,
  dialog,
  drawLive,
  listen,
  setUpFakeRoute,
  update,
} from "@/testing/liveDraft.harness";

setUpFakeDialog();
setUpFakeRoute();

const CAIO = "https://example.com/caio.png";
const ANA = "https://example.com/ana.png";

/** Duda's board after these picks, with these photo addresses by position. */
function withPhotos(picks: string[], photos: Record<number, string>) {
  const board = duda({ picks });
  const players = board.players.map((player) => ({
    ...player,
    imageUrl: photos[player.position] ?? null,
  }));
  return { ...board, players };
}

async function announce(photos: Record<number, string>, picks = ["Pelé"]) {
  drawLive(withPhotos([], photos));
  await update(withPhotos(picks, photos));
}

const pictures = () => [
  ...dialog()!.querySelectorAll(`.${avatar.photo}, .${avatar.substitute}`),
];
const src = () => pictures().map((each) => each.getAttribute("src"));

describe("pick-announcement-look criterion 3: the picture", () => {
  it("shows the small photo of who picked last, decorative", async () => {
    await announce({ 1: CAIO, 2: ANA }, ["Pelé", "Zico"]);
    expect(src()).toEqual([ANA]);
    expect(pictures()[0].getAttribute("alt")).toBe("");
    expect(pictures()[0].classList.contains(avatar.small)).toBe(true);
  });

  it("keeps the photo out of the words that name the dialog", async () => {
    await announce({ 1: CAIO });
    const name = dialog()!.getAttribute("aria-labelledby")!;
    const words = document.getElementById(name)!;
    expect(textOf(words)).toBe("Caio escolheu: Pelé");
    expect(src()).toEqual([CAIO]);
    expect(words.contains(pictures()[0])).toBe(false);
  });

  it("shows the small initials when there is no photo", async () => {
    await announce({});
    expect(pictures().map((each) => each.textContent)).toEqual(["C"]);
    expect(pictures()[0].classList.contains(avatar.small)).toBe(true);
    expect(pictures()[0].getAttribute("aria-hidden")).toBe("true");
  });

  it("shows the small initials when the photo fails", async () => {
    await announce({ 1: CAIO });
    fireEvent.error(pictures()[0]);
    expect(pictures().map((each) => each.textContent)).toEqual(["C"]);
    expect(pictures()[0].classList.contains(avatar.small)).toBe(true);
  });

  it("shows a new photo address under the open dialog, reading nothing out", async () => {
    await announce({ 1: CAIO });
    fireEvent.error(pictures()[0]);
    const open = dialog();
    const [inside, outside] = [listenTo(live()), listen()];
    const next = "https://example.com/caio-2.png";
    await update(withPhotos(["Pelé"], { 1: next }));
    expect(src()).toEqual([next]);
    expect(dialog()).toBe(open);
    expect(textOf(open!)).toBe(
      "Caio escolheu: PeléAgora é a vez de: Ana.Continuar",
    );
    expect(inside()).toEqual([]);
    expect(outside()).toEqual([]);
    expect(announcer().textContent).toBe("");
  });

  it("leaves the pictures elsewhere on the page at their size", async () => {
    await announce({ 1: CAIO });
    const all = [
      ...document.querySelectorAll(`.${avatar.photo}, .${avatar.substitute}`),
    ];
    const elsewhere = all.filter((each) => !each.closest("dialog"));
    expect(elsewhere.length).toBeGreaterThan(0);
    expect(
      elsewhere.filter((each) => each.classList.contains(avatar.small)),
    ).toEqual([]);
  });
});

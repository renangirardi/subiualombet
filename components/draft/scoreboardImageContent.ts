// The words and pictures of the scoreboard image, from what it counts.
import type { ImageContent } from "@/components/art/imageContent";
import { showDate } from "@/lib/draft/death";
import type { OrderPlayer } from "@/lib/draft/draftState";
import type { ScoreboardImage } from "@/lib/draft/scoreboardImage";
import { shortName } from "@/lib/friends/shortName";
import { messages } from "@/lib/messages/messages";
import { scoreboardImageMessages as own } from "@/lib/messages/scoreboardImage";
import { nameOf, said } from "../lists/Scoreboard";

/** What one dialog shows, kept as it was at the press that opened it. */
export type OpenedImage = {
  content: ImageContent;
  year: number;
  /** The maker may see more points on the page than in the image. */
  noted: boolean;
};

const cut = (player: OrderPlayer) => ({
  ...player,
  name: shortName(player.name),
});

function sentenceOf(image: ScoreboardImage): string {
  const { year, yearOver, full, verdict } = image;
  if (verdict.kind === "choose_first") {
    return own.wonLater(year);
  }
  const short =
    "first" in verdict
      ? { ...verdict, first: verdict.first.map(cut) }
      : verdict;
  return said(short, year, yearOver, !full);
}

export function scoreboardImageContent(image: ScoreboardImage): ImageContent {
  const { year, date, full, standings, verdict } = image;
  const text = messages.scoreboard;
  const first = "first" in verdict ? verdict.first : [];
  return {
    appName: messages.appName,
    heading: own.heading(year),
    date: own.date(showDate(date)),
    sentence: sentenceOf(image),
    friends: standings.map(({ player, place, points }) => ({
      name: nameOf(cut(player)),
      place: place === null ? null : text.place(place),
      points: text.points(points),
      first: first.includes(player),
      picture: {
        listPosition: player.listPosition,
        // The whole name, so that the initials are those of the page.
        name: player.name,
        photoUrl: player.imageUrl,
      },
    })),
    rules: full ? text.rules : own.reducedRules,
  };
}

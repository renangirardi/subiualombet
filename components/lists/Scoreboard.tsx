import { FriendAvatar } from "@/components/art/FriendAvatar";
import type { OverView } from "@/lib/draft/captain";
import type { OrderPlayer } from "@/lib/draft/draftState";
import { scoreboard, type Verdict } from "@/lib/draft/scoreboard";
import { messages } from "@/lib/messages/messages";
import styles from "./scoreboard.module.css";

export const nameOf = (player: OrderPlayer) =>
  player.name || messages.draft.nameless;

/** The sentence on who is ahead, or who won; the image says it too. */
export function said(
  verdict: Verdict,
  year: number,
  yearOver: boolean,
  choosing: boolean,
) {
  const text = messages.scoreboard;
  if (verdict.kind === "no_death") {
    return yearOver ? text.noDeathOver(year) : text.noDeath;
  }
  if (verdict.kind === "choose_first") return text.chooseFirst(year);
  const names = verdict.first.map(nameOf);
  if (verdict.kind === "won") return text.won(year, names);
  return choosing ? text.aheadWithoutCaptains(names) : text.ahead(names);
}

type Props = { view: OverView; yearOver: boolean };

/** The four friends with their points, those in first place lit by the moon. */
export function Scoreboard({ view, yearOver }: Props) {
  const { standings, verdict, choosing } = scoreboard(view, yearOver);
  const text = messages.scoreboard;
  const first = "first" in verdict ? verdict.first : [];
  return (
    <section className={styles.section}>
      <h2>{text.heading}</h2>
      <p>{choosing ? text.rulesBeforeChoice : text.rules}</p>
      <p className={styles.verdict}>
        {said(verdict, view.year, yearOver, choosing)}
      </p>
      <ol className={styles.standings}>
        {standings.map(({ player, place, points }) => (
          <li
            key={player.position}
            className={first.includes(player) ? styles.first : styles.card}
          >
            <FriendAvatar
              listPosition={player.listPosition}
              name={player.name}
              photoUrl={player.imageUrl}
            />
            {/* The spaces keep the three apart when read as one text. */}
            <div className={styles.said}>
              <span className={styles.name}>{nameOf(player)}</span>{" "}
              {place !== null && (
                <span className={styles.place}>{text.place(place)}</span>
              )}{" "}
              <span className={styles.points}>{text.points(points)}</span>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

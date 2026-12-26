// All that the scoreboard image shows: plain text and pictures.

export type ImageFriend = {
  /** As written: cut to 40 characters, or the text for no name. */
  name: string;
  place: string | null;
  points: string;
  /** In first place, highlighted. */
  first: boolean;
  /** What the picture is made of, as in FriendAvatar. */
  picture: {
    listPosition: number | null;
    name: string;
    photoUrl: string | null;
  };
};

export type ImageContent = {
  appName: string;
  heading: string;
  date: string;
  /** Who is ahead, or who won. */
  sentence: string;
  /** In the order shown. */
  friends: ImageFriend[];
  rules: string;
};

/** All the text of the image, in the order it is read. */
export function imageText(content: ImageContent): string {
  const { appName, heading, date, sentence, friends, rules } = content;
  const listed = friends.flatMap(({ name, place, points }) => [
    name,
    ...(place === null ? [] : [place]),
    points,
  ]);
  return [appName, heading, date, sentence, ...listed, rules].join(" ");
}

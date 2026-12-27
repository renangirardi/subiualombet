// The announcement of another friend's pick, in Brazilian Portuguese.
// Apart from `messages.ts`, which is at the size limit and imports nothing.

const said = (friend: string) => `${friend} escolheu:`;

export const announcementMessages = {
  pick: (friend: string, name: string) => `${said(friend)} ${name}`,
  /** The same line without the name, which the highlight sets apart. */
  said,
  several: "Novas escolhas:",
  yourTurn: "Agora é a sua vez!",
  close: "Continuar",
} as const;

// The texts of the extra rounds, in Brazilian Portuguese.
// Apart from `messages.ts`, which is at the size limit and imports nothing.

export const extraRoundMessages = {
  /** Beside the heading of a round beyond the fifth. */
  mark: "Rodada extra",
  full: (names: number) =>
    `A rodada extra terminou: cada um tem ${names} nomes.`,
  closed: "O ano acabou, e a rodada extra foi encerrada.",
  captainIntro:
    "Escolha um dos seus cinco primeiros nomes. O capitão vale 2 pontos em vez de 1.",
  /** Said of a pick, besides the problems of `messages.ts`. */
  pickProblems: {
    already_dead:
      "Esta pessoa já está em “Fora das listas”. Escolha outro nome.",
    round_closed: "Esta rodada extra não está mais aberta.",
  },
  /** Said of a correction, besides the problems of `messages.ts`. */
  correctionProblems: {
    already_dead:
      "Esta pessoa já está em “Fora das listas”. Confira lá antes de corrigir.",
  },
  beforePick: (date: string) =>
    `Esta pessoa foi escolhida em ${date}. A data não pode ser anterior.`,
} as const;

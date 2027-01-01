// The texts of the extra rounds, in Brazilian Portuguese.
// Apart from `messages.ts`, which is at the size limit and imports nothing.

const MONTHS = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
] as const;

/** The month of a round, from 1 to 11. */
const monthName = (month: number) => MONTHS[month - 1];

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

  // Opening and cancelling, on the year page.
  offer: (month: number, number: number, until: string) =>
    `Nenhum ponto registrado em ${monthName(month)}. Vocês podem abrir a rodada ${number} até ${until}, e cada um escolhe mais um nome.`,
  opened: (friend: string, number: number, month: number) =>
    `${friend} abriu a rodada ${number}, porque ${monthName(month)} não teve pontos. Ninguém escolheu ainda.`,
  goTo: (number: number) => `Ir para a rodada ${number}`,
  open: (number: number) => `Abrir a rodada ${number}`,
  cancel: (number: number) => `Cancelar a rodada ${number}`,
  openQuestion: (number: number) => `Abrir a rodada ${number}?`,
  cancelQuestion: (number: number) => `Cancelar a rodada ${number}?`,
  openCheck: (month: number) =>
    `Antes, confira se todas as mortes de ${monthName(month)} já foram registradas. Depois de aberta, um registro atrasado vale ponto, mas não desfaz a rodada.`,
  openEffect:
    "Cada um dos quatro escolhe mais um nome. Dá para cancelar até a primeira escolha.",
  openConfirm: "Sim, abrir",
  cancelEffect: "A rodada será cancelada para os quatro.",
  canReopen: (month: number, until: string) =>
    `Dá para abrir de novo até ${until}, se ${monthName(month)} continuar sem pontos.`,
  cannotReopen: (month: number) =>
    `O prazo de ${monthName(month)} já acabou, então esta rodada não poderá ser aberta de novo.`,
  cancelConfirm: "Sim, cancelar",
  openProblems: {
    failed: () => "Não foi possível abrir a rodada. Tente novamente.",
    expired: (month: number) => `O prazo de ${monthName(month)} já acabou.`,
    had_points: (month: number) =>
      `Uma morte de ${monthName(month)} foi registrada, então o mês teve pontos.`,
  },
  cancelProblems: {
    failed: "Não foi possível cancelar a rodada. Tente novamente.",
    changed: "As rodadas extras mudaram. Confira abaixo antes de cancelar.",
    has_picks: "A rodada já tem uma escolha e não pode mais ser cancelada.",
    round_closed: "Esta rodada extra não está mais aberta.",
  },
  cancelled: (number: number) => `Rodada ${number} cancelada.`,
  /** Read out on a draft page that follows the draft by itself. */
  roundOpened: (number: number) => `A rodada ${number} foi aberta.`,
  roundCancelled: (number: number) => `A rodada ${number} foi cancelada.`,
} as const;

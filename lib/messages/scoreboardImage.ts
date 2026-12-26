// Interface text of the scoreboard image, in Brazilian Portuguese: a file of its
// own, with the rest at its size limit (messages.ts).

export const scoreboardImageMessages = {
  button: "Criar imagem do placar",
  title: "Imagem do placar",
  making: "Preparando a imagem…",
  ready: "Confira antes de enviar.",
  note: "Na imagem, cada acerto vale 1 ponto até os quatro escolherem o capitão. Assim, ela não entrega o capitão de ninguém.",
  share: "Compartilhar",
  download: "Baixar imagem",
  retry: "Tentar de novo",
  makeFailed: "Não foi possível criar a imagem. Tente novamente.",
  shareFailed:
    "Não foi possível compartilhar. Baixe a imagem e envie pelo WhatsApp.",
  fileName: (year: number) => `placar-${year}.png`,
  heading: (year: number) => `Placar de ${year}`,
  date: (date: string) => `Pontos de ${date}`,
  reducedRules:
    "Por enquanto, cada acerto vale 1 ponto. O ponto extra dos capitães entra quando os quatro tiverem escolhido o seu.",
  wonLater: (year: number) =>
    `Quem venceu em ${year} aparece quando os quatro tiverem capitão.`,
} as const;

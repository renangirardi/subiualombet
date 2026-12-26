// Interface text, in Brazilian Portuguese, of finding a registered name and
// removing it (docs/features/name-removal.md). The search's label and count are
// those of `messages.pick.list`.
export const removalMessages = {
  searchHint: "Para remover um nome, busque por ele.",
  remove: "Remover",
  removeName: (name: string) => `Remover ${name}`,
  question: "Remover este nome da lista?",
  loss: "Ele sai da lista dos quatro. As escolhas já feitas não mudam.",
  confirm: "Sim, remover",
  removed: (name: string) => `Nome removido: ${name}.`,
  failed: "Não foi possível remover o nome. Tente novamente.",
} as const;

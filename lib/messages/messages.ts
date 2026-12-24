// The only place for interface text, in Brazilian Portuguese.
export const messages = {
  appName: "subiualombet",
  description: "O bolão anual dos quatro amigos.",
  signIn: {
    button: "Entrar com o Google",
    notices: {
      refused:
        "Esta conta do Google não está na lista do jogo. Tente com outra conta.",
      cancelled: "A entrada não foi concluída. Tente novamente.",
      failed: "Não foi possível entrar. Tente novamente.",
    },
  },
  signedIn: {
    greeting: (name: string) => (name ? `Olá, ${name}!` : "Olá!"),
    signOut: "Sair",
    unavailable: "Não foi possível carregar o jogo. Tente novamente.",
  },
} as const;

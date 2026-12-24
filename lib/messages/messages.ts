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
  testSignIn: {
    heading: "Entrada de teste",
    note: "Esta seção existe apenas no desenvolvimento local.",
    button: (name: string) => `Entrar como ${name}`,
    problems: {
      invalid_list:
        "Nenhum amigo de teste: ALLOWED_EMAILS precisa ter quatro endereços diferentes.",
      none_made_up:
        "Nenhum amigo de teste: aqui só podem ser usados endereços @example.com.",
    },
  },
  signedIn: {
    greeting: (name: string) => (name ? `Olá, ${name}!` : "Olá!"),
    signOut: "Sair",
    unavailable: "Não foi possível carregar o jogo. Tente novamente.",
  },
} as const;

// The only place for interface text, in Brazilian Portuguese.

// How many repeated names a result spells out.
const SHOWN = 20;

const count = (value: number) => value.toLocaleString("pt-BR");

// Said of a name typed for a pick and of one typed to correct it.
const NAME_PROBLEMS = {
  no_letter: "Escreva um nome com pelo menos uma letra ou número.",
  too_long: "O nome pode ter no máximo 80 caracteres.",
  undone: "O draft que você viu foi desfeito. Este é de um novo sorteio.",
} as const;

// Said of a pick and of a correction.
const NOT_REGISTERED =
  "Este nome não está na lista. Escolha outro ou cadastre este.";

/** Names in a sentence: "Caio, Ana e Duda". */
const together = (names: string[]) =>
  names.length === 1
    ? names[0]
    : `${names.slice(0, -1).join(", ")} e ${names.at(-1)}`;

// Said on the screen and read out as one.
const DISCONNECTED = [
  "Sem conexão com o draft. Esta página pode estar desatualizada.",
  "Tentando de novo. Se demorar, recarregue a página.",
] as const;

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
  draft: {
    heading: "Sorteio da ordem",
    waiting:
      "O sorteio pode ser feito quando os quatro amigos tiverem entrado.",
    joined: "Já entraram:",
    missing: (count: number) =>
      count === 1 ? "Falta 1 amigo." : `Faltam ${count} amigos.`,
    ready: "Os quatro amigos já entraram. Qualquer um pode fazer o sorteio.",
    yearLabel: "Ano do draft",
    start: (year: number) => `Sortear a ordem de ${year}`,
    confirmQuestion: (year: number) => `Sortear a ordem do draft de ${year}?`,
    confirmWarning:
      "A ordem vale para os quatro. Só desfaça o sorteio se for engano.",
    confirm: "Confirmar sorteio",
    back: "Voltar",
    failed: "Não foi possível fazer o sorteio. Tente novamente.",
    orderHeading: (year: number) => `Ordem do draft de ${year}`,
    nameless: "Amigo sem nome",
    undo: (year: number) => `Desfazer o sorteio de ${year}`,
    undoQuestion: (year: number) => `Desfazer o sorteio de ${year}?`,
    undoLoss:
      "A ordem será apagada para os quatro. Um novo sorteio dará outra.",
    undoOnlyMistake: "Desfaça apenas se o sorteio foi feito por engano.",
    undoConfirm: "Sim, desfazer",
    undoFailed: "Não foi possível desfazer o sorteio. Tente novamente.",
    replaced:
      "O sorteio que você viu já foi desfeito. Esta ordem é de um novo sorteio.",
    openBoard: (year: number) => `Abrir o draft de ${year}`,
    undoPicked:
      "O draft já tem escolhas, então o sorteio não pode mais ser desfeito.",
  },
  board: {
    tabTitle: "Draft · subiualombet",
    heading: (year: number) => `Draft de ${year}`,
    starts: "Quem começa:",
    yourTurn: "É a sua vez!",
    turnOf: "Agora é a vez de:",
    over: "O draft terminou: cada um tem seus cinco nomes.",
    snake:
      "Cada um escolhe um nome por vez, e a ordem se inverte a cada rodada.",
    round: (number: number) => `Rodada ${number}`,
    reversed: "Ordem inversa",
    back: "Voltar ao início",
    noDraft: (year: number) => `Não há ordem sorteada para ${year}.`,
    noYearHeading: "Draft",
    noYear: "Este endereço não é de nenhum draft.",
  },
  pick: {
    choose: "Escolher um nome",
    confirmQuestion: "Confirmar esta escolha?",
    confirmHint: "Confira se está escrito certo.",
    confirm: "Confirmar escolha",
    problems: {
      ...NAME_PROBLEMS,
      name_taken: "Este nome já foi escolhido neste draft. Escolha outro.",
      turn_over:
        "Essa vez já tinha um nome salvo. O draft abaixo está atualizado.",
      not_registered: NOT_REGISTERED,
      failed: "Não foi possível salvar a escolha. Tente novamente.",
    },
    list: {
      title: "Escolha um nome",
      search: "Buscar um nome",
      loading: "Carregando os nomes…",
      total: (total: number) =>
        total === 1 ? "1 nome" : `${count(total)} nomes`,
      found: (found: number) => {
        if (found === 0) return "Nenhum nome encontrado.";
        if (found === 1) return "1 nome encontrado.";
        return `${count(found)} nomes encontrados.`;
      },
      empty: "Ainda não há nomes cadastrados. Escreva um nome para cadastrar.",
      picked: "Já escolhido",
      loadFailed: "Não foi possível carregar os nomes.",
      retry: "Tentar de novo",
      register: (name: string) => `Cadastrar e escolher “${name}”`,
      registerHint:
        "Confira a grafia: ainda não dá para corrigir nem remover um nome da lista.",
      registerFailed: "Não foi possível cadastrar o nome. Tente novamente.",
    },
  },
  correction: {
    button: "Corrigir",
    buttonName: (name: string) => `Corrigir ${name}`,
    title: "Corrigir a grafia",
    saved: "Nome salvo:",
    hint: "Corrija só a grafia. Trocar de pessoa não vale.",
    savedMark: "Nome salvo",
    useSpelling: (name: string) => `Usar a grafia “${name}”`,
    spellingHint: (listed: string) =>
      `Muda só esta escolha. Na lista, o nome continua “${listed}”.`,
    confirmQuestion: "Salvar esta correção?",
    newName: "Nome novo:",
    save: "Salvar correção",
    problems: {
      undone: NAME_PROBLEMS.undone,
      not_registered: NOT_REGISTERED,
      name_taken:
        "Este nome já é de outra escolha deste draft. Confira a grafia.",
      changed:
        "Este nome já tinha sido corrigido. Confira o nome salvo antes de tentar de novo.",
      failed: "Não foi possível salvar a correção. Tente novamente.",
    },
  },
  captain: {
    tabTitle: "Listas e capitães · subiualombet",
    heading: (year: number) => `Listas e capitães de ${year}`,
    noYearHeading: "Listas e capitães",
    notOver:
      "O draft ainda não terminou. Os capitães são escolhidos depois do último nome.",
    ownHeading: "Seu capitão",
    intro:
      "Escolha um dos seus cinco nomes. O capitão vale 2 pontos em vez de 1.",
    final: "A escolha é definitiva.",
    choose: "Escolher",
    chooseName: (name: string) => `Escolher ${name} como capitão`,
    confirmQuestion: "Confirmar seu capitão?",
    confirmWarning: "Depois de confirmar, não dá para trocar.",
    confirm: "Confirmar capitão",
    listsHeading: "As quatro listas",
    label: "Capitão:",
    mark: "Capitão",
    chosen: "Já escolheu",
    notChosen: "Ainda não escolheu",
    hidden: "Os capitães dos outros aparecem depois que você escolher o seu.",
    reload: "Para ver novas escolhas, recarregue a página.",
    problems: {
      already_chosen:
        "Você já tinha escolhido seu capitão, e a escolha é definitiva.",
      undone: NAME_PROBLEMS.undone,
      failed: "Não foi possível salvar o capitão. Tente novamente.",
    },
  },
  death: {
    button: "Registrar morte",
    notOpen: (year: number) =>
      `As mortes de ${year} podem ser registradas a partir de 1º de janeiro.`,
    title: "Quem subiu a lomba?",
    nameLabel: "Nome",
    dateLabel: "Data da morte",
    noOne: "Escolha um nome",
    check:
      "Confira a notícia antes: tem famoso que ressuscita no dia seguinte.",
    forAll: "O registro vale para os quatro, e dá para desfazer.",
    confirm: "Registrar",
    formProblems: {
      no_name: "Escolha quem subiu a lomba.",
      no_date: "Escreva a data completa, com dia, mês e ano.",
      wrong_year: (year: number) => `A data precisa ser de ${year}.`,
      future: "Essa data ainda não chegou.",
    },
    mark: (date: string) => `Subiu a lomba em ${date}`,
    recorded: (name: string, date: string) =>
      `Morte registrada: ${name}, ${date}.`,
    undo: "Desfazer",
    undoName: (name: string) => `Desfazer o registro da morte de ${name}`,
    undoQuestion: "Desfazer este registro?",
    undoLoss: "O registro será apagado para os quatro.",
    undoConfirm: "Sim, desfazer",
    removed: (name: string) => `Registro desfeito: ${name}.`,
    reload: "Para ver mortes que os outros registraram, recarregue a página.",
    problems: {
      already_recorded:
        "Esta morte já estava registrada com outra data. Confira na lista.",
      changed:
        "Este registro já tinha mudado. Confira a data antes de desfazer.",
      undone: NAME_PROBLEMS.undone,
      recordFailed: "Não foi possível registrar a morte. Tente novamente.",
      undoFailed: "Não foi possível desfazer o registro. Tente novamente.",
    },
  },
  scoreboard: {
    heading: "Placar",
    rules: "Cada acerto vale 1 ponto. Se for o capitão, vale 2.",
    rulesBeforeChoice:
      "Por enquanto, cada acerto vale 1 ponto. O ponto extra dos capitães aparece depois que você escolher o seu.",
    noDeath: "Ninguém pontuou ainda.",
    noDeathOver: (year: number) =>
      `Zero a zero! Ninguém pontuou em ${year}, então os quatro venceram.`,
    ahead: (names: string[]) =>
      names.length === 1
        ? `Na frente: ${together(names)}.`
        : `Empatados na frente: ${together(names)}.`,
    aheadWithoutCaptains: (names: string[]) => {
      const said = names.length === 1 ? "Na frente" : "Empatados na frente";
      return `${said}, sem o ponto extra dos capitães: ${together(names)}.`;
    },
    won: (year: number, names: string[]) => {
      const said = names.length === 1 ? "Venceu" : "Venceram";
      return `${said} em ${year}: ${together(names)}.`;
    },
    chooseFirst: (year: number) =>
      `Quem venceu em ${year} aparece depois que você escolher o seu capitão.`,
    place: (place: number) => `${place}º lugar`,
    points: (points: number) => (points === 1 ? "1 ponto" : `${points} pontos`),
  },
  live: {
    disconnected: DISCONNECTED,
    paused:
      "Esta página parou de se atualizar, porque nada mudou em 30 minutos.",
    resume: "Voltar a atualizar",
    reconnected: "Conexão recuperada.",
    picked: (friend: string, name: string) => `${friend} escolheu ${name}.`,
    picks: (count: number) => `${count} novas escolhas.`,
    drawn: (year: number) => `A ordem de ${year} foi sorteada.`,
    redrawn: (year: number) => `Um novo sorteio de ${year} foi feito.`,
    undone: (year: number) =>
      `O sorteio foi desfeito. Não há ordem sorteada para ${year}.`,
    starts: (friend: string) => `Quem começa: ${friend}.`,
    turnOf: (friend: string) => `Agora é a vez de: ${friend}.`,
    joined: (count: number) =>
      count === 1 ? "Mais um amigo entrou." : `Mais ${count} amigos entraram.`,
    moved: (year: number) => `Esta página agora mostra a ordem de ${year}.`,
    gone: (year: number) => `A ordem de ${year} não está mais nesta página.`,
  },
  names: {
    title: "Nomes de famosos",
    tabTitle: "Nomes de famosos · subiualombet",
    intro: "Uma lista dos quatro. É dela que saem os nomes do draft.",
    label: "Nomes para cadastrar",
    hint: "Escreva um nome por linha, sem números nem marcadores.",
    check: "Confira antes: ainda não dá para corrigir nem remover um nome.",
    add: "Cadastrar",
    problems: {
      empty: "Escreva pelo menos um nome.",
      too_big: "O texto é grande demais. Cadastre até 1.000 nomes por vez.",
      failed: "Não foi possível cadastrar os nomes. Tente novamente.",
    },
    added: (added: number) => {
      if (added === 0) return "Nenhum nome novo.";
      if (added === 1) return "1 nome cadastrado.";
      return `${count(added)} nomes cadastrados.`;
    },
    repeated: (names: string[]) => {
      const said =
        names.length === 1 ? "já estava na lista" : "já estavam na lista";
      const rest = names.length - SHOWN;
      const more = rest > 0 ? ` e mais ${count(rest)}` : "";
      const shown = names.slice(0, SHOWN).join(", ");
      return `${count(names.length)} ${said}: ${shown}${more}.`;
    },
    invalid: (lines: number) => {
      const said =
        lines === 1
          ? "linha não foi cadastrada e continua"
          : "linhas não foram cadastradas e continuam";
      return `${count(lines)} ${said} no campo. Um nome precisa ter uma letra ou número e no máximo 80 caracteres.`;
    },
    listHeading: (total: number) =>
      total === 1 ? "1 nome cadastrado" : `${count(total)} nomes cadastrados`,
    reload: "Para ver nomes que os outros cadastraram, recarregue a página.",
    none: "Ainda não há nomes cadastrados.",
  },
} as const;

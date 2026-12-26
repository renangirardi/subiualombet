// Reads the scoreboard out of the markup of a season's page. Used by the tests
// of docs/features/scoreboard.md, on the server and in the browser.
const SECTION =
  /<section[^>]*><h2>Placar<\/h2><p>(.*?)<\/p><p[^>]*>(.*?)<\/p><ol[^>]*>(.*?)<\/ol><\/section>/;

const textOf = (markup: string) =>
  markup
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();

/**
 * The section's two sentences and its friends, each as the text of their list
 * item without the picture: name, place and points. Null with no scoreboard.
 */
export function readScoreboard(html: string) {
  const found = SECTION.exec(html);
  if (!found) return null;
  const [, rules, verdict, list] = found;
  return {
    rules,
    verdict,
    friends: [
      ...list.matchAll(/<li[^>]*>.*?<div[^>]*>(.*?)<\/div><\/li>/g),
    ].map(([, said]) => textOf(said)),
  };
}

export const SCORE_TEXTS = {
  rules: "Cada acerto vale 1 ponto. Se for o capitão, vale 2.",
  beforeChoice:
    "Por enquanto, cada acerto vale 1 ponto. O ponto extra dos capitães aparece depois que você escolher o seu.",
  noDeath: "Ninguém pontuou ainda.",
  chooseFirst:
    "Quem venceu em 2027 aparece depois que você escolher o seu capitão.",
};

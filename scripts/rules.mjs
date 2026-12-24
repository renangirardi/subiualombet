// The Guild rules no off-the-shelf linter covers, as pure functions.

const STYLE_LITERALS = [
  /#[0-9a-fA-F]{3,8}\b/,
  /\b(rgb|rgba|hsl|hsla)\(/,
  /(?<![\w.-])\d*[1-9]\d*(\.\d+)?(px|rem|em)\b/,
  /\b(font-family|font-size|border-radius):\s*(?!var\(|inherit)\S/,
  /\b(fontFamily|fontSize|borderRadius|minHeight|minWidth):\s*["'\d]/,
];

/** UX/Frontend Guild, "Design tokens": no style literal outside tokens.ts. */
export function findStyleLiterals(source) {
  return matchingLines(source, STYLE_LITERALS);
}

// Accented letters, plus frequent Portuguese words that have none.
const PORTUGUESE = [
  /[áàâãéêíóôõúçÁÀÂÃÉÊÍÓÔÕÚÇ]/,
  /\b(uma|voce|nao|entrar|sair|escolha|escolher|capitao|jogo|amigos|erro)\b/i,
];

/** docs/architecture.md: interface text lives only in lib/messages/. */
export function findPortuguese(source) {
  return matchingLines(source, PORTUGUESE);
}

const NEEDS_TEST = /\buse(State|Reducer|Effect)\b|\bon[A-Z]\w*=\{/;

/** Testing/QA Guild: a component with state or handlers has a test file. */
export function needsTest(source) {
  return NEEDS_TEST.test(source);
}

const REQUIRED_FIELDS = [
  [/^\s*id\s+String\s.*@id\b.*@db\.Uuid/m, "a UUID `id`"],
  [/@map\("created_at"\)|^\s*created_at\s/m, "`created_at`"],
  [/@map\("updated_at"\)|^\s*updated_at\s/m, "`updated_at`"],
  [/@@map\("[a-z][a-z0-9_]*s"\)/, "a plural snake_case `@@map`"],
];

/** Data Guild, "Modeling conventions". */
export function findSchemaProblems(schema) {
  const models = [...schema.matchAll(/^model\s+(\w+)\s*\{([\s\S]*?)^\}/gm)];
  return models.flatMap(([, name, body]) => [
    ...REQUIRED_FIELDS.filter(([pattern]) => !pattern.test(body)).map(
      ([, label]) => `model ${name} needs ${label}`,
    ),
    ...unmappedFields(body).map(
      (field) => `model ${name}: field ${field} needs @map to snake_case`,
    ),
  ]);
}

function unmappedFields(body) {
  return body
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => /^[a-z]+[A-Z]\w*\s/.test(line))
    .filter((line) => !line.includes("@map(") && !line.includes("@relation"))
    .filter((line) => !/^\w+\s+[A-Z]\w*(\[\])\s*$/.test(line))
    .map((line) => line.split(/\s/)[0]);
}

const BRANCH = /^(feat|fix|chore|test|docs|refactor)\/[a-z0-9-]+$/;

/** Code Style Guild, "Branch naming". */
export function isValidBranchName(name) {
  return BRANCH.test(name);
}

function matchingLines(source, patterns) {
  return source
    .split("\n")
    .flatMap((line, index) =>
      patterns.some((pattern) => pattern.test(line)) ? [index + 1] : [],
    );
}

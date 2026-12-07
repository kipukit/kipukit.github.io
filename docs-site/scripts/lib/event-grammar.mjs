/** Fence label of KipuScript, the event language, in the guides. */
export const EVENT_LANGUAGE = "kipuscript";

function alternation(words) {
  return [...words].sort((a, b) => b.length - a.length || a.localeCompare(b)).join("|");
}

/**
 * Builds a TextMate grammar for KipuScript, the event language (the text of a
 * `ScriptedBehaviour`), from the keywords the engine's `EventCompiler` reports,
 * so packs that add commands are highlighted without touching the site.
 * Missing keywords (an engine version without the compiler) still give
 * strings, comments, numbers and operators.
 *
 * @param {{ reserved?: string[], commands?: string[], conditions?: string[] } | null} words
 */
export function eventGrammar(words) {
  const reserved = words?.reserved ?? [];
  const commands = words?.commands ?? [];
  const conditions = words?.conditions ?? [];
  const patterns = [{ include: "#comment" }, { include: "#string" }];
  if (conditions.length > 0) {
    patterns.push({
      match: `^\\s*(if)\\s+(?:(not)\\s+)?(${alternation(conditions)})\\b`,
      captures: { 1: { name: "keyword.control.kipuscript" }, 2: { name: "keyword.operator.logical.kipuscript" }, 3: { name: "storage.type.kipuscript" } },
    });
  }
  if (reserved.length > 0) {
    patterns.push({ match: `^\\s*(${alternation(reserved)})\\b`, captures: { 1: { name: "keyword.control.kipuscript" } } });
  }
  if (commands.length > 0) {
    patterns.push({ match: `^\\s*(${alternation(commands)})\\b`, captures: { 1: { name: "entity.name.function.kipuscript" } } });
  }
  patterns.push(
    { match: "==|!=|<=|>=|<|>", name: "keyword.operator.comparison.kipuscript" },
    { match: "\\b(?:true|false)\\b", name: "constant.language.kipuscript" },
    { match: "(?<![\\w.])-?\\d+(?:\\.\\d+)?\\b", name: "constant.numeric.kipuscript" },
    { match: "\\b\\w+(?==)", name: "variable.parameter.kipuscript" },
  );
  return {
    name: EVENT_LANGUAGE,
    scopeName: "source.kipuscript",
    patterns,
    repository: {
      comment: { match: "#.*$", name: "comment.line.number-sign.kipuscript" },
      string: {
        begin: '"',
        end: '"',
        name: "string.quoted.double.kipuscript",
        patterns: [
          { match: "\\\\.", name: "constant.character.escape.kipuscript" },
          { match: "\\{[\\w.]+\\}", name: "variable.other.placeholder.kipuscript" },
        ],
      },
    },
  };
}

/** Fence label of the event language in the guides, until it gets a final name. */
export const EVENT_LANGUAGE = "event";

function alternation(words) {
  return [...words].sort((a, b) => b.length - a.length || a.localeCompare(b)).join("|");
}

/**
 * Builds a TextMate grammar for the event language (the text of a
 * `ScriptedBehaviour`) from the keywords the engine's `EventCompiler` reports,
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
      captures: { 1: { name: "keyword.control.event" }, 2: { name: "keyword.operator.logical.event" }, 3: { name: "storage.type.event" } },
    });
  }
  if (reserved.length > 0) {
    patterns.push({ match: `^\\s*(${alternation(reserved)})\\b`, captures: { 1: { name: "keyword.control.event" } } });
  }
  if (commands.length > 0) {
    patterns.push({ match: `^\\s*(${alternation(commands)})\\b`, captures: { 1: { name: "entity.name.function.event" } } });
  }
  patterns.push(
    { match: "==|!=|<=|>=|<|>", name: "keyword.operator.comparison.event" },
    { match: "\\b(?:true|false)\\b", name: "constant.language.event" },
    { match: "(?<![\\w.])-?\\d+(?:\\.\\d+)?\\b", name: "constant.numeric.event" },
    { match: "\\b\\w+(?==)", name: "variable.parameter.event" },
  );
  return {
    name: EVENT_LANGUAGE,
    scopeName: "source.kipukit-event",
    patterns,
    repository: {
      comment: { match: "#.*$", name: "comment.line.number-sign.event" },
      string: {
        begin: '"',
        end: '"',
        name: "string.quoted.double.event",
        patterns: [
          { match: "\\\\.", name: "constant.character.escape.event" },
          { match: "\\{[\\w.]+\\}", name: "variable.other.placeholder.event" },
        ],
      },
    },
  };
}

import type { CommandRegistry, ParsedCommand } from "./commandTypes";

function normalizeInput(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\s+/g, " ");
}

function tokenize(normalizedInput: string): string[] {
  const tokens = normalizedInput.match(/"[^"]*"|'[^']*'|\S+/g) || [];
  return tokens.map((token) => token.replace(/^['"]|['"]$/g, ""));
}

export interface ParseCommandResult {
  parsed: ParsedCommand;
  definitionFound: boolean;
}

export function parseCommand(input: string, registry: CommandRegistry): ParseCommandResult {
  const normalizedInput = normalizeInput(input);

  if (!normalizedInput) {
    return {
      parsed: {
        rawInput: input,
        normalizedInput,
        commandKey: "",
        args: [],
      },
      definitionFound: false,
    };
  }

  let matchedAlias = "";
  for (const alias of registry.aliasMap.keys()) {
    if (normalizedInput === alias || normalizedInput.startsWith(`${alias} `)) {
      if (alias.length > matchedAlias.length) {
        matchedAlias = alias;
      }
    }
  }

  if (!matchedAlias) {
    return {
      parsed: {
        rawInput: input,
        normalizedInput,
        commandKey: normalizedInput,
        args: tokenize(normalizedInput),
      },
      definitionFound: false,
    };
  }

  const argsPart = normalizedInput.slice(matchedAlias.length).trim();

  return {
    parsed: {
      rawInput: input,
      normalizedInput,
      commandKey: matchedAlias,
      args: tokenize(argsPart),
    },
    definitionFound: true,
  };
}

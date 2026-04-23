import { defaultCommandRegistry } from "./commandRegistry";
import type { CommandContext, CommandRegistry, CommandResult } from "./commandTypes";
import { parseCommand } from "./parseCommand";

const UNKNOWN_PREFIX = "SYSTEM ERROR: COMMAND NOT RECOGNIZED";

function buildUnknownCommandResult(rawInput: string): CommandResult {
  const sanitizedInput = rawInput.trim();
  return {
    ok: false,
    output: `${UNKNOWN_PREFIX}\nINPUT: ${sanitizedInput || "(empty)"}\nTYPE: help`,
    effect: "none",
  };
}

export async function executeCommand(
  rawInput: string,
  context: Omit<CommandContext, "rawInput" | "normalizedInput">,
  registry: CommandRegistry = defaultCommandRegistry
): Promise<CommandResult> {
  const parseResult = parseCommand(rawInput, registry);

  if (!parseResult.definitionFound) {
    return buildUnknownCommandResult(rawInput);
  }

  const definition = registry.aliasMap.get(parseResult.parsed.commandKey);
  if (!definition) {
    return buildUnknownCommandResult(rawInput);
  }

  try {
    return await definition.execute(
      {
        ...context,
        rawInput,
        normalizedInput: parseResult.parsed.normalizedInput,
      },
      parseResult.parsed
    );
  } catch (error) {
    console.error("Command execution failed", error);
    return {
      ok: false,
      output: "SYSTEM ERROR: COMMAND EXECUTION FAILURE\nDETAIL: Internal error",
      effect: "none",
    };
  }
}

import type { Command } from "commander";

/** Rails that repeat what other commands, the host or the code already give. They keep working until 2.0. */
export const DEPRECATED_COMMANDS: Record<string, string> = {
  brain: "The scan only repeats facts that are in the code. Use soturail memory for decisions; its records become stale when the linked file changes.",
  obs: "It lists artifacts, not events. Use soturail status --agent and soturail evidence collect.",
  reverse: "It matches names in files. Let the agent read the code, and keep what should last with soturail memory capture --from-file.",
  tasklet: "Templates that nothing runs. Use a Skill (soturail skills template) or the commands of your agent."
};

export function markDeprecatedCommands(program: Command): void {
  for (const [name, replacement] of Object.entries(DEPRECATED_COMMANDS)) {
    const command = program.commands.find((item) => item.name() === name);
    if (!command) throw new Error(`Unknown deprecated command: ${name}`);
    command.description(`${command.description()} (deprecated)`);
    // stderr, so that scripts that read the output keep working.
    command.hook("preAction", () => {
      process.stderr.write(`Deprecated: soturail ${name} may be removed in v2.0. ${replacement}\n`);
    });
  }
}

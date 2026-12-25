/** Commands removed in 2.0, with what to use now. Their files under `.soturail/` are never deleted. */
export const REMOVED_COMMANDS: Record<string, string> = {
  brain: "Use soturail memory for decisions; a record becomes stale when its linked file changes.",
  obs: "Use soturail status --agent and soturail evidence collect.",
  reverse: "Let the agent read the code, and keep what should last with soturail memory capture --from-file.",
  tasklet: "Use a Skill (soturail skills init) or the commands of your agent."
};

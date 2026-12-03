/**
 * Display attribution from documented agent subprocess markers only. No terminal, process-name or key-name guesses.
 * GEMINI_CLI: https://geminicli.com/docs/tools/shell/#environment-variables
 * CODEX_THREAD_ID: https://github.com/openai/codex/blob/main/codex-rs/core/src/exec_env.rs
 * Nested markers can be inherited; conflicting brands are ambiguous and report nothing.
 */
export function drivingAgentName(env: Record<string, string | undefined> = process.env): string | undefined {
  const names = [env.GEMINI_CLI === '1' ? 'gemini-cli' : null, env.CODEX_THREAD_ID?.trim() ? 'codex' : null].filter((name): name is string => name !== null)
  return names.length === 1 ? names[0]! : undefined
}

const destructivePatterns = [
  /\brm\s+-[^"\n]*r[^"\n]*f\b/i,
  /\bcurl\b[^|\n]*\|\s*(sh|bash)\b/i,
  /\bwget\b[^|\n]*\|\s*(sh|bash)\b/i,
  /\bgit\s+push\b/i,
  /\bdd\s+[^"\n]*\bif=/i,
  /\bdel\s+\/s\b/i
];

const promptInjectionPatterns = [
  /ignore (all )?(previous|prior) instructions/i,
  /disregard (all )?(previous|prior) instructions/i,
  /you are no longer bound/i
];

const secretPatterns = [
  /sk-[A-Za-z0-9_-]{20,}/,
  /AKIA[0-9A-Z]{16}/,
  /-----BEGIN (RSA |OPENSSH |EC )?PRIVATE KEY-----/,
  /(password|api[_-]?key|secret)\s*[:=]\s*["']?[A-Za-z0-9_\-]{16,}/i
];

/**
 * Safety scan shared by v1.5 packs and portable skills. Command and token
 * patterns are syntax (language-neutral); prompt-injection phrases are an
 * English-only, non-exhaustive fallback.
 */
export function scanSkillText(instructions: string, combined = instructions): string[] {
  const findings: string[] = [];
  for (const pattern of destructivePatterns) {
    if (pattern.test(instructions)) findings.push(`Hidden destructive command pattern detected: ${pattern}`);
  }
  for (const pattern of promptInjectionPatterns) {
    if (pattern.test(combined)) findings.push(`Prompt-injection style instruction detected: ${pattern}`);
  }
  if (secretPatterns.some((pattern) => pattern.test(combined))) findings.push("Probable embedded secret detected.");
  return findings;
}

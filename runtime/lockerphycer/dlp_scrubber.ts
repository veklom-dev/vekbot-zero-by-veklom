/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * RUNTIME: Inbound Response-Side Data Loss Prevention (DLP) Interceptor
 * Prevents downstream API responses from leaking customer PII or raw secrets into LLM memory/context.
 * Tokenizes sensitive fields before the agent's memory ingests them.
 */

export interface DlpScrubResult {
  scrubbedBody: string;
  piiItemsRedacted: number;
  detectedCategories: string[];
}

const DLP_RULES = [
  { category: 'SSN', pattern: /\b\d{3}-\d{2}-\d{4}\b/g, replacement: '[DLP_REDACTED_SSN]' },
  { category: 'CREDIT_CARD', pattern: /\b(?:\d{4}[ -]?){3}\d{4}\b/g, replacement: '[DLP_REDACTED_CREDIT_CARD]' },
  { category: 'EMAIL_PII', pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, replacement: '[DLP_REDACTED_EMAIL]' },
  { category: 'PHONE_NUMBER', pattern: /\b(?:\+?1[-. ]?)?\(?([0-9]{3})\)?[-. ]?([0-9]{3})[-. ]?([0-9]{4})\b/g, replacement: '[DLP_REDACTED_PHONE]' },
  { category: 'DATABASE_URI', pattern: /postgres(ql)?:\/\/[^:]+:[^@]+@[^\/]+\/[^\s"']+/g, replacement: '[DLP_REDACTED_DB_URI]' },
];

export function scrubInboundResponse(responseBody: string): DlpScrubResult {
  let scrubbed = responseBody;
  let piiCount = 0;
  const categories = new Set<string>();

  for (const rule of DLP_RULES) {
    const matches = scrubbed.match(rule.pattern);
    if (matches && matches.length > 0) {
      piiCount += matches.length;
      categories.add(rule.category);
      scrubbed = scrubbed.replace(rule.pattern, rule.replacement);
    }
  }

  return {
    scrubbedBody: scrubbed,
    piiItemsRedacted: piiCount,
    detectedCategories: Array.from(categories),
  };
}

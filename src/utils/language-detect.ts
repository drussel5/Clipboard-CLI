interface LanguagePattern {
  language: string;
  patterns: RegExp[];
  weight: number;
}

const LANGUAGE_RULES: LanguagePattern[] = [
  {
    language: 'typescript',
    patterns: [
      /\binterface\s+\w+/,
      /\btype\s+\w+\s*=/,
      /:\s*(string|number|boolean|void|never|unknown|any)\b/,
      /\bconst\s+\w+:\s*\w+/,
      /<\w+(\s*,\s*\w+)*>/,
      /\bimport\s+.*\s+from\s+['"].*['"]/,
      /\bas\s+(string|number|boolean|any|unknown)\b/,
    ],
    weight: 2,
  },
  {
    language: 'javascript',
    patterns: [
      /\bconst\s+\w+\s*=/,
      /\blet\s+\w+\s*=/,
      /\bfunction\s+\w+\s*\(/,
      /=>\s*[{(]/,
      /\bconsole\.(log|error|warn)\(/,
      /\brequire\s*\(/,
      /\bmodule\.exports\b/,
    ],
    weight: 1,
  },
  {
    language: 'python',
    patterns: [
      /\bdef\s+\w+\s*\(/,
      /\bclass\s+\w+.*:/,
      /\bimport\s+\w+/,
      /\bfrom\s+\w+\s+import\b/,
      /\bif\s+__name__\s*==\s*['"]__main__['"]/,
      /\bself\.\w+/,
      /\bprint\s*\(/,
    ],
    weight: 2,
  },
  {
    language: 'go',
    patterns: [
      /\bfunc\s+(\(\w+\s+\*?\w+\)\s+)?\w+\s*\(/,
      /\bpackage\s+\w+/,
      /\bimport\s*\(/,
      /\b:=\s*/,
      /\bfmt\.\w+/,
      /\bif\s+err\s*!=\s*nil\b/,
    ],
    weight: 2,
  },
  {
    language: 'rust',
    patterns: [
      /\bfn\s+\w+\s*(<.*>)?\s*\(/,
      /\blet\s+mut\s+/,
      /\bimpl\s+\w+/,
      /\buse\s+\w+::/,
      /\bmatch\s+\w+/,
      /\b(String|Vec|Option|Result)<.*>/,
      /\b->\s*\w+/,
    ],
    weight: 2,
  },
  {
    language: 'java',
    patterns: [
      /\bpublic\s+(static\s+)?class\s+\w+/,
      /\bprivate\s+(static\s+)?(final\s+)?\w+/,
      /\bSystem\.out\.println\b/,
      /\bimport\s+java\./,
      /\b@Override\b/,
      /\bnew\s+\w+\s*\(/,
    ],
    weight: 2,
  },
  {
    language: 'sql',
    patterns: [
      /\bSELECT\s+.*\bFROM\b/i,
      /\bINSERT\s+INTO\b/i,
      /\bCREATE\s+TABLE\b/i,
      /\bALTER\s+TABLE\b/i,
      /\bWHERE\s+\w+/i,
      /\bJOIN\s+\w+\s+ON\b/i,
    ],
    weight: 2,
  },
  {
    language: 'bash',
    patterns: [
      /^#!/,
      /\becho\s+/,
      /\bif\s+\[\s*/,
      /\bfi\b/,
      /\bdo\b.*\bdone\b/s,
      /\$\{\w+\}/,
      /\bexport\s+\w+=/,
    ],
    weight: 1,
  },
  {
    language: 'json',
    patterns: [/^\s*\{[\s\S]*"[\w-]+":\s*/],
    weight: 1,
  },
  {
    language: 'yaml',
    patterns: [
      /^\w+:\s*$/m,
      /^\s+-\s+\w+/m,
      /^\s+\w+:\s+.+$/m,
    ],
    weight: 1,
  },
  {
    language: 'html',
    patterns: [
      /<(!DOCTYPE|html|head|body|div|span|p|a|script)\b/i,
      /<\/\w+>/,
      /class=["']/,
    ],
    weight: 1,
  },
  {
    language: 'css',
    patterns: [
      /\{[\s\S]*?[\w-]+\s*:\s*[\w#.]+/,
      /\.\w+\s*\{/,
      /#\w+\s*\{/,
      /@media\s+/,
    ],
    weight: 1,
  },
];

export function detectLanguage(content: string): string | null {
  const scores = new Map<string, number>();

  for (const rule of LANGUAGE_RULES) {
    let matchCount = 0;
    for (const pattern of rule.patterns) {
      if (pattern.test(content)) {
        matchCount++;
      }
    }
    if (matchCount > 0) {
      const score = matchCount * rule.weight;
      scores.set(rule.language, (scores.get(rule.language) ?? 0) + score);
    }
  }

  if (scores.size === 0) return null;

  let bestLanguage: string | null = null;
  let bestScore = 0;

  for (const [language, score] of scores) {
    if (score > bestScore) {
      bestScore = score;
      bestLanguage = language;
    }
  }

  return bestScore >= 1 ? bestLanguage : null;
}

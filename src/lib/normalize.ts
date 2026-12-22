/**
 * The speech-aware text cleaner.
 *
 * Everything here is deterministic and runs in the browser. There is no model,
 * no network call, and no API key. The goal is simple: turn the text a person
 * pasted into the text a voice should say.
 */

export interface CleanupOptions {
  stripMarkdown: boolean;
  readMath: boolean;
  readCode: boolean;
  readUrls: boolean;
  expandAbbreviations: boolean;
  skipBoilerplate: boolean;
  neutralizeMarkup: boolean;
}

export const defaultCleanupOptions: CleanupOptions = {
  stripMarkdown: true,
  readMath: true,
  readCode: false,
  readUrls: false,
  expandAbbreviations: true,
  skipBoilerplate: true,
  neutralizeMarkup: true,
};

export interface CleanupStats {
  math: number;
  codeBlocks: number;
  links: number;
  emoji: number;
  boilerplate: number;
}

export interface CleanupResult {
  text: string;
  stats: CleanupStats;
}

export const cleanupOptionMeta: Array<{
  key: keyof CleanupOptions;
  label: string;
  hint: string;
}> = [
  {
    key: 'readMath',
    label: 'Read math',
    hint: 'Turn LaTeX and math notation into spoken words.',
  },
  {
    key: 'stripMarkdown',
    label: 'Strip markdown',
    hint: 'Remove headings, emphasis, tables, and other syntax.',
  },
  {
    key: 'readCode',
    label: 'Read code',
    hint: 'Include code blocks. Off by default so they stay quiet.',
  },
  {
    key: 'readUrls',
    label: 'Read links',
    hint: 'Say “link” instead of skipping URLs and email addresses.',
  },
  {
    key: 'expandAbbreviations',
    label: 'Expand short forms',
    hint: 'Read e.g., i.e., etc., Dr., and similar forms in full.',
  },
  {
    key: 'skipBoilerplate',
    label: 'Skip headers & footers',
    hint: 'Remove repeated running heads, page numbers, and other page furniture.',
  },
  {
    key: 'neutralizeMarkup',
    label: 'Soften stray markup',
    hint: 'When markdown is off, read leftover *, _, and ~ symbols as quiet pauses instead of spelling them.',
  },
];

const GREEK: Record<string, string> = {
  alpha: 'alpha',
  beta: 'beta',
  gamma: 'gamma',
  delta: 'delta',
  epsilon: 'epsilon',
  varepsilon: 'epsilon',
  zeta: 'zeta',
  eta: 'eta',
  theta: 'theta',
  vartheta: 'theta',
  iota: 'iota',
  kappa: 'kappa',
  lambda: 'lambda',
  mu: 'mu',
  nu: 'nu',
  xi: 'xi',
  omicron: 'omicron',
  pi: 'pi',
  varpi: 'pi',
  rho: 'rho',
  varrho: 'rho',
  sigma: 'sigma',
  varsigma: 'sigma',
  tau: 'tau',
  upsilon: 'upsilon',
  phi: 'phi',
  varphi: 'phi',
  chi: 'chi',
  psi: 'psi',
  omega: 'omega',
  Gamma: 'capital gamma',
  Delta: 'capital delta',
  Theta: 'capital theta',
  Lambda: 'capital lambda',
  Xi: 'capital xi',
  Pi: 'capital pi',
  Sigma: 'capital sigma',
  Upsilon: 'capital upsilon',
  Phi: 'capital phi',
  Psi: 'capital psi',
  Omega: 'capital omega',
};

const MATH_WORDS: Record<string, string> = {
  times: 'times',
  cdot: 'times',
  div: 'divided by',
  pm: 'plus or minus',
  mp: 'minus or plus',
  leq: 'less than or equal to',
  le: 'less than or equal to',
  geq: 'greater than or equal to',
  ge: 'greater than or equal to',
  neq: 'not equal to',
  ne: 'not equal to',
  approx: 'approximately',
  sim: 'approximately',
  simeq: 'approximately equal to',
  equiv: 'equivalent to',
  infty: 'infinity',
  partial: 'partial',
  nabla: 'nabla',
  forall: 'for all',
  exists: 'there exists',
  in: 'in',
  notin: 'not in',
  ni: 'contains',
  subset: 'is a subset of',
  supset: 'is a superset of',
  subseteq: 'is a subset of',
  supseteq: 'is a superset of',
  cup: 'union',
  cap: 'intersection',
  setminus: 'minus',
  emptyset: 'empty set',
  varnothing: 'empty set',
  therefore: 'therefore',
  because: 'because',
  to: 'approaches',
  rightarrow: 'approaches',
  longrightarrow: 'approaches',
  leftarrow: 'from',
  longleftarrow: 'from',
  leftrightarrow: 'if and only if',
  Rightarrow: 'implies',
  implies: 'implies',
  Leftarrow: 'is implied by',
  Leftrightarrow: 'if and only if',
  iff: 'if and only if',
  sum: 'sum',
  prod: 'product',
  int: 'integral',
  iint: 'double integral',
  iiint: 'triple integral',
  oint: 'contour integral',
  log: 'log',
  ln: 'natural log',
  exp: 'exponential',
  sin: 'sine',
  cos: 'cosine',
  tan: 'tangent',
  cot: 'cotangent',
  sec: 'secant',
  csc: 'cosecant',
  arcsin: 'arc sine',
  arccos: 'arc cosine',
  arctan: 'arc tangent',
  sinh: 'hyperbolic sine',
  cosh: 'hyperbolic cosine',
  tanh: 'hyperbolic tangent',
  max: 'maximum',
  min: 'minimum',
  sup: 'supremum',
  inf: 'infimum',
  det: 'determinant',
  gcd: 'greatest common divisor',
  lcm: 'least common multiple',
  mod: 'modulo',
  bmod: 'modulo',
  pmod: 'modulo',
  ldots: 'and so on',
  cdots: 'and so on',
  dots: 'and so on',
  vdots: 'and so on',
  ddots: 'and so on',
  angle: 'angle',
  perp: 'perpendicular to',
  parallel: 'parallel to',
  circ: 'circle',
  degree: 'degrees',
  langle: 'left angle bracket',
  rangle: 'right angle bracket',
  lfloor: 'floor of',
  rfloor: '',
  lceil: 'ceiling of',
  rceil: '',
  ell: 'ell',
  hbar: 'h bar',
  Re: 'real part',
  Im: 'imaginary part',
  top: 'transpose',
  ast: 'star',
  star: 'star',
  bullet: 'dot',
  prime: 'prime',
  mid: 'given',
  colon: 'to',
  vert: 'vertical bar',
  Vert: 'double vertical bar',
};

const ABBREVIATIONS: Array<[RegExp, string]> = [
  [/\be\.g\./gi, 'for example'],
  [/\bi\.e\./gi, 'that is'],
  [/\betc\./gi, 'et cetera'],
  [/\bvs\.?/gi, 'versus'],
  [/\bDr\./g, 'Doctor'],
  [/\bMr\./g, 'Mister'],
  [/\bMrs\./g, 'Missus'],
  [/\bMs\./g, 'Miz'],
  [/\bProf\./g, 'Professor'],
  [/\bSr\./g, 'Senior'],
  [/\bJr\./g, 'Junior'],
  [/\bSt\./g, 'Saint'],
  [/\bFig\./g, 'Figure'],
  [/\bFigs\./g, 'Figures'],
  [/\bEq\./g, 'Equation'],
  [/\bEqs\./g, 'Equations'],
  [/\bapprox\./gi, 'approximately'],
  [/\bp\.m\./gi, 'p m'],
  [/\ba\.m\./gi, 'a m'],
  [/\bdept\./gi, 'department'],
  [/\bgovt\./gi, 'government'],
  [/\best\./gi, 'estimated'],
  [/\bNo\.(?=\s*\d)/g, 'Number'],
];

const ENTITIES: Record<string, string> = {
  amp: 'and',
  lt: 'less than',
  gt: 'greater than',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  mdash: '—',
  ndash: '–',
  hellip: '…',
  copy: 'copyright',
  reg: 'registered',
  trade: 'trademark',
  deg: 'degrees',
  plusmn: 'plus or minus',
  times: 'times',
  divide: 'divided by',
  frac12: 'one half',
  frac14: 'one quarter',
  frac34: 'three quarters',
  laquo: '"',
  raquo: '"',
  lsquo: "'",
  rsquo: "'",
  ldquo: '"',
  rdquo: '"',
  middot: '·',
  bull: '•',
};

function decodeEntities(text: string): string {
  return text.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, body: string) => {
    if (body.startsWith('#x') || body.startsWith('#X')) {
      const code = Number.parseInt(body.slice(2), 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    if (body.startsWith('#')) {
      const code = Number.parseInt(body.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    return ENTITIES[body.toLowerCase()] ?? match;
  });
}

function collapseSpaces(text: string): string {
  return text
    .replace(/\u00a0/g, ' ')
    .replace(/[\u200b-\u200d\ufeff]/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/ *([,.;:!?])(?:\s*\1)+/g, '$1')
    .replace(/ +([,.;:!?])/g, '$1')
    .replace(/([([{]) +/g, '$1')
    .replace(/ +([)\]}])/g, '$1')
    .replace(/,\s*,+/g, ',')
    .replace(/^[\s,.;:]+/gm, '')
    .replace(/[ \t]+$/gm, '')
    .trim();
}

function cleanPlainText(text: string): string {
  return text
    .replace(/[—–]/g, ', ')
    .replace(/…/g, '...')
    .replace(/\u2022/g, ', ')
    .replace(/\b(and|or)\s+\1\b/gi, '$1')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[^\S\n]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function ordinalWord(value: string): string {
  const n = Number.parseInt(value.trim(), 10);
  if (!Number.isFinite(n)) return value.trim();
  const suffix =
    n % 10 === 1 && n % 100 !== 11
      ? 'st'
      : n % 10 === 2 && n % 100 !== 12
        ? 'nd'
        : n % 10 === 3 && n % 100 !== 13
          ? 'rd'
          : 'th';
  return `${n}${suffix}`;
}

function powerWords(exponent: string): string {
  const value = exponent.trim();
  if (!value) return '';
  if (value === '2') return ' squared';
  if (value === '3') return ' cubed';
  return ` to the power of ${value}`;
}

function subWords(subscript: string): string {
  const value = subscript.trim();
  if (!value) return '';
  return ` sub ${value}`;
}

function mathOperators(text: string): string {
  let s = text;
  s = s.replace(/\\[,;:! ]/g, ' ');
  s = s.replace(/\\quad|\\qquad/g, ' ');
  s = s.replace(/\\%/g, ' percent ');
  s = s.replace(/\\&/g, ' and ');
  s = s.replace(/\\#/g, ' number ');
  s = s.replace(/\\_/g, ' ');
  s = s.replace(/\\\{|\\\}/g, ' ');
  s = s.replace(/\\mid/g, ' given ');
  s = s.replace(/\\colon/g, ' to ');
  s = s.replace(/\\vert/g, ' vertical bar ');
  s = s.replace(/\\Vert/g, ' double vertical bar ');
  s = s.replace(/\\!/g, '');
  s = s.replace(/<=|≤/g, ' less than or equal to ');
  s = s.replace(/>=|≥/g, ' greater than or equal to ');
  s = s.replace(/!=|≠/g, ' not equal to ');
  s = s.replace(/[≈≃]/g, ' approximately ');
  s = s.replace(/∞/g, ' infinity ');
  s = s.replace(/×/g, ' times ');
  s = s.replace(/÷/g, ' divided by ');
  s = s.replace(/±/g, ' plus or minus ');
  s = s.replace(/→|⟶/g, ' approaches ');
  s = s.replace(/←/g, ' from ');
  s = s.replace(/↔/g, ' if and only if ');
  s = s.replace(/⇒/g, ' implies ');
  s = s.replace(/⇔/g, ' if and only if ');
  s = s.replace(/√/g, ' square root of ');
  s = s.replace(/∑/g, ' sum of ');
  s = s.replace(/∏/g, ' product of ');
  s = s.replace(/∫/g, ' integral of ');
  s = s.replace(/∂/g, ' partial ');
  s = s.replace(/π/g, ' pi ');
  s = s.replace(/°/g, ' degrees ');
  s = s.replace(/=/g, ' equals ');
  s = s.replace(/\+/g, ' plus ');
  s = s.replace(/-/g, ' minus ');
  s = s.replace(/\*/g, ' times ');
  s = s.replace(/\//g, ' over ');
  s = s.replace(/\|/g, ' vertical bar ');
  s = s.replace(/:/g, ' to ');
  s = s.replace(/</g, ' less than ');
  s = s.replace(/>/g, ' greater than ');
  s = s.replace(/([A-Za-z0-9)])\s*!/g, '$1 factorial ');
  s = s.replace(/'/g, ' prime ');
  s = s.replace(/[()[\]{}]/g, ' ');
  s = s.replace(/\^|_/g, ' ');
  s = s.replace(/\s+/g, ' ');
  s = s.replace(/\b(of)\s+\1\b/gi, '$1');
  s = s.replace(/\s+,/g, ',');
  s = s.replace(/^[\s,.;:]+|[\s,;:]+$/g, '');
  return s.trim();
}

/**
 * Convert a LaTeX-ish math expression into words. This is not a TeX engine;
 * it is a speech converter for the notation people actually paste into a
 * reader: equations, fractions, roots, sums, integrals, Greek letters, sets,
 * and the usual operators.
 */
export function latexToSpeech(input: string, depth = 0): string {
  if (depth > 8) return input;
  let s = input;

  // Comments and invisible spacing commands.
  s = s.replace(/%[^\n]*/g, ' ');
  s = s.replace(/\\left\s*|\\right\s*/g, '');
  s = s.replace(/\\(?:big|Big|bigg|Bigg)\s*/g, '');
  s = s.replace(/\\(?:displaystyle|textstyle|scriptstyle|limits|nolimits)\b/g, '');

  // Matrices are read row by row. This has to happen before the generic
  // environment cleanup below throws away the row and column markers.
  s = s.replace(
    /\\begin\{([pbvBV]?|small)?matrix\}([\s\S]*?)\\end\{\1matrix\}/g,
    (_match, _kind: string, body: string) => {
      const rows = body
        .split(/\\\\/)
        .map((row) => row.trim())
        .filter(Boolean)
        .map((row) =>
          row
            .split('&')
            .map((cell) => latexToSpeech(cell, depth + 1).trim())
            .filter(Boolean)
            .join(', '),
        )
        .filter(Boolean);
      return rows.length > 0 ? ` matrix ${rows.join('; ')} ` : ' ';
    },
  );

  // Environments and matrix row separators.
  s = s.replace(/\\begin\{[^{}]*\}|\\end\{[^{}]*\}/g, ' ');
  s = s.replace(/&/g, ', ');
  s = s.replace(/\\\\/g, '; ');

  // Common number sets.
  s = s.replace(/\\mathbb\s*\{\s*([RNZQC])\s*\}/g, (_match, letter: string) => {
    const names: Record<string, string> = {
      R: 'the real numbers',
      N: 'the natural numbers',
      Z: 'the integers',
      Q: 'the rational numbers',
      C: 'the complex numbers',
    };
    return ` ${names[letter] ?? letter} `;
  });

  // Text-like wrappers.
  s = s.replace(
    /\\(?:text|textrm|textnormal|mathrm|mathbf|mathit|mathsf|mathtt|operatorname|mathcal|mathfrak|mbox)\s*\{([^{}]*)\}/g,
    ' $1 ',
  );
  s = s.replace(/\\href\s*\{[^{}]*\}\s*\{([^{}]*)\}/g, ' $1 ');
  s = s.replace(/\\(?:url|includegraphics)\s*\{[^{}]*\}/g, ' ');

  // Accents and decorated symbols.
  s = s.replace(
    /\\(overline|bar|hat|widehat|vec|dot|ddot|tilde|widetilde)\s*\{([^{}]*)\}/g,
    (_match, kind: string, body: string) => {
      if (kind === 'vec') return ` vector ${body} `;
      if (kind === 'hat' || kind === 'widehat') return ` ${body} hat `;
      if (kind === 'tilde' || kind === 'widetilde') return ` ${body} tilde `;
      if (kind === 'dot') return ` ${body} dot `;
      if (kind === 'ddot') return ` ${body} double dot `;
      return ` ${body} bar `;
    },
  );

  // Roots, including nested roots.
  for (let i = 0; i < 8; i += 1) {
    const next = s.replace(
      /\\sqrt\s*\[\s*([^{}]*?)\s*\]\s*\{([^{}]*)\}/g,
      (_match, index: string, body: string) => {
        const value = index.trim();
        const label =
          value === '2' ? 'square' : value === '3' ? 'cube' : ordinalWord(index);
        return ` ${label} root of ${body} `;
      },
    );
    if (next === s) break;
    s = next;
  }
  for (let i = 0; i < 8; i += 1) {
    const next = s.replace(/\\sqrt\s*\{([^{}]*)\}/g, ' square root of $1 ');
    if (next === s) break;
    s = next;
  }

  // Fractions, from the inside out.
  for (let i = 0; i < 16; i += 1) {
    const next = s.replace(
      /\\(?:d|t)?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g,
      ' $1 over $2 ',
    );
    if (next === s) break;
    s = next;
  }

  // Limits in the forms people write most often.
  s = s.replace(
    /\\lim\s*_\{\s*([^{}]*?)\s*\\to\s*([^{}]*?)\s*\}/g,
    (_match, from: string, to: string) =>
      ` limit as ${latexToSpeech(from, depth + 1)} approaches ${latexToSpeech(to, depth + 1)} of `,
  );

  // Big operators with optional limits.
  const bigOperatorPattern =
    /\\(sum|prod|int|iint|iiint|oint)(?![A-Za-z])\s*(?:_\{([^{}]*)\}|_([^\s{}]))?\s*(?:\^\{([^{}]*)\}|\^([^\s{}]))?/g;
  s = s.replace(
    bigOperatorPattern,
    (_match, operator: string, subBraced: string, subSingle: string, supBraced: string, supSingle: string) => {
      const names: Record<string, string> = {
        sum: 'sum',
        prod: 'product',
        int: 'integral',
        iint: 'double integral',
        iiint: 'triple integral',
        oint: 'contour integral',
      };
      const sub = subBraced ?? subSingle;
      const sup = supBraced ?? supSingle;
      const from = sub ? ` from ${latexToSpeech(sub, depth + 1)}` : '';
      const to = sup ? ` to ${latexToSpeech(sup, depth + 1)}` : '';
      return ` ${names[operator] ?? operator}${from}${to} of `;
    },
  );

  // Superscripts and subscripts.
  s = s.replace(/\^\s*\{\s*([^{}]*)\s*\}/g, (_match, exponent: string) => powerWords(exponent));
  s = s.replace(/\^\s*([A-Za-z0-9+-])/g, (_match, exponent: string) => powerWords(exponent));
  s = s.replace(/_\s*\{\s*([^{}]*)\s*\}/g, (_match, subscript: string) => subWords(subscript));
  s = s.replace(/_\s*([A-Za-z0-9])/g, (_match, subscript: string) => subWords(subscript));

  // Commands with arguments that should not leak their labels.
  s = s.replace(/\\textcolor\s*\{[^{}]*\}\s*\{([^{}]*)\}/g, ' $1 ');
  s = s.replace(/\\color\s*\{[^{}]*\}/g, ' ');
  s = s.replace(/\\colorbox\s*\{[^{}]*\}\s*\{([^{}]*)\}/g, ' $1 ');
  s = s.replace(/\\boxed\s*\{([^{}]*)\}/g, ' $1 ');
  s = s.replace(/\\label\s*\{[^{}]*\}/g, ' ');
  s = s.replace(/\\tag\s*\{[^{}]*\}/g, ' ');
  s = s.replace(/\\(?:cite|citep|citet|nocite)\s*\{[^{}]*\}/g, ' ');
  s = s.replace(/\\(?:ref|eqref|autoref)\s*\{[^{}]*\}/g, ' reference ');
  s = s.replace(/\\nonumber|\\notag/g, ' ');
  s = s.replace(/\\pmod\s*\{([^{}]*)\}/g, ' modulo $1 ');
  s = s.replace(/\\bmod|\\mod/g, ' modulo ');
  s = s.replace(/\\not\b/g, ' not ');

  // Named functions and symbols.
  s = s.replace(/\\([A-Za-z]+)\*?/g, (match, name: string) => {
    if (GREEK[name]) return ` ${GREEK[name]} `;
    if (MATH_WORDS[name]) return ` ${MATH_WORDS[name]} `;
    return match;
  });

  // Anything left is an unsupported command; drop the backslash word but keep
  // its argument content, which is often the useful part.
  s = s.replace(/\\[A-Za-z]+\*?/g, ' ');
  s = s.replace(/\\(.)/g, '$1');

  // Final symbols, brace removal, and spacing.
  s = mathOperators(s);
  return s;
}

function codeToSpeech(code: string): string {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|\s)\/\/[^\n]*/g, ' ')
    .replace(/(^|\s)#[^\n]*/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_$-]+/g, ' ')
    .replace(/[{}()[\];,.<>=+*/|&!?:"'`\\]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function looksLikeMath(value: string): boolean {
  const text = value.trim();
  if (!text) return false;
  if (/\\[A-Za-z]+/.test(text)) return true;
  if (/[\^_{}=<>]/.test(text)) return true;
  if (/[+\-*/]/.test(text) && text.length > 2) return true;
  if (/^[A-Za-z][A-Za-z0-9]?$/.test(text)) return true;
  if (/^[A-Za-z]\s*[=<>]\s*/.test(text)) return true;
  if (/^\d+(\.\d+)?$/.test(text)) return false;
  return false;
}

function speakBareLatexCommands(text: string): string {
  let s = text;

  for (let i = 0; i < 8; i += 1) {
    const next = s.replace(
      /\\(?:d|t)?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g,
      ' $1 over $2 ',
    );
    if (next === s) break;
    s = next;
  }

  s = s.replace(
    /\\sqrt\s*\[\s*([^{}]*?)\s*\]\s*\{([^{}]*)\}/g,
    (_match, index: string, body: string) => {
      const value = index.trim();
      const label =
        value === '2' ? 'square' : value === '3' ? 'cube' : ordinalWord(index);
      return ` ${label} root of ${body} `;
    },
  );
  s = s.replace(/\\sqrt\s*\{([^{}]*)\}/g, ' square root of $1 ');
  s = s.replace(/\\mathbb\s*\{\s*([RNZQC])\s*\}/g, (_match, letter: string) => {
    const names: Record<string, string> = {
      R: 'the real numbers',
      N: 'the natural numbers',
      Z: 'the integers',
      Q: 'the rational numbers',
      C: 'the complex numbers',
    };
    return ` ${names[letter] ?? letter} `;
  });
  s = s.replace(
    /\\(?:text|textrm|textnormal|mathrm|mathbf|mathit|mathsf|mathtt|operatorname|mathcal|mathfrak|mbox)\s*\{([^{}]*)\}/g,
    ' $1 ',
  );
  s = s.replace(
    /\\(overline|bar|hat|widehat|vec|dot|ddot|tilde|widetilde)\s*\{([^{}]*)\}/g,
    (_match, kind: string, body: string) => {
      if (kind === 'vec') return ` vector ${body} `;
      if (kind === 'hat' || kind === 'widehat') return ` ${body} hat `;
      if (kind === 'tilde' || kind === 'widetilde') return ` ${body} tilde `;
      if (kind === 'dot') return ` ${body} dot `;
      if (kind === 'ddot') return ` ${body} double dot `;
      return ` ${body} bar `;
    },
  );
  s = s.replace(/\\([A-Za-z]+)\*?/g, (_match, name: string) => {
    if (GREEK[name]) return ` ${GREEK[name]} `;
    if (MATH_WORDS[name]) return ` ${MATH_WORDS[name]} `;
    return ' ';
  });

  return s;
}

function cleanLatexDocument(text: string): string {
  let s = text;
  s = s.replace(
    /\\(section|subsection|subsubsection|chapter|part|paragraph)\*?\s*\{([^{}]*)\}/g,
    '\n$2.\n',
  );
  s = s.replace(/\\(title|author|date|caption)\s*\{([^{}]*)\}/g, ' $2. ');
  s = s.replace(
    /\\(textbf|textit|emph|underline|texttt|textrm|textsf|textsc)\s*\{([^{}]*)\}/g,
    ' $2 ',
  );
  s = s.replace(/\\href\s*\{[^{}]*\}\s*\{([^{}]*)\}/g, ' $1 ');
  s = s.replace(/\\(?:url|includegraphics)\s*\{[^{}]*\}/g, ' ');
  s = s.replace(/\\(?:cite|citep|citet|label|index|footnote)\*?\s*\{[^{}]*\}/g, ' ');
  s = s.replace(/\\(?:ref|eqref)\s*\{[^{}]*\}/g, ' reference ');
  s = s.replace(/\\item\b/g, '\n');
  s = s.replace(/\\begin\{[^{}]*\}|\\end\{[^{}]*\}/g, ' ');
  s = s.replace(/\\\\/g, ' ');
  s = s.replace(/~+/g, ' ');
  s = s.replace(/\\([&%$#_{}])/g, (_match, character: string) => {
    const words: Record<string, string> = {
      '&': 'and',
      '%': 'percent',
      $: 'dollars',
      '#': 'number',
      _: ' ',
      '{': '',
      '}': '',
    };
    return words[character] ?? character;
  });
  s = s.replace(
    /\\(?:vspace|hspace|smallskip|medskip|bigskip|newpage|clearpage|centering|maketitle|tableofcontents)\*?\s*(?:\{[^{}]*\})?/g,
    ' ',
  );
  s = speakBareLatexCommands(s);
  s = s.replace(/\\[A-Za-z]+\*?/g, ' ');
  s = s.replace(/[{}]/g, '');
  return s;
}

function stripMarkdown(text: string): string {
  let s = text;

  // Images keep their alt text; links keep their label.
  s = s.replace(/!\[([^\]]*)\]\([^)]*\)/g, ' $1 ');
  s = s.replace(/!\[([^\]]*)\]\[[^\]]*\]/g, ' $1 ');
  s = s.replace(/\[([^\]]+)\]\([^)]*\)/g, ' $1 ');
  s = s.replace(/\[([^\]]+)\]\[[^\]]*\]/g, ' $1 ');
  s = s.replace(/^[ \t]*\[[^\]]+\]:[ \t]*\S+.*$/gm, ' ');
  s = s.replace(/\[\^[^\]]+\]/g, ' ');
  s = s.replace(/^[ \t]*\[\^[^\]]+\]:.*$/gm, ' ');
  s = s.replace(/\[(\d+(?:\s*[-,–]\s*\d+)*)\]/g, ' ');
  s = s.replace(
    /\[(?:see|cf\.?|e\.g\.,?|i\.e\.,?)\s+\d+(?:\s*[-,–]\s*\d+)*\]/gi,
    ' ',
  );

  // Block structure.
  s = s.replace(/^[ \t]*#{1,6}[ \t]+/gm, '');
  s = s.replace(/^[ \t]*>[ \t]?/gm, '');
  s = s.replace(/^[ \t]*(?:[-*+]|\d+[.)])[ \t]+/gm, '');
  s = s.replace(/^[ \t]*\[[ xX]\][ \t]+/gm, '');
  s = s.replace(/^[ \t]*([-*_])(?:[ \t]*\1){2,}[ \t]*$/gm, ' ');
  s = s.replace(/^[ \t]*\|?[ \t]*:?-{2,}:?[ \t]*(?:\|[ \t]*:?-{2,}:?[ \t]*)+\|?[ \t]*$/gm, ' ');
  s = s.replace(/^[ \t]*\|?(.*?)\|?[ \t]*$/gm, (line) => {
    if (!line.includes('|')) return line;
    return line
      .replace(/^\s*\|/, '')
      .replace(/\|\s*$/, '')
      .split('|')
      .map((cell) => cell.trim())
      .filter(Boolean)
      .join(', ');
  });

  // Inline emphasis. Keep underscores inside identifiers such as snake_case.
  s = s.replace(/\*\*\*([^*\n]+)\*\*\*/g, '$1');
  s = s.replace(/\*\*([^*\n]+)\*\*/g, '$1');
  s = s.replace(/\*([^*\s](?:[^*\n]*?[^*\s])?)\*/g, '$1');
  s = s.replace(/___([^_\n]+)___/g, '$1');
  s = s.replace(/__([^_\n]+)__/g, '$1');
  s = s.replace(/(?<![\w])_([^_\n]+)_(?![\w])/g, '$1');
  s = s.replace(/~~([^~\n]+)~~/g, '$1');
  s = s.replace(/==([^=\n]+)==/g, '$1');

  // Escaped markdown characters.
  s = s.replace(/\\([\\`*_{}[\]()#+\-.!])/g, '$1');
  return s;
}

function removeHtml(text: string): string {
  let s = text;
  s = s.replace(/<script\b[\s\S]*?<\/script>/gi, ' ');
  s = s.replace(/<style\b[\s\S]*?<\/style>/gi, ' ');
  s = s.replace(/<!--[\s\S]*?-->/g, ' ');
  s = s.replace(/<br\s*\/?>/gi, '\n');
  s = s.replace(/<\/(?:p|div|li|h[1-6]|tr|blockquote)>/gi, '\n');
  s = s.replace(/<(?:https?|mailto):[^>]+>/gi, (match) => match.slice(1, -1));
  s = s.replace(/<\/?[A-Za-z][^>]*>/g, ' ');
  return decodeEntities(s);
}

function countEmoji(text: string): number {
  const matches = text.match(/[\u{1f000}-\u{1faff}\u{2600}-\u{27bf}]/gu);
  return matches?.length ?? 0;
}

function cleanSymbols(text: string, stats: CleanupStats, options: CleanupOptions): string {
  let s = text;

  // URLs and emails go first so their punctuation is never turned into words.
  // Trailing sentence punctuation is preserved; otherwise "a@b.com. Next"
  // would lose the period and run two sentences together.
  s = s.replace(
    /\b(?:https?:\/\/|www\.)[^\s<>()]+|\b[\w.+-]+@[\w-]+\.[\w.-]+/gi,
    (match) => {
      stats.links += 1;
      const trailing = match.match(/[.,;:!?]+$/)?.[0] ?? '';
      if (!options.readUrls) return trailing;
      return ` link${trailing} `;
    },
  );

  // Math that survived outside delimiters: x^2, x_i, and friends.
  s = s.replace(
    /\b([A-Za-z])\s*\^\s*\{([^{}]+)\}/g,
    (_match, base: string, exponent: string) => ` ${base}${powerWords(exponent)} `,
  );
  s = s.replace(
    /\b([A-Za-z])\s*\^\s*([A-Za-z0-9]+)/g,
    (_match, base: string, exponent: string) => ` ${base}${powerWords(exponent)} `,
  );
  s = s.replace(
    /\b([A-Za-z])\s*_\s*\{([^{}]+)\}(?![A-Za-z0-9_])/g,
    (_match, base: string, subscript: string) => ` ${base}${subWords(subscript)} `,
  );
  s = s.replace(
    /\b([A-Za-z])\s*_\s*([A-Za-z0-9]+)(?![A-Za-z0-9_])/g,
    (_match, base: string, subscript: string) => ` ${base}${subWords(subscript)} `,
  );

  // Currency before symbols so $5 does not become "dollars 5".
  s = s.replace(/\$\s*(\d[\d,]*(?:\.\d+)?)/g, '$1 dollars');
  s = s.replace(/€\s*(\d[\d,]*(?:\.\d+)?)/g, '$1 euros');
  s = s.replace(/£\s*(\d[\d,]*(?:\.\d+)?)/g, '$1 pounds');
  s = s.replace(/¥\s*(\d[\d,]*(?:\.\d+)?)/g, '$1 yen');

  s = s.replace(/C\+\+/g, 'C plus plus');
  s = s.replace(/C#/g, 'C sharp');
  s = s.replace(/\.NET/g, 'dot net');
  s = s.replace(/(\d)\s*%/g, '$1 percent');
  s = s.replace(/%/g, ' percent ');
  s = s.replace(/&/g, ' and ');
  s = s.replace(/\+/g, ' plus ');
  s = s.replace(/\s*=\s*/g, ' equals ');
  s = s.replace(/≤/g, ' less than or equal to ');
  s = s.replace(/≥/g, ' greater than or equal to ');
  s = s.replace(/≈/g, ' approximately ');
  s = s.replace(/≠/g, ' not equal to ');
  s = s.replace(/±/g, ' plus or minus ');
  s = s.replace(/×/g, ' times ');
  s = s.replace(/÷/g, ' divided by ');
  s = s.replace(/∞/g, ' infinity ');
  s = s.replace(/√/g, ' square root of ');
  s = s.replace(/→|⟶/g, ' leads to ');
  s = s.replace(/←/g, ' from ');
  s = s.replace(/↔/g, ' to ');
  s = s.replace(/⇒/g, ' implies ');
  s = s.replace(/⇔/g, ' if and only if ');
  s = s.replace(/°C/g, ' degrees Celsius ');
  s = s.replace(/°F/g, ' degrees Fahrenheit ');
  s = s.replace(/°/g, ' degrees ');
  s = s.replace(/©/g, ' copyright ');
  s = s.replace(/®/g, ' registered ');
  s = s.replace(/™/g, ' trademark ');
  s = s.replace(/§/g, ' section ');
  s = s.replace(/@/g, ' at ');
  s = s.replace(/</g, ' less than ');
  s = s.replace(/>/g, ' greater than ');
  s = s.replace(/\s*\n\s*/g, '\n');

  if (options.expandAbbreviations) {
    for (const [pattern, replacement] of ABBREVIATIONS) {
      s = s.replace(pattern, replacement);
    }
  }

  const emojiCount = countEmoji(s);
  if (emojiCount > 0) {
    stats.emoji += emojiCount;
    s = s.replace(/[\u{1f000}-\u{1faff}\u{2600}-\u{27bf}]/gu, ' ');
    s = s.replace(/\ufe0f/g, '');
  }

  s = cleanPlainText(s);
  return s;
}

/**
 * Remove page furniture: running heads and footers repeated down a document,
 * plus standalone page numbers. Lines inside fenced code are never touched,
 * and a line only counts as a repeat when it is short and word-like, so
 * repeated short code lines or refrains are not mistaken for headers.
 * Digits are masked when counting, so "Smith et al. 41" and "Smith et al. 42"
 * are recognised as the same running head.
 */
function boilerplateKey(line: string): string {
  return line
    .toLowerCase()
    .replace(/\d+/g, '#')
    .replace(/[^a-z# ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isPageNumberLine(trimmed: string): boolean {
  return (
    /^(?:page\s+)?\d{1,4}(?:\s*(?:of|\/|-)\s*\d{1,4})?$/i.test(trimmed) ||
    /^-\s*\d+\s*-$/.test(trimmed)
  );
}

function stripBoilerplate(text: string, stats: CleanupStats): string {
  interface Row {
    text: string;
    inFence: boolean;
  }

  const segments: Row[][] = text.split('\f').map((segment) => {
    let inFence = false;
    return segment.split('\n').map((line) => {
      const row: Row = { text: line, inFence };
      if (/^\s*(?:```|~~~)/.test(line)) inFence = !inFence;
      return row;
    });
  });

  const countable = (row: Row): string | null => {
    if (row.inFence) return null;
    const trimmed = row.text.trim();
    if (!trimmed || trimmed.length > 120) return null;
    const key = boilerplateKey(trimmed);
    const letters = key.match(/[a-z]/g)?.length ?? 0;
    return key.length >= 4 && letters >= 3 ? key : null;
  };

  const counts = new Map<string, number>();
  for (const segment of segments) {
    for (const row of segment) {
      const key = countable(row);
      if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }

  // First/last lines of each page: the same head or foot on two pages is
  // furniture even when the document has fewer than three pages.
  const edgeCounts = new Map<string, number>();
  const edgeRows = new Set<Row>();
  for (const segment of segments) {
    const filled = segment.filter((row) => row.text.trim().length > 0);
    const edges = [filled[0], filled[filled.length - 1]].filter(
      (row): row is Row => Boolean(row),
    );
    for (const row of edges) {
      const key = countable(row);
      if (!key) continue;
      edgeCounts.set(key, (edgeCounts.get(key) ?? 0) + 1);
      edgeRows.add(row);
    }
  }

  const kept: string[] = [];
  for (const segment of segments) {
    for (const row of segment) {
      const trimmed = row.text.trim();
      if (!row.inFence && trimmed) {
        const key = countable(row);
        const repeated = key !== null && (counts.get(key) ?? 0) >= 3;
        const pageEdge =
          key !== null && edgeRows.has(row) && (edgeCounts.get(key) ?? 0) >= 2;
        if (isPageNumberLine(trimmed) || repeated || pageEdge) {
          stats.boilerplate += 1;
          continue;
        }
      }
      kept.push(row.text);
    }
  }
  return kept.join('\n');
}

export function normalizeText(source: string, options: CleanupOptions = defaultCleanupOptions): CleanupResult {
  const stats: CleanupStats = { math: 0, codeBlocks: 0, links: 0, emoji: 0, boilerplate: 0 };
  if (!source.trim()) return { text: '', stats };

  let text = source.replace(/\r\n?/g, '\n').replace(/^\uFEFF/, '');

  // YAML front matter and document comments.
  text = text.replace(/^---\n[\s\S]*?\n---\n?/, ' ');
  text = text.replace(/<!--[\s\S]*?-->/g, ' ');

  if (options.skipBoilerplate) {
    text = stripBoilerplate(text, stats);
  }

  // Fenced code blocks are removed before anything else can mistake their
  // contents for math or markdown.
  text = text.replace(
    /^[ \t]*(`{3,}|~{3,})[^\n]*\n([\s\S]*?)^[ \t]*\1[ \t]*$/gm,
    (_match, _fence: string, code: string) => {
      stats.codeBlocks += 1;
      return options.readCode ? `\n${codeToSpeech(code)}\n` : '\n';
    },
  );
  // Inline code stays readable; only the backticks are noise.
  text = text.replace(/`([^`\n]+)`/g, (_match, code: string) => code.replace(/_+/g, ' '));

  // Display math.
  text = text.replace(/\$\$([\s\S]*?)\$\$/g, (_match, value: string) => {
    stats.math += 1;
    return options.readMath ? ` ${latexToSpeech(value)} ` : ' ';
  });
  text = text.replace(/\\\[([\s\S]*?)\\\]/g, (_match, value: string) => {
    stats.math += 1;
    return options.readMath ? ` ${latexToSpeech(value)} ` : ' ';
  });
  text = text.replace(/\\\(([\s\S]*?)\\\)/g, (_match, value: string) => {
    stats.math += 1;
    return options.readMath ? ` ${latexToSpeech(value)} ` : ' ';
  });
  text = text.replace(
    /\\begin\{(equation|align|aligned|gather|multline|eqnarray|displaymath)\*?\}([\s\S]*?)\\end\{\1\}/g,
    (_match, _environment: string, value: string) => {
      stats.math += 1;
      return options.readMath ? ` ${latexToSpeech(value)} ` : ' ';
    },
  );

  // Inline math. The lookahead keeps "$5 and $10" from being treated as one
  // giant equation.
  text = text.replace(/(?<!\\)\$(?!\$)([^$\n]{1,400}?)(?<!\\)\$/g, (match, value: string) => {
    if (!looksLikeMath(value)) return match;
    stats.math += 1;
    return options.readMath ? ` ${latexToSpeech(value)} ` : ' ';
  });

  // LaTeX documents often have commands outside math mode.
  text = cleanLatexDocument(text);

  if (options.stripMarkdown) {
    text = stripMarkdown(text);
  }
  text = removeHtml(text);

  if (!options.stripMarkdown) {
    text = text.replace(/[*_~]{1,3}([^*_~\n]+)[*_~]{1,3}/g, '$1');
    if (options.neutralizeMarkup) {
      // Leftover emphasis markers are noise to a voice: read them as a
      // short pause instead of spelling the symbol out.
      text = text.replace(/[*_~]{1,3}/g, ', ');
    }
  } else if (options.neutralizeMarkup) {
    // Even with stripping on, a lone * or _ (a multiplication sign, an
    // unmatched marker) reaches the voice as a symbol. Soften those too.
    text = text.replace(/(?<=[\w])\s*[*_]\s*(?=[\w])/g, ' x ');
    text = text.replace(/[*_~]{2,}/g, ', ');
  }

  text = cleanSymbols(text, stats, options);
  text = collapseSpaces(text);
  if (text && !/[.!?…]$/.test(text)) text += '.';
  return { text, stats };
}


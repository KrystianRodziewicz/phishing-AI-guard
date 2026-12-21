export interface CharacterReplacement {
  index: number;
  from: string;
  to: string;
}

export interface LookalikeMatch {
  candidate: string;
  brand: string;
  replacements: CharacterReplacement[];
}

const replacements: Readonly<Record<string, string>> = {
  "0": "o",
  "4": "a"
};

// Accepts one hostname token and one brand token.
// Does not parse a complete URL or establish phishing.
export function matchAsciiLookalike(
  candidate: string,
  brandToken: string
): LookalikeMatch | null {
  const token = candidate.toLowerCase();
  const brand = brandToken.toLowerCase();

  // This version supports ASCII letters and digits only.
  // Skip short brand names to reduce accidental matches.
  if (!/^[a-z]{6,}$/.test(brand)) return null;
  if (!/^[a-z0-9]+$/.test(token)) return null;
  if (token.length !== brand.length) return null;
  if (token === brand) return null;

  const changes: CharacterReplacement[] = [];
  let normalized = "";

  for (let index = 0; index < token.length; index++) {
    const character = token.charAt(index);
    const replacement = replacements[character];

    if (replacement !== undefined) {
      normalized += replacement;
      changes.push({
        index,
        from: character,
        to: replacement
      });
    } else {
      normalized += character;
    }
  }

  if (changes.length === 0 || normalized !== brand) {
    return null;
  }

  return {
    candidate: token,
    brand,
    replacements: changes
  };
}

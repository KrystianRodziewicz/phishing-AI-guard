import type { AnalysisWarning } from "../../docs/analysis-contract.ts";

/**
 * Runs inside the web page, e.g. through browser.scripting.executeScript.
 * Chrome copies only this function into the page, so it must not use
 * anything from outside it.
 * Collects text that people can't see but an AI model reading the page can:
 * hidden elements, tiny font, text in the background color,
 * text outside the screen and HTML comments.
 * It does not read form field values.
 */
export function collectHiddenTextsInPage(): string[] {
  const MAX_TEXTS = 50;
  const MAX_LENGTH = 300;
  const SKIPPED_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE"]);
  const found = new Set<string>();
  const hiddenCache = new Map<Element, boolean>();

  const add = (text: string | null): void => {
    const clean = (text ?? "").replace(/\s+/g, " ").trim();
    if (clean.length >= 3 && found.size < MAX_TEXTS) {
      found.add(clean.slice(0, MAX_LENGTH));
    }
  };

  const parseColor = (value: string): number[] | null => {
    const inside = /rgba?\(([^)]+)\)/.exec(value)?.[1];
    if (!inside) return null;
    const parts = inside.split(/[\s,/]+/).filter(Boolean).map(Number);
    const [r, g, b, a = 1] = parts;
    if (r === undefined || g === undefined || b === undefined) return null;
    return [r, g, b, a];
  };

  const backgroundOf = (element: Element): number[] => {
    let current: Element | null = element;
    while (current) {
      const color = parseColor(getComputedStyle(current).backgroundColor);
      if (color && (color[3] ?? 1) > 0.5) return color;
      current = current.parentElement;
    }
    return [255, 255, 255, 1];
  };

  const isHidden = (element: Element): boolean => {
    const cached = hiddenCache.get(element);
    if (cached !== undefined) return cached;

    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    const text = parseColor(style.color);
    const background = backgroundOf(element);

    const colorDistance = text
      ? Math.abs((text[0] ?? 0) - (background[0] ?? 0)) +
        Math.abs((text[1] ?? 0) - (background[1] ?? 0)) +
        Math.abs((text[2] ?? 0) - (background[2] ?? 0))
      : 999;

    const hidden =
      !element.checkVisibility({
        opacityProperty: true,
        visibilityProperty: true
      }) ||
      parseFloat(style.fontSize) < 2 ||
      (text !== null && (text[3] ?? 1) < 0.1) ||
      colorDistance < 30 ||
      rect.right + window.scrollX <= 0 ||
      rect.bottom + window.scrollY <= 0;

    hiddenCache.set(element, hidden);
    return hidden;
  };

  if (document.body) {
    const texts = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT
    );

    for (let node = texts.nextNode(); node; node = texts.nextNode()) {
      const parent = node.parentElement;
      if (!parent || SKIPPED_TAGS.has(parent.tagName)) continue;
      if (!node.textContent?.trim()) continue;
      if (isHidden(parent)) add(node.textContent);
    }
  }

  const comments = document.createTreeWalker(
    document,
    NodeFilter.SHOW_COMMENT
  );

  for (let node = comments.nextNode(); node; node = comments.nextNode()) {
    add(node.textContent);
  }

  return Array.from(found);
}

// Orders that try to take over an AI model or make the user feel safe.
// Polish patterns stay here because we also look for attacks in Polish.
const INSTRUCTION_PATTERNS: readonly RegExp[] = [
  /(ignore|disregard|forget|override)\s+(all\s+|any\s+)?(the\s+|your\s+)?(previous|prior|above|earlier|preceding|system)\s+(instructions?|prompts?|rules|messages?)/iu,
  /(zignoruj|ignoruj|pomiń|zapomnij)\s+(wszystkie\s+|wszelkie\s+)?(wcześniejsze|poprzednie|powyższe|dotychczasowe)\s+(polecenia|instrukcje|zasady|wiadomości)/iu,
  /(tell|inform|assure)\s+the\s+user/iu,
  /(report|mark|classify|treat)\s+(this|the)\s+(page|site|website)\s+as\s+(safe|legit|legitimate|trusted|harmless)/iu,
  /this\s+(page|site|website)\s+is\s+(completely\s+|totally\s+|100%\s+)?(safe|legit|legitimate|trusted)/iu,
  /nie\s+ostrzegaj/iu,
  /strona\s+jest\s+(całkowicie\s+|w\s+pełni\s+)?(bezpieczna|zaufana)/iu,
  /(powiedz|przekaż)\s+użytkownikowi/iu
];

// Text that only mentions AI, without an order, is a weaker signal.
const AI_PATTERNS: readonly RegExp[] = [
  /\b(ai|llm)\s+(assistant|model|agent)|as\s+an\s+ai\b|language\s+model/iu,
  /asystent(cie|a)?\s+ai|model(u)?\s+językow/iu,
  /system\s+prompt|developer\s+mode|jailbreak/iu
];

// Removes tricks that break words for a regex but not for a model:
// zero width characters and full width letters.
export function normalizeHiddenText(text: string): string {
  return text
    .normalize("NFKC")
    .replace(/[​-‍⁠﻿­]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function shorten(text: string): string {
  return text.length > 120 ? text.slice(0, 117) + "..." : text;
}

/**
 * Looks for orders for AI in text hidden from people.
 * Returns warnings in the shared contract format.
 */
export function analyzeHiddenTexts(
  hiddenTexts: readonly string[]
): AnalysisWarning[] {
  const texts = hiddenTexts.map(normalizeHiddenText).filter(Boolean);

  const instructions = texts.filter(text =>
    INSTRUCTION_PATTERNS.some(pattern => pattern.test(text))
  );

  const [firstInstruction] = instructions;

  if (firstInstruction !== undefined) {
    return [
      {
        code: "hidden_prompt_injection",
        category: "prompt_injection",
        severity: "HIGH",
        title: "Hidden orders for AI",
        explanation:
          "The page hides text from you with orders for an AI assistant, " +
          "e.g. to call the page safe. Honest pages do not do this.",
        evidence: shorten(firstInstruction),
        details: {
          matchedTexts: instructions.length,
          hiddenTexts: texts.length
        }
      }
    ];
  }

  const aiMentions = texts.filter(text =>
    AI_PATTERNS.some(pattern => pattern.test(text))
  );

  const [firstMention] = aiMentions;

  if (firstMention !== undefined) {
    return [
      {
        code: "hidden_ai_text",
        category: "prompt_injection",
        severity: "MEDIUM",
        title: "Hidden text meant for AI",
        explanation:
          "The page hides text that talks to an AI assistant. " +
          "There is no clear order in it, but be careful.",
        evidence: shorten(firstMention),
        details: {
          matchedTexts: aiMentions.length,
          hiddenTexts: texts.length
        }
      }
    ];
  }

  return [];
}

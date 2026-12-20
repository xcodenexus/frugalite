import type { AssistantCategory } from "./draft-schema.ts";

type TransactionKind = "income" | "expense" | "refund" | "savings_contribution";

const MIN_PARTIAL_LENGTH = 4;
const FALLBACK_NAMES = /^(other|others|miscellaneous|misc|general|uncategori[sz]ed|everything else)$/;

function normalize(value: string): string {
  return value.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();
}

function tokens(value: string): string[] {
  return normalize(value).split(" ").filter((word) => word.length >= MIN_PARTIAL_LENGTH && word !== "and");
}

function fitsKind(category: AssistantCategory, kind: TransactionKind): boolean {
  if (category.kind === "both") return true;
  return kind === "income" ? category.kind === "income" : category.kind === "expense";
}

/**
 * Finds the user's category for a model-suggested name: exact, then "Food" vs "Food & Groceries"
 * style partial matches, then the user's own "Other"-style category. Only categories that fit the
 * transaction type are considered, so an expense can never land in an income category.
 */
export function matchCategory(name: string | null, categories: AssistantCategory[], kind: TransactionKind): AssistantCategory | undefined {
  const eligible = categories.filter((item) => fitsKind(item, kind));
  const wanted = name ? normalize(name) : "";
  if (wanted) {
    const exact = eligible.find((item) => normalize(item.name) === wanted);
    if (exact) return exact;
    const partial = eligible.filter((item) => {
      const candidate = normalize(item.name);
      const shorter = Math.min(candidate.length, wanted.length);
      return shorter >= MIN_PARTIAL_LENGTH && (candidate.includes(wanted) || wanted.includes(candidate));
    });
    if (partial.length === 1) return partial[0];
    const wantedTokens = tokens(wanted);
    const overlap = eligible.filter((item) => tokens(item.name).some((word) => wantedTokens.includes(word)));
    if (overlap.length === 1) return overlap[0];
  }
  return eligible.find((item) => FALLBACK_NAMES.test(normalize(item.name)));
}

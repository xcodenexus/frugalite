import { formatPercentage, fromMinorUnits, toMinorUnits } from "./money.ts";

export type FinancialTransaction = {
  id: string;
  kind: "income" | "expense" | "transfer" | "refund" | "savings_contribution";
  scope: "personal" | "business";
  amount: string;
  transaction_date: string;
  description: string;
  category_id: string | null;
  category_name: string | null;
  income_source: string | null;
  item_name: string | null;
};

export type CategoryTotal = { categoryId: string | null; categoryName: string; amount: string };
export type SourceTotal = { source: string; amount: string };

export type FinancialSummary = {
  income: string;
  expenses: string;
  refunds: string;
  savingsContributions: string;
  transfers: string;
  netCashFlow: string;
  savingsRate: string;
  expensesByCategory: CategoryTotal[];
  incomeBySource: SourceTotal[];
  highestExpense: FinancialTransaction | null;
  mostFrequentItems: Array<{ item: string; count: number }>;
  businessRevenue: string;
  businessExpenses: string;
  businessGrossProfit: string;
};

function amount(row: FinancialTransaction): bigint {
  return toMinorUnits(row.amount) ?? 0n;
}

function sum(rows: FinancialTransaction[], include: (row: FinancialTransaction) => boolean): bigint {
  return rows.reduce((total, row) => total + (include(row) ? amount(row) : 0n), 0n);
}

function descendingTotals<K>(entries: Map<K, bigint>, label: (key: K) => string): Array<{ key: K; label: string; amount: string }> {
  return [...entries.entries()]
    .sort((left, right) => left[1] === right[1] ? 0 : left[1] > right[1] ? -1 : 1)
    .map(([key, value]) => ({ key, label: label(key), amount: fromMinorUnits(value) }));
}

export function summarizeTransactions(rows: FinancialTransaction[]): FinancialSummary {
  const income = sum(rows, (row) => row.kind === "income");
  const expenses = sum(rows, (row) => row.kind === "expense") - sum(rows, (row) => row.kind === "refund");
  const refunds = sum(rows, (row) => row.kind === "refund");
  const savings = sum(rows, (row) => row.kind === "savings_contribution");
  const transfers = sum(rows, (row) => row.kind === "transfer");
  const expensesByCategoryMap = new Map<string, { id: string | null; name: string; value: bigint }>();
  const incomeBySourceMap = new Map<string, bigint>();
  const itemCounts = new Map<string, number>();

  for (const row of rows) {
    if (row.kind === "expense" || row.kind === "refund") {
      const key = row.category_id ?? "uncategorized";
      const previous = expensesByCategoryMap.get(key) ?? { id: row.category_id, name: row.category_name ?? "Other expenses", value: 0n };
      previous.value += row.kind === "refund" ? -amount(row) : amount(row);
      expensesByCategoryMap.set(key, previous);
    }
    if (row.kind === "income") {
      const source = row.income_source?.trim() || "Unspecified source";
      incomeBySourceMap.set(source, (incomeBySourceMap.get(source) ?? 0n) + amount(row));
    }
    if (row.item_name?.trim() && row.kind === "expense") {
      const item = row.item_name.trim();
      itemCounts.set(item, (itemCounts.get(item) ?? 0) + 1);
    }
  }

  const businessRevenue = sum(rows, (row) => row.scope === "business" && row.kind === "income");
  const businessExpenses = sum(rows, (row) => row.scope === "business" && row.kind === "expense") - sum(rows, (row) => row.scope === "business" && row.kind === "refund");
  const largestExpense = rows.filter((row) => row.kind === "expense").reduce<FinancialTransaction | null>((largest, row) => !largest || amount(row) > amount(largest) ? row : largest, null);
  const categoryTotals = [...expensesByCategoryMap.values()]
    .sort((left, right) => left.value === right.value ? 0 : left.value > right.value ? -1 : 1)
    .map((item) => ({ categoryId: item.id, categoryName: item.name, amount: fromMinorUnits(item.value) }));

  return {
    income: fromMinorUnits(income),
    expenses: fromMinorUnits(expenses),
    refunds: fromMinorUnits(refunds),
    savingsContributions: fromMinorUnits(savings),
    transfers: fromMinorUnits(transfers),
    netCashFlow: fromMinorUnits(income - expenses - savings),
    savingsRate: formatPercentage(savings, income),
    expensesByCategory: categoryTotals,
    incomeBySource: descendingTotals(incomeBySourceMap, (key) => key).map(({ label, amount }) => ({ source: label, amount })),
    highestExpense: largestExpense,
    mostFrequentItems: [...itemCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([item, count]) => ({ item, count })),
    businessRevenue: fromMinorUnits(businessRevenue),
    businessExpenses: fromMinorUnits(businessExpenses),
    businessGrossProfit: fromMinorUnits(businessRevenue - businessExpenses),
  };
}

import {
  BillingChannel,
  CATEGORY_LABELS,
  CHANNEL_LABELS,
  Confidence,
  Currency,
  FREQUENCY_LABELS,
  Frequency,
  MARKET,
  PlanDefinition,
  ProviderDefinition,
  REFERENCE_DATE,
  getChannelPrice,
  getPlan,
  PROVIDERS,
} from "./pricing";

export type TaxStatus = "ttc" | "ht" | "unknown";

export interface ExpenseConfig {
  active: boolean;
  planId: string;
  channel: BillingChannel;
  frequency: Frequency;
  actual: string;
  actualEur: string;
  exchangeRate: string;
  exchangeDate: string;
  taxStatus: TaxStatus;
  professionalPct: string;
  employerPaid: string;
  requested: string;
  credits: string;
  feeTier: string;
  users: string;
  note: string;
}

export interface CustomService {
  id: string;
  name: string;
  category: keyof typeof CATEGORY_LABELS;
  frequency: Frequency;
  amount: string;
  professionalPct: string;
  employerPaid: string;
  requested: string;
  note: string;
}

export interface StatementIdentity {
  name: string;
  employer: string;
  period: string;
}

export interface ComputedLine {
  id: string;
  providerId: string;
  providerName: string;
  product: string;
  planLabel: string;
  category: string;
  channel: string;
  frequency: string;
  monthlyCents: number;
  oneTimeCents: number;
  actualMonthlyCents: number | null;
  estimatedMonthlyCents: number | null;
  actualOneTimeCents: number | null;
  estimatedOneTimeCents: number | null;
  professionalCents: number;
  oneTimeProfessionalCents: number;
  personalCents: number;
  employerCents: number;
  requestedCents: number;
  basis: "actual" | "estimated" | "missing";
  referenceCents: number | null;
  referenceLabel: string;
  originalCurrency: Currency;
  taxStatus: TaxStatus;
  confidence: Confidence;
  source: string;
  verified: string;
  note: string;
  autoRequested: boolean;
}

export interface StatementTotals {
  monthlyCents: number;
  annualCents: number;
  oneTimeCents: number;
  actualMonthlyCents: number;
  estimatedMonthlyCents: number;
  actualOneTimeCents: number;
  estimatedOneTimeCents: number;
  recurringCents: number;
  variableCents: number;
  professionalCents: number;
  oneTimeProfessionalCents: number;
  personalCents: number;
  employerCents: number;
  requestedCents: number;
  remainingPersonalCents: number;
  count: number;
  estimatedCount: number;
  missingCount: number;
}

export interface StatementSnapshot {
  id: string;
  createdAt: string;
  identity: StatementIdentity;
  lines: ComputedLine[];
  totals: StatementTotals;
  referenceDate: string;
  market: string;
}

export const TAX_STATUS_LABELS: Record<TaxStatus, string> = {
  ttc: "TTC",
  ht: "HT",
  unknown: "À confirmer",
};

export function toCents(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  const text = typeof value === "number" ? String(value) : value.trim().replace(/\s|\u00a0/g, "").replace(",", ".");
  if (!text) return null;
  const number = Number(text);
  if (!Number.isFinite(number) || number < 0) return null;
  return Math.round(number * 100);
}

export function toPercent(value: string): number {
  const number = Number(String(value).replace(",", "."));
  if (!Number.isFinite(number)) return 0;
  return Math.min(100, Math.max(0, number));
}

export function formatEUR(cents: number): string {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(cents / 100);
}

export function formatCurrency(cents: number, currency: Currency, minimumFractionDigits = 2): string {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency,
    minimumFractionDigits,
    maximumFractionDigits: minimumFractionDigits,
  }).format(cents / 100);
}

export function formatDateFR(iso: string): string {
  const date = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("fr-FR", { dateStyle: "long" }).format(date);
}

export function formatPeriod(period: string): string {
  if (!period) return "Période non renseignée";
  const [year, month] = period.split("-").map(Number);
  if (!year || !month) return period;
  return new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" }).format(new Date(year, month - 1, 1));
}

export function defaultPeriod(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export function makeExpense(provider: ProviderDefinition, overrides: Partial<ExpenseConfig> = {}): ExpenseConfig {
  const plan = getPlan(provider, provider.defaultPlan);
  const channelPrice = plan?.prices?.[provider.defaultChannel] ?? plan?.prices?.web;
  return {
    active: false,
    planId: provider.defaultPlan,
    channel: provider.defaultChannel,
    frequency: channelPrice?.period === "annual" ? "annual" : provider.defaultFrequency,
    actual: "",
    actualEur: "",
    exchangeRate: "",
    exchangeDate: REFERENCE_DATE,
    taxStatus: "ttc",
    professionalPct: provider.category === "digital-infrastructure" ? "50" : "100",
    employerPaid: "",
    requested: "",
    credits: "",
    feeTier: provider.feeTiers?.[0]?.id ?? "standard",
    users: "1",
    note: "",
    ...overrides,
  };
}

export function initialExpenses(): Record<string, ExpenseConfig> {
  return Object.fromEntries(PROVIDERS.map((provider) => [provider.id, makeExpense(provider)]));
}

export function initialCustomService(): CustomService {
  return {
    id: `custom-${typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`}`,
    name: "",
    category: "digital-infrastructure",
    frequency: "monthly",
    amount: "",
    professionalPct: "50",
    employerPaid: "",
    requested: "",
    note: "",
  };
}

function applyFrequency(cents: number, frequency: Frequency): { monthly: number; oneTime: number } {
  if (frequency === "one-time") return { monthly: 0, oneTime: cents };
  if (frequency === "annual") return { monthly: Math.round(cents / 12), oneTime: 0 };
  return { monthly: cents, oneTime: 0 };
}

function priceToMonthly(price: { amount: number; period: "monthly" | "annual" }): number {
  const cents = Math.round(price.amount * 100);
  return price.period === "annual" ? Math.round(cents / 12) : cents;
}

function referenceLabel(price: { amount: number; period: "monthly" | "annual"; currency: Currency } | null, users = 1): string {
  if (!price) return "Montant libre";
  const suffix = price.period === "annual" ? "/ an" : "/ mois";
  const seats = users > 1 ? ` · ${users} utilisateurs` : "";
  return `${formatCurrency(Math.round(price.amount * 100), price.currency)} ${suffix}${seats}`;
}

function actualPaidCents(provider: ProviderDefinition, expense: ExpenseConfig): number | null {
  if (provider.supportsExchange) {
    const eur = toCents(expense.actualEur);
    if (eur !== null) return eur;
    const usd = toCents(expense.actual);
    const rate = Number(String(expense.exchangeRate).replace(",", "."));
    if (usd !== null && Number.isFinite(rate) && rate > 0) return Math.round(usd * rate);
    return null;
  }
  return toCents(expense.actual);
}

function estimateFor(provider: ProviderDefinition, plan: PlanDefinition | undefined, expense: ExpenseConfig): { monthly: number; oneTime: number } | null {
  if (plan?.free) return { monthly: 0, oneTime: 0 };

  if (provider.id === "openrouter" && plan?.id === "prepaid") {
    const credits = toCents(expense.credits);
    if (credits === null) return null;
    const fee = provider.feeTiers?.find((tier) => tier.id === expense.feeTier)?.rate ?? 0;
    return applyFrequency(Math.round(credits * (1 + fee / 100)), expense.frequency);
  }

  const price = getChannelPrice(provider, expense.planId, expense.channel);
  if (!price || price.currency !== "EUR") return null;
  const monthly = priceToMonthly(price);
  if (expense.frequency === "one-time") {
    return { monthly: 0, oneTime: Math.round(price.amount * 100) };
  }
  return { monthly, oneTime: 0 };
}

function lineNote(provider: ProviderDefinition, plan: PlanDefinition | undefined, expense: ExpenseConfig, basis: "actual" | "estimated" | "missing"): string {
  const notes: string[] = [];
  if (plan?.note) notes.push(plan.note);
  if (basis === "missing") notes.push("Montant réel à renseigner.");
  if (basis === "estimated" && plan?.prices?.web?.confidence === "estimated") notes.push("Référence web estimée, TVA française incluse.");
  if (basis === "estimated" && plan?.prices?.web?.confidence === "reported") notes.push("Référence web secondaire à confirmer.");
  if (provider.supportsExchange && basis === "actual" && !toCents(expense.actualEur) && toCents(expense.actual) !== null) {
    notes.push(`Conversion USD → EUR au taux ${expense.exchangeRate || "renseigné"} (${expense.exchangeDate || "date à préciser"}).`);
  }
  if (provider.id === "openrouter" && plan?.id === "prepaid") {
    notes.push("Frais d'achat appliqués une seule fois sur les crédits. Le montant réel payé prime.");
  }
  if (provider.id === "apple-one") notes.push("Forfait groupé : les services inclus ne sont pas comptés séparément.");
  if (expense.frequency === "annual") notes.push("Montant annuel ramené à un équivalent mensuel dans les totaux.");
  if (expense.frequency === "one-time") notes.push("Achat ponctuel exclu de la projection annuelle.");
  if (expense.note.trim()) notes.push(expense.note.trim());
  return notes.join(" ");
}

function computeLine(
  provider: ProviderDefinition,
  plan: PlanDefinition | undefined,
  expense: ExpenseConfig,
  extra: {
    id: string;
    planLabel: string;
    category: string;
    channel: string;
    frequency: string;
    source: string;
    verified: string;
    actualCents: number | null;
    estimate: { monthly: number; oneTime: number } | null;
    referenceCents: number | null;
    referenceLabel: string;
    originalCurrency: Currency;
    taxStatus: TaxStatus;
    confidence: Confidence;
    note: string;
    isCustom?: boolean;
  },
): ComputedLine {
  const actual = extra.actualCents;
  let monthly = 0;
  let oneTime = 0;
  let actualMonthly: number | null = null;
  let estimatedMonthly: number | null = null;
  let actualOneTime: number | null = null;
  let estimatedOneTime: number | null = null;
  let basis: "actual" | "estimated" | "missing" = "missing";

  if (actual !== null) {
    const applied = applyFrequency(actual, expense.frequency);
    monthly = applied.monthly;
    oneTime = applied.oneTime;
    actualMonthly = monthly;
    actualOneTime = oneTime || null;
    basis = "actual";
  } else if (extra.estimate) {
    monthly = extra.estimate.monthly;
    oneTime = extra.estimate.oneTime;
    estimatedMonthly = monthly;
    estimatedOneTime = oneTime || null;
    basis = "estimated";
  }

  const professional = Math.round((monthly * toPercent(expense.professionalPct)) / 100);
  const oneTimeProfessional = Math.round((oneTime * toPercent(expense.professionalPct)) / 100);
  const personal = monthly - professional;
  const employer = toCents(expense.employerPaid) ?? 0;
  const available = Math.max(0, professional - employer);
  const userRequested = toCents(expense.requested);
  const autoRequested = userRequested === null;
  const requested = Math.min(userRequested ?? available, available);

  const note = extra.isCustom ? extra.note : lineNote(provider, plan, expense, basis);

  return {
    id: extra.id,
    providerId: provider.id,
    providerName: provider.name,
    product: provider.product,
    planLabel: extra.planLabel,
    category: extra.category,
    channel: extra.channel,
    frequency: extra.frequency,
    monthlyCents: monthly,
    oneTimeCents: oneTime,
    actualMonthlyCents: actualMonthly,
    estimatedMonthlyCents: estimatedMonthly,
    actualOneTimeCents: actualOneTime,
    estimatedOneTimeCents: estimatedOneTime,
    professionalCents: professional,
    oneTimeProfessionalCents: oneTimeProfessional,
    personalCents: personal,
    employerCents: employer,
    requestedCents: requested,
    basis,
    referenceCents: extra.referenceCents,
    referenceLabel: extra.referenceLabel,
    originalCurrency: extra.originalCurrency,
    taxStatus: extra.taxStatus,
    confidence: extra.confidence,
    source: extra.source,
    verified: extra.verified,
    note,
    autoRequested,
  };
}

export function computeStatement(
  expenses: Record<string, ExpenseConfig>,
  customs: CustomService[],
  identity: StatementIdentity,
): { lines: ComputedLine[]; totals: StatementTotals } {
  const lines: ComputedLine[] = [];

  PROVIDERS.forEach((provider) => {
    const expense = expenses[provider.id];
    if (!expense?.active) return;
    const plan = getPlan(provider, expense.planId);
    const price = getChannelPrice(provider, expense.planId, expense.channel);
    const actual = actualPaidCents(provider, expense);
    const estimate = estimateFor(provider, plan, expense);
    const users = Math.max(1, Math.round(Number(expense.users) || 1));
    const referenceCents = price?.currency === "EUR" ? priceToMonthly(price) : null;

    lines.push(
      computeLine(provider, plan, expense, {
        id: `${provider.id}-${expense.planId}-${expense.channel}`,
        planLabel: plan?.label ?? expense.planId,
        category: CATEGORY_LABELS[provider.category],
        channel: CHANNEL_LABELS[expense.channel],
        frequency: FREQUENCY_LABELS[expense.frequency],
        source: provider.source,
        verified: provider.verified,
        actualCents: actual,
        estimate,
        referenceCents,
        referenceLabel: referenceLabel(price, users),
        originalCurrency: price?.currency ?? "EUR",
        taxStatus: expense.taxStatus,
        confidence: actual !== null ? "user-confirmed" : price?.confidence ?? "reported",
        note: "",
      }),
    );
  });

  customs.forEach((custom) => {
    if (!custom.name.trim() && !custom.amount) return;
    const amount = toCents(custom.amount);
    const actual = amount;
    const provider: ProviderDefinition = {
      id: `custom-${custom.id}`,
      name: custom.name.trim() || "Service personnalisé",
      product: "Service déclaré",
      brand: custom.name.trim() || "Service personnalisé",
      category: custom.category,
      description: "Service personnalisé déclaré par l'utilisateur.",
      source: "Déclaration de l'utilisateur",
      verified: REFERENCE_DATE,
      defaultPlan: "custom",
      defaultChannel: "other",
      defaultFrequency: custom.frequency,
      channels: ["other"],
      logo: "custom",
      plans: [{ id: "custom", label: "Montant déclaré" }],
    };
    lines.push(
      computeLine(
        provider,
        { id: "custom", label: "Montant déclaré" },
        {
          ...makeExpense(provider),
          active: true,
          channel: "other",
          frequency: custom.frequency,
          professionalPct: custom.professionalPct,
          employerPaid: custom.employerPaid,
          requested: custom.requested,
          actual: custom.amount,
          note: custom.note,
        },
        {
          id: custom.id,
          planLabel: "Montant déclaré",
          category: CATEGORY_LABELS[custom.category],
          channel: "Autre",
          frequency: FREQUENCY_LABELS[custom.frequency],
          source: "Déclaration de l'utilisateur",
          verified: REFERENCE_DATE,
          actualCents: actual,
          estimate: null,
          referenceCents: actual,
          referenceLabel: "Montant déclaré",
          originalCurrency: "EUR",
          taxStatus: "ttc",
          confidence: "user-confirmed",
          note: custom.note,
          isCustom: true,
        },
      ),
    );
  });

  const totals = lines.reduce<StatementTotals>(
    (acc, line) => {
      acc.monthlyCents += line.monthlyCents;
      acc.oneTimeCents += line.oneTimeCents;
      acc.actualMonthlyCents += line.actualMonthlyCents ?? 0;
      acc.estimatedMonthlyCents += line.estimatedMonthlyCents ?? 0;
      acc.actualOneTimeCents += line.actualOneTimeCents ?? 0;
      acc.estimatedOneTimeCents += line.estimatedOneTimeCents ?? 0;
      acc.professionalCents += line.professionalCents;
      acc.oneTimeProfessionalCents += line.oneTimeProfessionalCents;
      acc.personalCents += line.personalCents;
      acc.employerCents += line.employerCents;
      acc.requestedCents += line.requestedCents;
      if (line.frequency === FREQUENCY_LABELS.variable) acc.variableCents += line.monthlyCents;
      else if (line.frequency !== FREQUENCY_LABELS["one-time"]) acc.recurringCents += line.monthlyCents;
      if (line.basis === "estimated") acc.estimatedCount += 1;
      if (line.basis === "missing") acc.missingCount += 1;
      acc.count += 1;
      return acc;
    },
    {
      monthlyCents: 0,
      annualCents: 0,
      oneTimeCents: 0,
      actualMonthlyCents: 0,
      estimatedMonthlyCents: 0,
      actualOneTimeCents: 0,
      estimatedOneTimeCents: 0,
      recurringCents: 0,
      variableCents: 0,
      professionalCents: 0,
      oneTimeProfessionalCents: 0,
      personalCents: 0,
      employerCents: 0,
      requestedCents: 0,
      remainingPersonalCents: 0,
      count: 0,
      estimatedCount: 0,
      missingCount: 0,
    },
  );

  totals.annualCents = totals.monthlyCents * 12;
  totals.remainingPersonalCents = Math.max(0, totals.personalCents - totals.employerCents);
  totals.requestedCents = Math.min(totals.requestedCents, Math.max(0, totals.professionalCents - totals.employerCents));

  return { lines, totals };
}

export function makeSnapshot(
  expenses: Record<string, ExpenseConfig>,
  customs: CustomService[],
  identity: StatementIdentity,
): StatementSnapshot {
  const { lines, totals } = computeStatement(expenses, customs, identity);
  return {
    id: `statement-${Date.now()}`,
    createdAt: new Date().toISOString(),
    identity,
    lines,
    totals,
    referenceDate: REFERENCE_DATE,
    market: MARKET,
  };
}

export { REFERENCE_DATE };

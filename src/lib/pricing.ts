export type Category = "ai-assistant" | "api" | "cloud" | "digital-infrastructure";
export type BillingChannel = "web" | "ios" | "android" | "other";
export type Frequency = "monthly" | "annual" | "variable" | "one-time";
export type Confidence = "official" | "reported" | "estimated" | "user-confirmed";
export type Currency = "EUR" | "USD";
export type LogoKey = "openai" | "anthropic" | "google" | "apple" | "openrouter" | "huggingface" | "cloud" | "custom";

export const MARKET = "France";
export const REFERENCE_DATE = "2026-12-02";
export const STATEMENT_CURRENCY: Currency = "EUR";

export const CATEGORY_LABELS: Record<Category, string> = {
  "ai-assistant": "Assistant IA",
  api: "API",
  cloud: "Cloud",
  "digital-infrastructure": "Infrastructure numérique",
};

export const CHANNEL_LABELS: Record<BillingChannel, string> = {
  web: "Web",
  ios: "iOS",
  android: "Android",
  other: "Autre",
};

export const FREQUENCY_LABELS: Record<Frequency, string> = {
  monthly: "Mensuel",
  annual: "Annuel",
  variable: "Variable",
  "one-time": "Ponctuel",
};

export const CONFIDENCE_LABELS: Record<Confidence, string> = {
  official: "Officiel",
  reported: "Rapporté",
  estimated: "Estimation",
  "user-confirmed": "Confirmé",
};

export interface ChannelPrice {
  amount: number;
  period: "monthly" | "annual";
  currency: Currency;
  confidence: Confidence;
  note?: string;
}

export interface PlanDefinition {
  id: string;
  label: string;
  prices?: Partial<Record<BillingChannel, ChannelPrice>>;
  channels?: BillingChannel[];
  free?: boolean;
  requiresActual?: boolean;
  note?: string;
  badge?: string;
}

export interface FeeTier {
  id: string;
  label: string;
  rate: number;
}

export interface ProviderDefinition {
  id: string;
  name: string;
  product: string;
  brand: string;
  category: Category;
  description: string;
  source: string;
  verified: string;
  defaultPlan: string;
  defaultChannel: BillingChannel;
  defaultFrequency: Frequency;
  channels: BillingChannel[];
  plans: PlanDefinition[];
  logo: LogoKey;
  notice?: string;
  badge?: string;
  feeTiers?: FeeTier[];
  supportsExchange?: boolean;
}

const eur = (amount: number, period: "monthly" | "annual" = "monthly", confidence: Confidence = "official", note?: string): ChannelPrice => ({
  amount,
  period,
  currency: "EUR",
  confidence,
  note,
});

const usd = (amount: number, period: "monthly" | "annual" = "monthly", confidence: Confidence = "official", note?: string): ChannelPrice => ({
  amount,
  period,
  currency: "USD",
  confidence,
  note,
});

export const PROVIDERS: ProviderDefinition[] = [
  {
    id: "openai",
    name: "OpenAI",
    product: "ChatGPT",
    brand: "OpenAI / ChatGPT",
    category: "ai-assistant",
    description: "Assistant conversationnel, recherche et création.",
    source: "https://apps.apple.com/fr/app/chatgpt/id6448311069",
    verified: REFERENCE_DATE,
    defaultPlan: "plus",
    defaultChannel: "web",
    defaultFrequency: "monthly",
    channels: ["web", "ios"],
    logo: "openai",
    notice:
      "Tarifs web : valeurs de référence secondaires, à confirmer avec votre facture. Tarifs iOS : App Store France, officiels.",
    plans: [
      { id: "free", label: "Free", free: true, prices: { web: eur(0, "monthly", "reported"), ios: eur(0) } },
      { id: "go", label: "Go", prices: { web: eur(8, "monthly", "reported"), ios: eur(7.99) } },
      { id: "plus", label: "Plus", prices: { web: eur(23, "monthly", "reported"), ios: eur(22.99) } },
      { id: "pro-100", label: "Pro 100", prices: { web: eur(103, "monthly", "reported"), ios: eur(102.99) } },
      { id: "pro-200", label: "Pro 200", prices: { web: eur(229, "monthly", "reported"), ios: eur(229) } },
      { id: "pro-500", label: "Pro 500", prices: { web: eur(510, "monthly", "reported"), ios: eur(509.99) } },
    ],
  },
  {
    id: "anthropic",
    name: "Anthropic",
    product: "Claude",
    brand: "Anthropic / Claude",
    category: "ai-assistant",
    description: "Raisonnement, analyse de documents et rédaction.",
    source: "https://apps.apple.com/fr/app/claude-by-anthropic/id6473753684",
    verified: REFERENCE_DATE,
    defaultPlan: "pro",
    defaultChannel: "web",
    defaultFrequency: "monthly",
    channels: ["web", "ios"],
    logo: "anthropic",
    notice:
      "Tarifs web estimés à partir des prix HT européens et de la TVA française, à confirmer. Tarifs iOS officiels App Store. Pour une facture annuelle web, saisissez le montant réellement facturé.",
    plans: [
      { id: "free", label: "Free", free: true, prices: { web: eur(0, "monthly", "estimated"), ios: eur(0) } },
      { id: "pro", label: "Pro", prices: { web: eur(21.6, "monthly", "estimated"), ios: eur(22) } },
      { id: "max-5x", label: "Max 5×", prices: { web: eur(108, "monthly", "estimated"), ios: eur(149.99) } },
      { id: "max-20x", label: "Ultra / Max 20×", prices: { web: eur(216, "monthly", "estimated"), ios: eur(299.99) } },
      {
        id: "pro-annual",
        label: "Pro annuel",
        channels: ["ios"],
        note: "Offre iOS annuelle. La facturation annuelle web se saisit avec le montant réel.",
        prices: { ios: eur(249.99, "annual") },
      },
      {
        id: "web-annual",
        label: "Facture annuelle web",
        channels: ["web"],
        requiresActual: true,
        note: "Saisissez le montant TTC réel de votre facture annuelle Claude.",
      },
    ],
  },
  {
    id: "google-one",
    name: "Google One",
    product: "Google One / Gemini",
    brand: "Google One",
    category: "digital-infrastructure",
    description: "Stockage, Gemini et services Google regroupés.",
    source: "https://gemini.google/fr/subscriptions/",
    verified: REFERENCE_DATE,
    defaultPlan: "ai-pro",
    defaultChannel: "web",
    defaultFrequency: "monthly",
    channels: ["web"],
    logo: "google",
    badge: "Stockage + IA",
    notice:
      "Les formules de stockage seul s'ajoutent via un service personnalisé, avec le montant réel de votre facture.",
    plans: [
      { id: "free", label: "Free", free: true, prices: { web: eur(0) } },
      { id: "ai-plus", label: "AI Plus", prices: { web: eur(4.99) } },
      { id: "ai-pro", label: "AI Pro", prices: { web: eur(21.99) } },
      { id: "ai-ultra-5x", label: "AI Ultra 5×", prices: { web: eur(99.99) } },
      { id: "ai-ultra-20x", label: "AI Ultra 20×", prices: { web: eur(219.99) } },
      {
        id: "storage",
        label: "Stockage seul",
        requiresActual: true,
        note: "Montant libre : indiquez le prix réel de votre formule de stockage.",
      },
    ],
  },
  {
    id: "apple-one",
    name: "Apple One",
    product: "Apple One",
    brand: "Apple One",
    category: "digital-infrastructure",
    description: "Forfait groupé : iCloud+, TV+, Music, Arcade et Fitness+.",
    source: "https://www.apple.com/fr/apple-one/",
    verified: REFERENCE_DATE,
    defaultPlan: "individual",
    defaultChannel: "web",
    defaultFrequency: "monthly",
    channels: ["web"],
    logo: "apple",
    badge: "Infrastructure numérique",
    notice:
      "Forfait groupé, classé en infrastructure numérique et non en abonnement IA dédié. Ne pas ajouter séparément les services inclus.",
    plans: [
      { id: "none", label: "Aucun", free: true, prices: { web: eur(0) } },
      { id: "individual", label: "Individual", prices: { web: eur(19.95) } },
      { id: "family", label: "Family", prices: { web: eur(25.95) } },
      { id: "premium", label: "Premium", prices: { web: eur(34.95) } },
    ],
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    product: "Passerelle multi-modèles",
    brand: "OpenRouter",
    category: "api",
    description: "Accès API à de nombreux modèles, à l'usage.",
    source: "https://openrouter.ai/pricing",
    verified: REFERENCE_DATE,
    defaultPlan: "prepaid",
    defaultChannel: "web",
    defaultFrequency: "one-time",
    channels: ["web"],
    logo: "openrouter",
    feeTiers: [
      { id: "standard", label: "Standard · 5,5 %", rate: 5.5 },
      { id: "business", label: "Business · 8 %", rate: 8 },
    ],
    notice:
      "Les frais d'achat de crédits s'appliquent une seule fois au montant de l'achat. Si vous saisissez le montant réellement payé, aucun frais n'est ajouté. Ne comptez pas les crédits puis leur consommation.",
    plans: [
      { id: "free", label: "Free", free: true },
      { id: "payg", label: "Pay as you go", requiresActual: true, note: "Facturation à l'usage : indiquez votre consommation réelle." },
      { id: "prepaid", label: "Crédits prépayés", note: "Achat de crédits avec frais unique." },
      { id: "custom", label: "Montant personnalisé", requiresActual: true },
    ],
  },
  {
    id: "huggingface",
    name: "Hugging Face",
    product: "PRO / Inference / Spaces",
    brand: "Hugging Face",
    category: "api",
    description: "Modèles ouverts, inference et GPU à la demande.",
    source: "https://huggingface.co/pricing",
    verified: REFERENCE_DATE,
    defaultPlan: "pro",
    defaultChannel: "web",
    defaultFrequency: "monthly",
    channels: ["web"],
    logo: "huggingface",
    supportsExchange: true,
    notice:
      "Références en USD. Aucune conversion EUR n'est appliquée automatiquement : renseignez le montant réellement payé en EUR, ou un taux de change avec sa date.",
    plans: [
      { id: "free", label: "Free", free: true },
      { id: "pro", label: "PRO", prices: { web: usd(9) }, note: "9 $ / mois par utilisateur." },
      { id: "team", label: "Team", prices: { web: usd(20) }, note: "20 $ / utilisateur / mois." },
      { id: "inference", label: "Inference usage", requiresActual: true, note: "Facture réelle à l'usage." },
      { id: "spaces", label: "Spaces GPU", requiresActual: true, note: "Facture réelle GPU à l'usage." },
      { id: "custom", label: "Montant personnalisé", requiresActual: true },
    ],
  },
  {
    id: "google-cloud",
    name: "Google Cloud",
    product: "AI Studio / Gemini API",
    brand: "Google Cloud / AI Studio",
    category: "cloud",
    description: "API Gemini, Firebase et infrastructure cloud.",
    source: "https://cloud.google.com/generative-ai-studio/pricing",
    verified: REFERENCE_DATE,
    defaultPlan: "gemini-api",
    defaultChannel: "web",
    defaultFrequency: "variable",
    channels: ["web"],
    logo: "cloud",
    notice:
      "Utilisez le montant TTC réel de votre facture, ou votre dépense mensuelle moyenne si elle est variable.",
    plans: [
      { id: "free", label: "Free tier", free: true },
      { id: "gemini-api", label: "Gemini API", requiresActual: true, note: "Montant réel ou moyenne mensuelle." },
      { id: "google-cloud", label: "Google Cloud", requiresActual: true, note: "Facture réelle ou moyenne mensuelle." },
      { id: "firebase", label: "Firebase", requiresActual: true, note: "Facture réelle ou moyenne mensuelle." },
      { id: "other", label: "Autre usage", requiresActual: true, note: "Montant réel ou moyenne mensuelle." },
    ],
  },
];

export function getProvider(id: string): ProviderDefinition | undefined {
  return PROVIDERS.find((provider) => provider.id === id);
}

export function getPlan(provider: ProviderDefinition, planId: string): PlanDefinition | undefined {
  return provider.plans.find((plan) => plan.id === planId);
}

export function getChannelPrice(provider: ProviderDefinition, planId: string, channel: BillingChannel): ChannelPrice | null {
  const plan = getPlan(provider, planId);
  if (!plan?.prices) return null;
  return plan.prices[channel] ?? plan.prices.web ?? null;
}

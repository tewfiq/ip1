import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import "./statement-machine.css";
import {
  BillingChannel,
  CATEGORY_LABELS,
  CHANNEL_LABELS,
  Category,
  Confidence,
  FREQUENCY_LABELS,
  Frequency,
  LogoKey,
  PROVIDERS,
  REFERENCE_DATE,
  getChannelPrice,
  getPlan,
  type PlanDefinition,
  type ProviderDefinition,
} from "@/lib/pricing";
import {
  CustomService,
  ExpenseConfig,
  StatementSnapshot,
  TaxStatus,
  computeStatement,
  defaultPeriod,
  formatCurrency,
  formatDateFR,
  formatEUR,
  formatPeriod,
  initialCustomService,
  initialExpenses,
  makeExpense,
  makeSnapshot,
  toCents,
} from "@/lib/statement";
import { buildEmployerEmail, downloadStatementPdf } from "@/lib/statement-pdf";

type MachineStatus = "ready" | "calculating" | "printing" | "done" | "error";

const STATUS_LABELS: Record<MachineStatus, string> = {
  ready: "PRÊT",
  calculating: "CALCUL EN COURS",
  printing: "IMPRESSION",
  done: "DOCUMENT DISPONIBLE",
  error: "SÉLECTION REQUISE",
};

const CHANNEL_ORDER: BillingChannel[] = ["web", "ios", "android", "other"];
const FREQUENCY_ORDER: Frequency[] = ["monthly", "annual", "variable", "one-time"];
const CUSTOM_CATEGORIES: Category[] = ["ai-assistant", "api", "cloud", "digital-infrastructure"];
const SHORT_CATEGORY: Record<Category, string> = {
  "ai-assistant": "Assistant IA",
  api: "API",
  cloud: "Cloud",
  "digital-infrastructure": "Infra",
};

function ProviderLogo({ logo }: { logo: LogoKey }) {
  if (logo === "google") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3Z" />
        <path fill="#34A853" d="M12 22c2.7 0 5-.9 6.6-2.5l-3.2-2.5c-.9.6-2 .9-3.4.9a6 6 0 0 1-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22Z" />
        <path fill="#FBBC05" d="M6.4 13.8a6 6 0 0 1 0-3.8V7.4H3.1a10 10 0 0 0 0 9.1l3.3-2.7Z" />
        <path fill="#EA4335" d="M12 6.1c1.5 0 2.8.5 3.9 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4l3.3 2.6A6 6 0 0 1 12 6.1Z" />
      </svg>
    );
  }
  if (logo === "apple") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="currentColor">
        <path d="M16.7 12.6c0-2.1 1.7-3.1 1.8-3.2-1-1.4-2.5-1.6-3-1.6-1.3-.1-2.5.8-3.1.8-.6 0-1.6-.8-2.7-.8-1.4 0-2.6.8-3.3 2-1.4 2.5-.4 6.1 1 8.1.7 1 1.5 2.1 2.6 2 1-.1 1.4-.7 2.6-.7 1.2 0 1.5.7 2.6.7 1.1 0 1.8-1 2.5-2 .8-1.2 1.1-2.3 1.1-2.4-.1 0-2.2-.8-2.2-3.1Z" />
        <path d="M14.7 6.3c.5-.7.9-1.6.8-2.5-.8 0-1.8.5-2.4 1.2-.5.6-.9 1.5-.8 2.4.9.1 1.8-.4 2.4-1.1Z" />
      </svg>
    );
  }
  if (logo === "anthropic") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
        <path d="M5.2 19 10.6 5M13.4 5 18.8 19M7.6 13.3h8.8" />
      </svg>
    );
  }
  if (logo === "openrouter") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 8.5h4.2l4 3.5H21M3 15.5h4.2l4-3.5H21" />
        <path d="m18 5.8 3 2.7-3 2.7M18 12.8l3 2.7-3 2.7" />
      </svg>
    );
  }
  if (logo === "huggingface") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="7.4" />
        <circle cx="9.4" cy="10.4" r=".9" fill="currentColor" stroke="none" />
        <circle cx="14.6" cy="10.4" r=".9" fill="currentColor" stroke="none" />
        <path d="M8.7 14.1c.9 1.2 2 1.8 3.3 1.8s2.4-.6 3.3-1.8" />
        <path d="M4.8 11.3c-1.2.2-1.9 1-1.9 2 0 1 .8 1.7 1.9 1.7M19.2 11.3c1.2.2 1.9 1 1.9 2 0 1-.8 1.7-1.9 1.7" />
      </svg>
    );
  }
  if (logo === "cloud") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M7.4 18.4h9.5a3.9 3.9 0 0 0 .5-7.8A5.5 5.5 0 0 0 6.9 9.3a4.6 4.6 0 0 0 .5 9.1Z" />
        <path d="M9.3 14.8h5.4" />
      </svg>
    );
  }
  if (logo === "custom") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
        <path d="M12 5v14M5 12h14" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
      <path d="M12 3 20 7.5v9L12 21 4 16.5v-9L12 3Z" />
      <path d="M12 3v6M20 7.5l-5.2 3M20 16.5l-5.2-3M12 21v-6M4 16.5l5.2-3M4 7.5l5.2 3" />
    </svg>
  );
}

function Field({
  label,
  hint,
  className = "",
  children,
}: {
  label: string;
  hint?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={`machine-field ${className}`.trim()}>
      <span className="machine-field-label">{label}</span>
      {children}
      {hint ? <span className="machine-field-hint">{hint}</span> : null}
    </label>
  );
}

function priceText(provider: ProviderDefinition, plan: PlanDefinition, channel: BillingChannel): string {
  const price = getChannelPrice(provider, plan.id, channel);
  if (price) {
    return `${formatCurrency(Math.round(price.amount * 100), price.currency)}${price.period === "annual" ? " / an" : " / mois"}`;
  }
  if (plan.free) return "0,00 €";
  return plan.requiresActual ? "montant réel" : "—";
}

function confidenceFor(provider: ProviderDefinition, plan: PlanDefinition | undefined, channel: BillingChannel, actual: boolean): Confidence {
  if (actual) return "user-confirmed";
  return getChannelPrice(provider, plan?.id ?? "", channel)?.confidence ?? (plan?.requiresActual ? "estimated" : "reported");
}

function actualLabel(frequency: Frequency, provider: ProviderDefinition): string {
  if (provider.supportsExchange) return "Montant réel payé en EUR TTC";
  if (frequency === "annual") return "Montant réel payé pour l'année (EUR TTC)";
  if (frequency === "variable") return "Dépense mensuelle moyenne (EUR TTC)";
  if (frequency === "one-time") return "Montant réel payé (EUR TTC)";
  return "Montant réel payé ce mois (EUR TTC)";
}

function formatPlaceholder(value: number): string {
  return value.toFixed(2).replace(".", ",");
}

function ProviderEditor({
  provider,
  config,
  onChange,
  onRemove,
  onClose,
}: {
  provider: ProviderDefinition;
  config: ExpenseConfig;
  onChange: (patch: Partial<ExpenseConfig>) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const plan = getPlan(provider, config.planId);
  const price = getChannelPrice(provider, config.planId, config.channel);
  const confidence = confidenceFor(provider, plan, config.channel, Boolean(config.actual || config.actualEur));
  const availablePlans = provider.plans.filter((item) => !item.channels || item.channels.includes(config.channel));
  const showUSD = Boolean(provider.supportsExchange);
  const isPrepaid = provider.id === "openrouter" && config.planId === "prepaid";
  const professionalValue = Math.min(100, Math.max(0, Number(config.professionalPct) || 0));
  const rateValue = Number(String(config.exchangeRate).replace(",", "."));
  const conversionIncomplete = showUSD && Boolean(config.actual) && !config.actualEur && !(rateValue > 0);
  const hasActual = Boolean(config.actual || config.actualEur);
  const showActualRequired = (Boolean(plan?.requiresActual) || (!price && !plan?.free)) && !hasActual;

  const choosePlan = (nextPlan: PlanDefinition) => {
    const nextChannel = nextPlan.channels && !nextPlan.channels.includes(config.channel) ? nextPlan.channels[0] : config.channel;
    const nextPrice = getChannelPrice(provider, nextPlan.id, nextChannel);
    const nextFrequency: Frequency = nextPlan.id === "prepaid"
      ? "one-time"
      : nextPlan.id === "payg"
        ? "variable"
        : nextPlan.id.includes("annual") || nextPrice?.period === "annual"
          ? "annual"
          : provider.defaultFrequency;
    onChange({ planId: nextPlan.id, channel: nextChannel, frequency: nextFrequency });
  };

  const chooseChannel = (channel: BillingChannel) => {
    const currentPlan = getPlan(provider, config.planId);
    const allowed = currentPlan && (!currentPlan.channels || currentPlan.channels.includes(channel));
    const nextPlan = allowed ? config.planId : provider.defaultPlan;
    const nextPrice = getChannelPrice(provider, nextPlan, channel);
    const nextFrequency = nextPlan === "payg" ? "variable" : nextPrice?.period === "annual" || nextPlan.includes("annual") ? "annual" : provider.defaultFrequency;
    onChange({ channel, planId: nextPlan, frequency: nextFrequency });
  };

  const placeholder = price && price.currency === "EUR" ? formatPlaceholder(price.amount) : "";

  return (
    <div className="provider-panel" id={`panel-${provider.id}`}>
      <div className="panel-head">
        <div>
          <span className="panel-kicker">{provider.brand}</span>
          <span className="panel-status">
            <i /> Enregistré au registre
          </span>
        </div>
        <div className="panel-actions">
          <button type="button" className="panel-close" onClick={onClose}>
            Fermer
          </button>
          <button type="button" className="panel-remove" onClick={onRemove}>
            Retirer
          </button>
        </div>
      </div>

      <fieldset className="offer-fieldset">
        <legend>Choisir une offre</legend>
        <div className="offer-grid">
          {availablePlans.map((item) => (
            <label className="offer-option" key={item.id}>
              <input
                className="offer-radio"
                type="radio"
                name={`plan-${provider.id}`}
                checked={item.id === config.planId}
                onChange={() => choosePlan(item)}
              />
              <span className="offer-body">
                <span className="offer-label">{item.label}</span>
                <span className="offer-price">{priceText(provider, item, config.channel)}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {plan?.note ? <p className="offer-help">{plan.note}</p> : null}
      {showActualRequired ? <p className="panel-alert">Montant réel requis : cette offre n'a pas de prix de référence fiable.</p> : null}
      {conversionIncomplete ? <p className="panel-alert">Indiquez un taux USD → EUR pour finaliser la conversion.</p> : null}

      {provider.channels.length > 1 ? (
        <fieldset className="choice-field channel-field">
          <legend>Canal de facturation</legend>
          <div className="segmented">
            {provider.channels.map((channel) => (
              <label className="segment" key={channel}>
                <input
                  className="segment-radio"
                  type="radio"
                  name={`channel-${provider.id}`}
                  checked={config.channel === channel}
                  onChange={() => chooseChannel(channel)}
                />
                <span>{CHANNEL_LABELS[channel]}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}

      <div className="machine-fields is-primary">
        <Field
          label={showUSD ? "Montant réel payé en EUR TTC" : actualLabel(config.frequency, provider)}
          hint={showUSD ? "Prioritaire sur la conversion USD." : isPrepaid ? "Frais inclus si rempli." : "Vide = prix de référence."}
          className="is-wide"
        >
          <input
            inputMode="decimal"
            value={showUSD ? config.actualEur : config.actual}
            onChange={(event) => onChange(showUSD ? { actualEur: event.target.value } : { actual: event.target.value })}
            placeholder={showUSD ? "ex. 8,28" : placeholder || "montant réel"}
          />
        </Field>

        <Field label="Part professionnelle" className="is-wide">
          <div className="slider-row" style={{ "--fill": `${professionalValue}%` } as CSSProperties}>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={professionalValue}
              onChange={(event) => onChange({ professionalPct: event.target.value })}
              aria-label="Part professionnelle"
            />
            <output className="slider-value">{professionalValue} %</output>
          </div>
          <div className="slider-scale" aria-hidden>
            <span>0 %</span>
            <span>50 %</span>
            <span>100 %</span>
          </div>
        </Field>
      </div>

      {isPrepaid ? (
        <div className="machine-fields is-inline">
          <Field label="Crédits achetés (EUR TTC)" hint="Achat seul, hors consommation.">
            <input
              inputMode="decimal"
              value={config.credits}
              onChange={(event) => onChange({ credits: event.target.value })}
              placeholder="ex. 50,00"
            />
          </Field>
          <fieldset className="choice-field">
            <legend>Frais d'achat</legend>
            <div className="segmented">
              {provider.feeTiers?.map((tier) => (
                <label className="segment" key={tier.id}>
                  <input
                    className="segment-radio"
                    type="radio"
                    name={`fee-${provider.id}`}
                    checked={config.feeTier === tier.id}
                    onChange={() => onChange({ feeTier: tier.id })}
                  />
                  <span>{tier.label}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      ) : null}

      {provider.id === "huggingface" && config.planId === "team" ? (
        <div className="machine-fields is-inline">
          <Field label="Nombre d'utilisateurs" hint="Référence indiquée par utilisateur.">
            <input
              inputMode="numeric"
              value={config.users}
              onChange={(event) => onChange({ users: event.target.value })}
              placeholder="1"
            />
          </Field>
        </div>
      ) : null}

      <details className="machine-advanced">
        <summary>
          <span>Options avancées</span>
          <small>Canal · fréquence · TVA · remboursement</small>
        </summary>
        <div className="machine-fields is-inline">
          <Field label="Fréquence">
            <select value={config.frequency} onChange={(event) => onChange({ frequency: event.target.value as Frequency })}>
              {FREQUENCY_ORDER.map((frequency) => (
                <option key={frequency} value={frequency}>
                  {FREQUENCY_LABELS[frequency]}
                </option>
              ))}
            </select>
          </Field>
          {showUSD ? (
            <>
              <Field label="Montant facturé en USD" hint="Référence USD, jamais convertie seule.">
                <input
                  inputMode="decimal"
                  value={config.actual}
                  onChange={(event) => onChange({ actual: event.target.value })}
                  placeholder={price?.currency === "USD" ? formatPlaceholder(price.amount) : "ex. 9,00"}
                />
              </Field>
              <Field label="Taux USD → EUR">
                <input
                  inputMode="decimal"
                  value={config.exchangeRate}
                  onChange={(event) => onChange({ exchangeRate: event.target.value })}
                  placeholder="ex. 0,92"
                />
              </Field>
              <Field label="Date de conversion">
                <input type="date" value={config.exchangeDate} onChange={(event) => onChange({ exchangeDate: event.target.value })} />
              </Field>
            </>
          ) : null}
          <Field label="Statut fiscal">
            <select value={config.taxStatus} onChange={(event) => onChange({ taxStatus: event.target.value as TaxStatus })}>
              <option value="ttc">TTC</option>
              <option value="ht">HT</option>
              <option value="unknown">À confirmer</option>
            </select>
          </Field>
          <Field label="Déjà remboursé par l'employeur (€/mois)">
            <input
              inputMode="decimal"
              value={config.employerPaid}
              onChange={(event) => onChange({ employerPaid: event.target.value })}
              placeholder="0,00"
            />
          </Field>
          <Field label="Contribution demandée (€/mois)" hint="Vide = part professionnelle disponible.">
            <input
              inputMode="decimal"
              value={config.requested}
              onChange={(event) => onChange({ requested: event.target.value })}
              placeholder="auto"
            />
          </Field>
          <Field label="Note personnelle">
            <input value={config.note} onChange={(event) => onChange({ note: event.target.value })} placeholder="Optionnel" />
          </Field>
        </div>
        {provider.notice ? <p className="panel-note is-quiet">{provider.notice}</p> : null}
        <div className="panel-source">
          <span>
            Source :{" "}
            <a href={provider.source} target="_blank" rel="noreferrer">
              {provider.source.replace(/^https?:\/\//, "")}
            </a>
          </span>
          <span>
            Vérifié le {formatDateFR(provider.verified)} · Confiance : {confidence === "user-confirmed" ? "confirmée" : confidence}
          </span>
        </div>
      </details>
    </div>
  );
}

function CustomCard({
  service,
  onChange,
  onRemove,
}: {
  service: CustomService;
  onChange: (patch: Partial<CustomService>) => void;
  onRemove: () => void;
}) {
  return (
    <div className="custom-card">
      <div className="panel-head">
        <div>
          <span className="panel-kicker">Service personnalisé</span>
          <span className="panel-status">
            <i /> Déclaré par vous
          </span>
        </div>
        <button type="button" className="panel-remove" onClick={onRemove}>
          Retirer
        </button>
      </div>
      <div className="machine-fields">
        <Field label="Nom du service">
          <input value={service.name} onChange={(event) => onChange({ name: event.target.value })} placeholder="ex. Mistral Le Chat" />
        </Field>
        <Field label="Montant (EUR TTC)">
          <input inputMode="decimal" value={service.amount} onChange={(event) => onChange({ amount: event.target.value })} placeholder="ex. 18,00" />
        </Field>
        <Field label="Catégorie">
          <select value={service.category} onChange={(event) => onChange({ category: event.target.value as Category })}>
            {CUSTOM_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {CATEGORY_LABELS[category]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Fréquence">
          <select value={service.frequency} onChange={(event) => onChange({ frequency: event.target.value as Frequency })}>
            {FREQUENCY_ORDER.map((frequency) => (
              <option key={frequency} value={frequency}>
                {FREQUENCY_LABELS[frequency]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Part professionnelle">
          <div className="suffix-input">
            <input
              inputMode="numeric"
              value={service.professionalPct}
              onChange={(event) => onChange({ professionalPct: event.target.value })}
            />
            <span>%</span>
          </div>
        </Field>
      </div>
      <details className="machine-advanced">
        <summary>Contribution & note</summary>
        <div className="machine-fields is-inline">
          <Field label="Déjà remboursé par l'employeur (€/mois)">
            <input value={service.employerPaid} onChange={(event) => onChange({ employerPaid: event.target.value })} placeholder="0,00" />
          </Field>
          <Field label="Contribution demandée (€/mois)" hint="Vide = calcul automatique.">
            <input value={service.requested} onChange={(event) => onChange({ requested: event.target.value })} placeholder="auto" />
          </Field>
          <Field label="Note">
            <input value={service.note} onChange={(event) => onChange({ note: event.target.value })} placeholder="Optionnel" />
          </Field>
        </div>
      </details>
    </div>
  );
}

function PaperPreview({
  snapshot,
  status,
  reduceMotion,
}: {
  snapshot: StatementSnapshot;
  status: MachineStatus;
  reduceMotion: boolean;
}) {
  const reveal = (index: number): CSSProperties => ({ "--reveal-delay": `${0.45 + index * 0.11}s` }) as CSSProperties;
  const topLines = snapshot.lines.slice(0, 5);
  const hiddenCount = snapshot.lines.length - topLines.length;
  const stateClass = reduceMotion ? "is-instant" : status === "printing" ? "is-printing" : status === "done" ? "is-done" : "is-printing";

  return (
    <div className={`paper-stage ${stateClass}`}>
      <article className="dot-paper" aria-hidden="true">
        <div className="tractor tractor-left" />
        <div className="dot-content">
          <div className="dot-brand reveal" style={reveal(0)}>
            <strong>iapass.</strong>
            <span>STATEMENT 01</span>
          </div>
          <div className="dot-title reveal" style={reveal(1)}>
            Attestation déclarative de dépenses en intelligence artificielle et services numériques associés.
          </div>
          <div className="dot-meta reveal" style={reveal(2)}>
            Établie le {formatDateFR(snapshot.createdAt.slice(0, 10))} · Période {formatPeriod(snapshot.identity.period)}
          </div>
          <div className="dot-meta reveal" style={reveal(3)}>
            {snapshot.identity.name.trim() || "Bénéficiaire non renseigné"}
            {snapshot.identity.employer.trim() ? ` · ${snapshot.identity.employer.trim()}` : ""}
          </div>
          <div className="dot-rule reveal" style={reveal(4)} />
          <div className="dot-table reveal" style={reveal(5)}>
            {topLines.map((line) => (
              <div className="dot-line" key={line.id}>
                <span className="dot-line-name">{line.providerName}</span>
                <span className="dot-line-plan">{line.planLabel}</span>
                <span className={`dot-line-base is-${line.basis}`}>{line.basis === "actual" ? "réel" : line.basis === "estimated" ? "estimé" : "à conf."}</span>
                <span className="dot-line-amount">{line.oneTimeCents > 0 && line.monthlyCents === 0 ? `${formatEUR(line.oneTimeCents)} ponct.` : formatEUR(line.monthlyCents)}</span>
              </div>
            ))}
            {hiddenCount > 0 ? <div className="dot-line is-more">+ {hiddenCount} autre{hiddenCount > 1 ? "s" : ""} service{hiddenCount > 1 ? "s" : ""}</div> : null}
          </div>
          <div className="dot-total reveal" style={reveal(6)}>
            <span>TOTAL MENSUEL</span>
            <strong>{formatEUR(snapshot.totals.monthlyCents)}</strong>
          </div>
          <div className="dot-sub reveal" style={reveal(7)}>
            Projection annuelle {formatEUR(snapshot.totals.annualCents)} · Part professionnelle {formatEUR(snapshot.totals.professionalCents)} / mois
            {snapshot.totals.oneTimeCents > 0 ? ` · Ponctuel ${formatEUR(snapshot.totals.oneTimeCents)}` : ""}
          </div>
          <div className="dot-foot reveal" style={reveal(8)}>
            Document déclaratif · non contractuel · {formatEUR(snapshot.totals.estimatedMonthlyCents)} estimé
          </div>
        </div>
        <div className="tractor tractor-right" />
      </article>
    </div>
  );
}

export default function StatementMachine() {
  const [expenses, setExpenses] = useState<Record<string, ExpenseConfig>>(initialExpenses);
  const [customs, setCustoms] = useState<CustomService[]>([]);
  const [identity, setIdentity] = useState({ name: "", employer: "", period: defaultPeriod() });
  const [openId, setOpenId] = useState<string | null>(null);
  const [status, setStatus] = useState<MachineStatus>("ready");
  const [snapshot, setSnapshot] = useState<StatementSnapshot | null>(null);
  const [soundOn, setSoundOn] = useState(false);
  const [lcdMode, setLcdMode] = useState<"monthly" | "annual">("monthly");
  const [toast, setToast] = useState("");
  const [reduceMotion, setReduceMotion] = useState(false);
  const timers = useRef<number[]>([]);
  const registryRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<AudioContext | null>(null);

  const statement = useMemo(() => computeStatement(expenses, customs, identity), [expenses, customs, identity]);
  const totals = statement.totals;
  const lineByProvider = useMemo(() => {
    const map = new Map<string, (typeof statement.lines)[number]>();
    statement.lines.forEach((line) => map.set(line.providerId, line));
    return map;
  }, [statement.lines]);

  const clearTimers = () => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduceMotion(media.matches);
    sync();
    media.addEventListener?.("change", sync);
    return () => {
      media.removeEventListener?.("change", sync);
      clearTimers();
    };
  }, []);

  const invalidate = () => {
    clearTimers();
    setSnapshot(null);
    setStatus("ready");
    setToast("");
  };

  const patchExpense = (id: string, patch: Partial<ExpenseConfig>) => {
    setExpenses((current) => ({ ...current, [id]: { ...current[id], ...patch } }));
    invalidate();
  };

  const updateCustom = (id: string, patch: Partial<CustomService>) => {
    setCustoms((current) => current.map((service) => (service.id === id ? { ...service, ...patch } : service)));
    invalidate();
  };

  const removeCustom = (id: string) => {
    setCustoms((current) => current.filter((service) => service.id !== id));
    invalidate();
  };

  const updateIdentity = (patch: Partial<typeof identity>) => {
    setIdentity((current) => ({ ...current, ...patch }));
    invalidate();
  };

  const toggleProvider = (provider: ProviderDefinition) => {
    const config = expenses[provider.id];
    if (!config.active) {
      setExpenses((current) => ({ ...current, [provider.id]: { ...current[provider.id], active: true } }));
      setOpenId(provider.id);
      invalidate();
      setToast("");
      return;
    }
    setOpenId((current) => (current === provider.id ? null : provider.id));
  };

  const removeProvider = (provider: ProviderDefinition) => {
    setExpenses((current) => ({ ...current, [provider.id]: { ...current[provider.id], active: false } }));
    setOpenId(null);
    invalidate();
  };

  const addCustom = () => {
    setCustoms((current) => [...current, initialCustomService()]);
    setToast("");
  };

  const playPrintSound = () => {
    if (!soundOn || typeof window === "undefined") return;
    try {
      const AudioCtor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return;
      const context = audioRef.current ?? new AudioCtor();
      audioRef.current = context;
      const start = context.currentTime;
      const hum = context.createOscillator();
      const humGain = context.createGain();
      hum.type = "sine";
      hum.frequency.setValueAtTime(54, start);
      humGain.gain.setValueAtTime(0.012, start);
      humGain.gain.exponentialRampToValueAtTime(0.0001, start + 2.2);
      hum.connect(humGain).connect(context.destination);
      hum.start(start);
      hum.stop(start + 2.2);
      for (let index = 0; index < 26; index += 1) {
        const tick = context.createOscillator();
        const gain = context.createGain();
        const at = start + 0.15 + index * 0.075;
        tick.type = "square";
        tick.frequency.setValueAtTime(640 + (index % 4) * 90, at);
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(0.014, at + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.028);
        tick.connect(gain).connect(context.destination);
        tick.start(at);
        tick.stop(at + 0.03);
      }
    } catch {
      // Sound is decorative and optional.
    }
  };

  const print = () => {
    if (!totals.count) {
      clearTimers();
      setStatus("error");
      setToast("Ajoutez au moins un service au registre avant impression.");
      timers.current.push(window.setTimeout(() => setStatus("ready"), 2400));
      return;
    }
    const nextSnapshot = makeSnapshot(expenses, customs, identity);
    setSnapshot(nextSnapshot);
    setOpenId(null);
    setToast("");
    playPrintSound();
    clearTimers();
    if (reduceMotion) {
      setStatus("done");
      return;
    }
    setStatus("calculating");
    timers.current.push(window.setTimeout(() => setStatus("printing"), 450));
    timers.current.push(window.setTimeout(() => setStatus("done"), 2650));
  };

  const download = () => {
    if (!snapshot) return;
    downloadStatementPdf(snapshot);
    setToast("PDF généré. Le téléchargement a démarré.");
  };

  const copyEmail = async () => {
    if (!snapshot) return;
    try {
      await navigator.clipboard.writeText(buildEmployerEmail(snapshot));
      setToast("Email employeur copié dans le presse-papiers.");
    } catch {
      setToast("La copie a été bloquée par le navigateur. Vous pouvez réessayer depuis un contexte sécurisé.");
    }
  };

  const editExpenses = () => {
    invalidate();
    setOpenId(null);
    window.setTimeout(() => {
      registryRef.current?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
      registryRef.current?.querySelector<HTMLButtonElement>(".provider-main")?.focus({ preventScroll: true });
    }, 60);
  };

  const activeCustoms = customs.length;
  const lcdStatus = STATUS_LABELS[status];
  const lcdTotal = lcdMode === "monthly" ? totals.monthlyCents : totals.annualCents;

  return (
    <section className="generator statement-section" id="generator" aria-labelledby="statement-title">
      <div className="wrap">
        <div className="section-head center">
          <div className="tiny-label">VOTRE INVESTISSEMENT NUMÉRIQUE</div>
          <h2 id="statement-title">Combien investissez-vous dans l&apos;IA ?</h2>
          <p>Configurez votre écosystème numérique. IAPASS calcule vos dépenses et génère un document à transmettre à votre employeur.</p>
        </div>

        <div className="machine-shell">
          <div className="machine">
            <div className="machine-head">
              <div className="machine-brandline">
                <span className="machine-mark">IAPASS</span>
                <span className="machine-divider">/</span>
                <span>STATEMENT MACHINE 01</span>
              </div>
              <div className="machine-headtools">
                <button
                  type="button"
                  className={`sound-toggle ${soundOn ? "is-on" : ""}`}
                  aria-pressed={soundOn}
                  onClick={() => setSoundOn((current) => !current)}
                >
                  <span className="sound-bars" aria-hidden>
                    <i />
                    <i />
                    <i />
                  </span>
                  Son mécanique
                </button>
                <span className={`machine-led ${status === "printing" ? "is-busy" : ""}`} aria-hidden />
                <span className="machine-ref">RÉF. 2026-12-02</span>
              </div>
            </div>

            <div className="machine-main">
              <div className="machine-registry" ref={registryRef}>
                <div className="registry-head">
                  <div>
                    <span className="registry-kicker">REGISTRE DES SERVICES</span>
                    <strong>07 fournisseurs · France · EUR</strong>
                  </div>
                  <span className="registry-count">{String(totals.count).padStart(2, "0")} ACTIF{totals.count > 1 ? "S" : ""}</span>
                </div>

                <div className="provider-list" role="list">
                  {PROVIDERS.map((provider) => {
                    const config = expenses[provider.id];
                    const line = lineByProvider.get(provider.id);
                    const plan = getPlan(provider, config.planId);
                    const isOpen = openId === provider.id;
                    const statusLabel = line ? (line.frequency === "Ponctuel" ? "PONCTUEL" : line.basis === "actual" ? "RÉEL" : line.basis === "estimated" ? "ESTIMÉ" : "À CONFIRMER") : "INACTIF";
                    const displayAmount = line ? (line.oneTimeCents > 0 && line.monthlyCents === 0 ? formatEUR(line.oneTimeCents) : formatEUR(line.monthlyCents)) : "";
                    return (
                      <div className={`provider-row ${config.active ? "is-active" : ""} ${isOpen ? "is-open" : ""}`} key={provider.id} role="listitem">
                        <button
                          type="button"
                          className="provider-main"
                          onClick={() => toggleProvider(provider)}
                          aria-expanded={isOpen}
                          aria-controls={`panel-${provider.id}`}
                          aria-label={`${provider.name} — ${config.active ? "configurer" : "ajouter au registre"}`}
                        >
                          <span className={`provider-logo is-${provider.logo}`}>
                            <ProviderLogo logo={provider.logo} />
                          </span>
                          <span className="provider-name">
                            <strong>{provider.name}</strong>
                            <small>{provider.product}</small>
                          </span>
                          <span className="provider-category" title={CATEGORY_LABELS[provider.category]}>{SHORT_CATEGORY[provider.category]}</span>
                          <span className="provider-summary">
                            {config.active && plan ? plan.label : "Ajouter"}
                            {config.active && line ? <em>{statusLabel}</em> : null}
                          </span>
                          <span className={`provider-amount ${line?.basis === "estimated" ? "is-estimated" : ""}`}>
                            {config.active && line ? displayAmount : ""}
                          </span>
                          <span className="provider-chevron" aria-hidden>
                            {isOpen ? "−" : "+"}
                          </span>
                        </button>
                        {isOpen ? (
                          <ProviderEditor
                            provider={provider}
                            config={config}
                            onChange={(patch) => patchExpense(provider.id, patch)}
                            onRemove={() => removeProvider(provider)}
                            onClose={() => setOpenId(null)}
                          />
                        ) : null}
                      </div>
                    );
                  })}
                </div>

                <div className="custom-zone">
                  <button type="button" className="add-service" onClick={addCustom}>
                    <span aria-hidden>+</span> Ajouter un service personnalisé
                    {activeCustoms ? <em>{activeCustoms}</em> : null}
                  </button>
                  {customs.map((service) => (
                    <CustomCard
                      key={service.id}
                      service={service}
                      onChange={(patch) => updateCustom(service.id, patch)}
                      onRemove={() => removeCustom(service.id)}
                    />
                  ))}
                </div>
              </div>

              <div className="machine-console">
                <div className={`lcd ${status === "error" ? "is-error" : ""}`} role="status" aria-live="polite">
                  <div className="lcd-top">
                    <span>IAPASS · LCD</span>
                    <span className="lcd-status">
                      <i /> {lcdStatus}
                    </span>
                  </div>
                  <div className="lcd-main">
                    <span>{lcdMode === "monthly" ? "DÉPENSE MENSUELLE" : "PROJECTION ANNUELLE"}</span>
                    <strong>{formatEUR(lcdTotal)}</strong>
                  </div>
                  <div className="lcd-grid">
                    <div>
                      <span>PART PRO / MOIS</span>
                      <b>{formatEUR(totals.professionalCents)}</b>
                    </div>
                    <div>
                      <span>ESTIMÉ</span>
                      <b>{formatEUR(totals.estimatedMonthlyCents)}</b>
                    </div>
                    <div>
                      <span>SERVICES</span>
                      <b>{String(totals.count).padStart(2, "0")}</b>
                    </div>
                  </div>
                  <div className="lcd-bottom">
                    <span>{totals.missingCount ? `${totals.missingCount} MONTANT${totals.missingCount > 1 ? "S" : ""} À CONFIRMER` : "REGISTRE À JOUR"}</span>
                    <div className="lcd-keys" role="group" aria-label="Affichage des totaux">
                      <button type="button" aria-pressed={lcdMode === "monthly"} onClick={() => setLcdMode("monthly")}>
                        MOIS
                      </button>
                      <button type="button" aria-pressed={lcdMode === "annual"} onClick={() => setLcdMode("annual")}>
                        AN
                      </button>
                    </div>
                  </div>
                </div>

                <div className="console-deck">
                  <div className="deck-head">
                    <span>FICHE BÉNÉFICIAIRE</span>
                    <span>FACULTATIF</span>
                  </div>
                  <div className="machine-fields is-console">
                    <Field label="Bénéficiaire">
                      <input
                        value={identity.name}
                        onChange={(event) => updateIdentity({ name: event.target.value })}
                        placeholder="Prénom Nom"
                        autoComplete="name"
                      />
                    </Field>
                    <Field label="Employeur">
                      <input
                        value={identity.employer}
                        onChange={(event) => updateIdentity({ employer: event.target.value })}
                        placeholder="Organisation"
                        autoComplete="organization"
                      />
                    </Field>
                    <Field label="Période déclarée">
                      <input type="month" value={identity.period} onChange={(event) => updateIdentity({ period: event.target.value })} />
                    </Field>
                  </div>
                </div>

                <button
                  type="button"
                  className={`print-button ${status === "printing" ? "is-printing" : ""}`}
                  onClick={print}
                  disabled={status === "calculating" || status === "printing"}
                >
                  <span className="print-key-led" aria-hidden />
                  <span className="print-key-copy">
                    <strong>Imprimer mon attestation</strong>
                    <small>PDF A4 · Sans inscription · Calcul local</small>
                  </span>
                  <span className="print-key-arrow" aria-hidden>
                    →
                  </span>
                </button>
                <p className="console-note">Aucune donnée n&apos;est envoyée à un serveur. Le calcul reste dans votre navigateur.</p>
              </div>
            </div>

            <div className="machine-slot" aria-hidden>
              <span>OUTPUT</span>
              <i />
              <span>A4 · 210 × 297</span>
            </div>

            <div className={`output-tray ${snapshot ? "has-paper" : ""}`}>
              <div className="output-clip">
                {snapshot ? <PaperPreview snapshot={snapshot} status={status} reduceMotion={reduceMotion} /> : null}
              </div>
            </div>

            {snapshot ? (
              <div className="output-actions">
                <div className="output-actions-head">
                  <span>DOCUMENT DISPONIBLE</span>
                  <span>{formatPeriod(snapshot.identity.period)} · {formatEUR(snapshot.totals.monthlyCents)}</span>
                </div>
                <div className="output-buttons">
                  <button type="button" className="action-primary" onClick={download}>
                    Télécharger le PDF
                  </button>
                  <button type="button" onClick={copyEmail}>
                    Copier mon email employeur
                  </button>
                  <button type="button" onClick={editExpenses}>
                    Modifier mes dépenses
                  </button>
                  <button type="button" onClick={print} disabled={status === "calculating" || status === "printing"}>
                    Imprimer à nouveau
                  </button>
                </div>
                <p className="output-toast" aria-live="polite">
                  {toast}
                </p>
              </div>
            ) : null}

            {!snapshot && toast ? (
              <p className="machine-toast" role="status" aria-live="polite">
                {toast}
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}

import { jsPDF } from "jspdf";
import { formatDateFR, formatPeriod, StatementSnapshot } from "./statement";
import { CONFIDENCE_LABELS, MARKET, REFERENCE_DATE } from "./pricing";

const GREEN: [number, number, number] = [46, 125, 91];
const INK: [number, number, number] = [55, 53, 47];
const MUTED: [number, number, number] = [107, 106, 101];
const PALE: [number, number, number] = [236, 245, 238];
const PALE_STRONG: [number, number, number] = [216, 239, 223];
const WHITE: [number, number, number] = [255, 255, 255];
const PALE_LINE: [number, number, number] = [236, 245, 238];
const LINE: [number, number, number] = [220, 231, 220];

const clean = (value: string): string => value.replace(/[\u202f\u00a0\u2007\u2009]/g, " ");
const money = (cents: number): string => {
  const value = (cents / 100).toFixed(2).replace(".", ",");
  const [integer, decimals] = value.split(",");
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return clean(`${grouped},${decimals} €`);
};

const PAGE_W = 210;
const PAGE_H = 297;
const M = 18;
const CONTENT_W = PAGE_W - M * 2;

function prettyDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return formatDateFR(iso);
  return new Intl.DateTimeFormat("fr-FR", { dateStyle: "long" }).format(date);
}

function truncate(doc: jsPDF, text: string, width: number): string {
  const lines = doc.splitTextToSize(text, width) as string[];
  return lines[0] ?? "";
}

export function buildStatementPdf(snapshot: StatementSnapshot): jsPDF {
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
  const { totals, identity, lines } = snapshot;
  let y = 18;
  let page = 1;

  const footer = () => {
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.2);
    doc.line(M, 282, PAGE_W - M, 282);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(...MUTED);
    doc.text("IAPASS · Attestation déclarative · Document non contractuel", M, 287);
    doc.text(`Page ${page}`, PAGE_W - M, 287, { align: "right" });
  };

  const newPage = () => {
    footer();
    doc.addPage();
    page += 1;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(...GREEN);
    doc.text("iapass.", M, 19);
    doc.setFont("courier", "normal");
    doc.setFontSize(6.6);
    doc.setTextColor(...MUTED);
    doc.text("ATTESTATION DÉCLARATIVE · SUITE", PAGE_W - M, 19, { align: "right" });
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.3);
    doc.line(M, 22, PAGE_W - M, 22);
    y = 29;
  };

  const ensure = (height: number) => {
    if (y + height > 277) newPage();
  };

  const sectionTitle = (label: string) => {
    ensure(12);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(...GREEN);
    doc.text(label.toUpperCase(), M, y);
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.3);
    doc.line(M, y + 1.8, PAGE_W - M, y + 1.8);
    y += 7;
  };

  // Letterhead
  doc.setFont("helvetica", "bold");
  doc.setFontSize(23);
  doc.setTextColor(...GREEN);
  doc.text("iapass.", M, y + 2);
  doc.setFont("courier", "normal");
  doc.setFontSize(7.4);
  doc.setTextColor(...MUTED);
  doc.text("IAPASS / STATEMENT MACHINE 01", PAGE_W - M, y - 1, { align: "right" });
  doc.text(`Référence tarifs : ${formatDateFR(REFERENCE_DATE)}`, PAGE_W - M, y + 3.5, { align: "right" });
  doc.text(`${MARKET} · EUR`, PAGE_W - M, y + 8, { align: "right" });
  y += 13;
  doc.setDrawColor(...GREEN);
  doc.setLineWidth(0.7);
  doc.line(M, y, PAGE_W - M, y);
  y += 10;

  // Title
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.setTextColor(...INK);
  const title = doc.splitTextToSize(
    "Attestation déclarative de dépenses en intelligence artificielle et services numériques associés.",
    CONTENT_W,
  ) as string[];
  title.forEach((line) => {
    doc.text(line, M, y);
    y += 6.4;
  });
  y += 1;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.3);
  doc.setTextColor(...MUTED);
  doc.text(`Document établi le ${prettyDate(snapshot.createdAt)}`, M, y);
  y += 4.6;
  doc.text(`Période déclarée : ${formatPeriod(identity.period)}`, M, y);
  y += 8;

  // Beneficiary block
  ensure(25);
  doc.setFillColor(...PALE);
  doc.roundedRect(M, y, CONTENT_W, 19, 2.4, 2.4, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.4);
  doc.setTextColor(...GREEN);
  doc.text("BÉNÉFICIAIRE", M + 5, y + 5.2);
  doc.text("EMPLOYEUR", M + 96, y + 5.2);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(...INK);
  doc.text(identity.name.trim() || "Non renseigné", M + 5, y + 10.8);
  doc.text(identity.employer.trim() || "Non renseigné", M + 96, y + 10.8);
  doc.setFontSize(7.4);
  doc.setTextColor(...MUTED);
  doc.text(`Période : ${formatPeriod(identity.period)}`, M + 5, y + 15.8);
  doc.text(`Devise : EUR · Marché : ${MARKET}`, M + 96, y + 15.8);
  y += 25;

  // Summary boxes
  sectionTitle("Synthèse");
  const boxes = [
    { label: "DÉPENSE MENSUELLE", value: money(totals.monthlyCents), accent: true },
    { label: "PROJECTION ANNUELLE", value: money(totals.annualCents), accent: false },
    { label: "PART PROFESSIONNELLE / MOIS", value: money(totals.professionalCents), accent: false },
    { label: "CONTRIBUTION DEMANDÉE", value: money(totals.requestedCents), accent: false },
  ];
  const boxW = (CONTENT_W - 12) / 4;
  boxes.forEach((box, index) => {
    const bx = M + index * (boxW + 4);
    doc.setFillColor(...(box.accent ? GREEN : PALE));
    doc.roundedRect(bx, y, boxW, 22, 2, 2, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(5.9);
    doc.setTextColor(...(box.accent ? PALE_STRONG : GREEN));
    doc.text(box.label, bx + 3.3, y + 5.8);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(...(box.accent ? WHITE : INK));
    doc.text(box.value, bx + 3.3, y + 15.2);
  });
  y += 29;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.6);
  doc.setTextColor(...MUTED);
  doc.text(
    `Dont réel : ${money(totals.actualMonthlyCents)} · dont estimé : ${money(totals.estimatedMonthlyCents)} · lignes à confirmer : ${totals.missingCount}`,
    M,
    y,
  );
  y += 4.5;
  doc.text(
    `Achats ponctuels non annualisés : ${money(totals.oneTimeCents)} (part pro. ${money(totals.oneTimeProfessionalCents)}) · Part personnelle mensuelle : ${money(totals.personalCents)} · Déjà couvert par l'employeur : ${money(totals.employerCents)}`,
    M,
    y,
  );
  y += 7;

  // Expense table
  sectionTitle("Détail des dépenses");
  const cols = [
    { label: "SERVICE", x: M, w: 44 },
    { label: "OFFRE", x: M + 44, w: 31 },
    { label: "CANAL / FRÉQ.", x: M + 75, w: 24 },
    { label: "BASE", x: M + 99, w: 19 },
    { label: "MENSUEL", x: M + 118, w: 25 },
    { label: "PART PRO", x: M + 143, w: 31 },
  ];

  let tableHeaderPage = 0;
  const tableHead = () => {
    ensure(9);
    doc.setFillColor(...GREEN);
    doc.rect(M, y, CONTENT_W, 7, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.5);
    doc.setTextColor(255, 255, 255);
    cols.forEach((col, index) => {
      const align = index >= 4 ? "right" : "left";
      const tx = align === "right" ? col.x + col.w - 2 : col.x + 2;
      doc.text(col.label, tx, y + 4.6, { align });
    });
    y += 7;
    tableHeaderPage = page;
  };

  tableHead();

  if (!lines.length) {
    ensure(14);
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text("Aucune dépense active dans le registre.", M + 2, y + 5);
    y += 10;
  }

  lines.forEach((line, index) => {
    const baseLabel = line.basis === "actual" ? "Réel" : line.basis === "estimated" ? "Estimé" : "À confirmer";
    const monthlyLabel = line.frequency === "Ponctuel" ? "ponctuel" : money(line.monthlyCents);
    const values = [
      `${line.providerName}${line.product && line.providerId.indexOf("custom") !== 0 ? ` · ${line.product}` : ""}`,
      line.planLabel,
      `${line.channel} / ${line.frequency}`,
      baseLabel,
      monthlyLabel,
      money(line.professionalCents),
    ];
    const splits = values.map((value, colIndex) => doc.splitTextToSize(value, cols[colIndex].w - 4) as string[]);
    const rowLines = Math.max(...splits.map((split) => split.length));
    const rowH = Math.max(7, rowLines * 3.3 + 3);
    ensure(rowH + 2);
    if (tableHeaderPage !== page) tableHead();
    if (index % 2 === 1) {
      doc.setFillColor(247, 250, 246);
      doc.rect(M, y, CONTENT_W, rowH, "F");
    }
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.15);
    doc.line(M, y + rowH, PAGE_W - M, y + rowH);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(...INK);
    splits.forEach((split, colIndex) => {
      const col = cols[colIndex];
      const align = colIndex >= 4 ? "right" : "left";
      const tx = align === "right" ? col.x + col.w - 2 : col.x + 2;
      split.forEach((text, lineIndex) => {
        doc.text(text, tx, y + 4.4 + lineIndex * 3.3, { align });
      });
    });
    y += rowH;
  });

  y += 7;

  // Totals detail
  ensure(55);
  sectionTitle("Totaux");
  const totalRows: Array<[string, string]> = [
    ["Dépense mensuelle (réel + estimé)", money(totals.monthlyCents)],
    ["dont dépenses réelles confirmées", money(totals.actualMonthlyCents)],
    ["dont dépenses estimées à confirmer", money(totals.estimatedMonthlyCents)],
    ["Projection annuelle (hors achats ponctuels)", money(totals.annualCents)],
    ["Achats ponctuels (non annualisés)", money(totals.oneTimeCents)],
    ["dont part professionnelle ponctuelle", money(totals.oneTimeProfessionalCents)],
    ["Part professionnelle mensuelle", money(totals.professionalCents)],
    ["Déjà pris en charge par l'employeur", money(totals.employerCents)],
    ["Reste à charge personnel estimé", money(totals.remainingPersonalCents)],
    ["Contribution demandée à l'employeur", money(totals.requestedCents)],
  ];
  totalRows.forEach(([label, value], index) => {
    ensure(7);
    const strong = index === 0 || index === totalRows.length - 1;
    if (strong) {
      doc.setFillColor(...(index === 0 ? PALE : PALE_LINE));
      doc.rect(M, y - 3.8, CONTENT_W, 7, "F");
    }
    doc.setFont("helvetica", strong ? "bold" : "normal");
    doc.setFontSize(8.3);
    doc.setTextColor(...(strong ? INK : MUTED));
    doc.text(label, M + 2, y);
    doc.setTextColor(...(strong ? GREEN : INK));
    doc.text(value, PAGE_W - M - 2, y, { align: "right" });
    y += strong ? 7.6 : 5.25;
  });
  y += 5;

  // Disclaimer
  ensure(31);
  doc.setFillColor(252, 248, 236);
  doc.setDrawColor(231, 220, 190);
  doc.roundedRect(M, y, CONTENT_W, 24, 2, 2, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.2);
  doc.setTextColor(121, 92, 23);
  doc.text("MENTION DÉCLARATIVE", M + 5, y + 5.2);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.4);
  doc.setTextColor(...INK);
  const disclaimer =
    "Ce document est établi à partir des informations déclarées par son utilisateur. Il ne constitue ni une facture ni une preuve de paiement et ne garantit aucune prise en charge.";
  const disclaimerLines = doc.splitTextToSize(disclaimer, CONTENT_W - 10) as string[];
  disclaimerLines.forEach((line, index) => doc.text(line, M + 5, y + 10.2 + index * 3.4));
  y += 30;

  // Notes and references
  ensure(26);
  sectionTitle("Références et méthode");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.2);
  doc.setTextColor(...MUTED);
  const method =
    "Les montants mensuels additionnent les dépenses réelles confirmées et les références estimées. Les références web OpenAI et Claude sont des valeurs secondaires ou estimées, à confirmer avec vos factures. Les prix iOS proviennent de l'App Store France. Les montants en USD ne sont pas convertis automatiquement : le taux et la date de conversion renseignés sont utilisés lorsqu'ils existent. Les achats ponctuels et les crédits prépayés ne sont pas annualisés ni comptés deux fois.";
  const methodLines = doc.splitTextToSize(method, CONTENT_W) as string[];
  methodLines.forEach((line) => {
    ensure(5);
    doc.text(line, M, y);
    y += 3.8;
  });
  y += 2;

  const references = new Map<string, string>();
  lines.forEach((line) => {
    if (!references.has(line.source)) references.set(line.source, line.providerName);
  });
  references.forEach((providerName, source) => {
    ensure(6);
    const label = source.startsWith("http") ? `${providerName} — ${source}` : `${providerName} — ${source}`;
    const wrapped = doc.splitTextToSize(label, CONTENT_W) as string[];
    wrapped.forEach((part) => {
      ensure(5);
      doc.text(part, M, y);
      y += 3.6;
    });
  });
  ensure(8);
  doc.setFont("courier", "normal");
  doc.setFontSize(6.6);
  doc.text(`Vérification des références : ${formatDateFR(snapshot.referenceDate)}`, M, y);
  if (totals.estimatedCount) {
    y += 4;
    doc.text(`${totals.estimatedCount} ligne(s) estimée(s) · confiance : ${CONFIDENCE_LABELS.estimated.toLowerCase()}`, M, y);
  }
  y += 4;

  footer();
  return doc;
}

export function downloadStatementPdf(snapshot: StatementSnapshot): void {
  const doc = buildStatementPdf(snapshot);
  const period = snapshot.identity.period || new Date().toISOString().slice(0, 7);
  doc.save(`iapass-attestation-${period}.pdf`);
}

export function buildEmployerEmail(snapshot: StatementSnapshot): string {
  const { identity, totals } = snapshot;
  const name = identity.name.trim();
  return [
    "Objet : Demande de prise en charge de mes dépenses IA et numériques",
    "",
    "Bonjour,",
    "",
    `Dans le cadre de mon activité professionnelle, j'utilise des outils d'intelligence artificielle et des services numériques associés. Leur coût représente ${money(totals.monthlyCents)} TTC par mois, soit ${money(totals.annualCents)} sur un an (hors achats ponctuels).`,
    "",
    `La part professionnelle déclarée s'élève à ${money(totals.professionalCents)} par mois. Je sollicite une contribution de ${money(totals.requestedCents)} par mois.`,
    "",
    `Vous trouverez ci-joint mon attestation déclarative IAPASS pour la période ${formatPeriod(identity.period)}. Les montants estimés (${money(totals.estimatedMonthlyCents)}) restent à confirmer avec mes factures.`,
    "",
    "Je reste disponible pour échanger sur ces usages et sur les modalités de prise en charge.",
    "",
    "Bien cordialement,",
    name,
  ].join("\n");
}

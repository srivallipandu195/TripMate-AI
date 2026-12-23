import { jsPDF } from 'jspdf';
import { formatMoney } from './currency.ts';
import type { CurrencyCode, TripPlan } from '../types/travel.ts';

export function downloadTripPdf(
  plan: TripPlan,
  currency: CurrencyCode,
  rates: Record<CurrencyCode, number>,
) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;
  let y = 0;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 54) {
      doc.addPage();
      y = 48;
    }
  };

  // Header Banner
  doc.setFillColor(11, 31, 58);
  doc.rect(0, 0, pageWidth, 108, 'F');
  doc.setTextColor(20, 184, 166);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('TRIPMATE AI  ·  PERSONALIZED ITINERARY', margin, 36);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(22);
  const titleLines = doc.splitTextToSize(plan.title, maxWidth);
  doc.text(titleLines[0] ?? plan.destination, margin, 64);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(226, 232, 240);
  doc.text(
    `${plan.origin} -> ${plan.destination}  |  ${plan.startDate} to ${plan.endDate}  |  ${plan.travellers} Traveller(s)  |  ${plan.travelStyle}`,
    margin,
    88,
  );

  y = 136;

  // Overview
  doc.setTextColor(11, 31, 58);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text('Trip Overview', margin, y);
  y += 18;
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(51, 65, 85);
  const overviewLines = doc.splitTextToSize(plan.overview, maxWidth);
  doc.text(overviewLines, margin, y);
  y += overviewLines.length * 14 + 16;

  // Budget Summary Box
  ensureSpace(120);
  doc.setFillColor(240, 247, 255);
  doc.roundedRect(margin, y, maxWidth, 94, 6, 6, 'F');
  doc.setTextColor(11, 31, 58);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text(`Estimated Budget Summary (${currency})`, margin + 14, y + 24);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(51, 65, 85);
  const col1 = margin + 14;
  const col2 = margin + maxWidth / 2;
  doc.text(`Flights: ${formatMoney(plan.budget.flightsUsd, currency, rates)}`, col1, y + 44);
  doc.text(`Hotels: ${formatMoney(plan.budget.hotelsUsd, currency, rates)}`, col2, y + 44);
  doc.text(`Food: ${formatMoney(plan.budget.foodUsd, currency, rates)}`, col1, y + 60);
  doc.text(`Local Transport: ${formatMoney(plan.budget.localTransportUsd, currency, rates)}`, col2, y + 60);
  doc.text(`Activities: ${formatMoney(plan.budget.activitiesUsd, currency, rates)}`, col1, y + 76);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(13, 148, 136);
  doc.text(
    `Total Est.: ${formatMoney(plan.budget.totalEstimatedUsd, currency, rates)} (${formatMoney(plan.budget.costPerPersonUsd, currency, rates)}/person)`,
    col2,
    y + 76,
  );
  y += 116;

  // Day-wise Itinerary
  doc.setTextColor(11, 31, 58);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('Day-Wise Itinerary', margin, y);
  y += 20;

  for (const day of plan.itinerary) {
    ensureSpace(80);
    doc.setFillColor(13, 148, 136);
    doc.rect(margin, y - 10, 4, 16, 'F');
    doc.setTextColor(11, 31, 58);
    doc.setFontSize(11.5);
    doc.setFont('helvetica', 'bold');
    doc.text(`Day ${day.day} (${day.date}) — ${day.theme}`, margin + 12, y + 2);
    y += 18;

    for (const act of day.activities) {
      ensureSpace(64);
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 42, 77);
      doc.text(
        `${act.period} · ${act.time}  —  ${act.title} (${formatMoney(act.estimatedCostUsd, currency, rates)})`,
        margin + 12,
        y,
      );
      y += 13;
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      doc.setFontSize(9.2);
      const desc = doc.splitTextToSize(
        `${act.description}${act.restaurantSuggestion ? ` Dining: ${act.restaurantSuggestion}.` : ''} Location: ${act.location} (${act.duration}, ${act.transport}).`,
        maxWidth - 12,
      );
      doc.text(desc, margin + 12, y);
      y += desc.length * 12 + 10;
    }
    y += 8;
  }

  // Packing checklist
  if (plan.packingChecklist.length > 0) {
    ensureSpace(80);
    doc.setTextColor(11, 31, 58);
    doc.setFontSize(13);
    doc.setFont('helvetica', 'bold');
    doc.text('Packing Checklist', margin, y);
    y += 18;
    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 65, 85);
    for (const item of plan.packingChecklist.slice(0, 12)) {
      ensureSpace(18);
      doc.text(`[ ] ${item.item} (${item.category}) — ${item.reason}`, margin + 8, y);
      y += 14;
    }
    y += 10;
  }

  // Disclaimer Footer
  ensureSpace(46);
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageWidth - margin, y);
  y += 16;
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  const discLines = doc.splitTextToSize(
    `Disclaimer: ${plan.disclaimer} Visa Guidance: ${plan.visaGuidance.summary} (${plan.visaGuidance.officialUrl})`,
    maxWidth,
  );
  doc.text(discLines, margin, y);

  const safeName = plan.destination.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  doc.save(`tripmate-${safeName}-itinerary.pdf`);
}

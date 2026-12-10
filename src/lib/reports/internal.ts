import PDFDocument from 'pdfkit';
import { gatherApprovedData } from './data';

export async function buildInternalReport(opts: { from: Date; to: Date; clientId?: string; siteId?: string }): Promise<Buffer> {
  const data = await gatherApprovedData(opts);
  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.fontSize(18).text('Internal Inspection Report', { align: 'center' });
    doc.moveDown(0.5);
    doc.fontSize(10).text(`Period: ${opts.from.toLocaleDateString('pt-MZ')} – ${opts.to.toLocaleDateString('pt-MZ')}`, { align: 'center' });
    doc.moveDown(1);

    // Totals per client/site
    const bySite: Record<string, { client: string; site: string; count: number; good: number; bad: number; refill: number; gpsFlag: number }> = {};
    for (const i of data) {
      const key = `${i.visit.site.client.name}||${i.visit.site.name}`;
      bySite[key] ??= { client: i.visit.site.client.name, site: i.visit.site.name, count: 0, good: 0, bad: 0, refill: 0, gpsFlag: 0 };
      bySite[key].count++;
      if (i.gpsFlag) bySite[key].gpsFlag++;
      for (const s of i.areaScores) {
        if (s.score === 'GOOD') bySite[key].good++;
        else if (s.score === 'BAD') bySite[key].bad++;
        else bySite[key].refill++;
      }
    }

    doc.fontSize(12).text('Totals per client / site', { underline: true });
    doc.fontSize(9);
    for (const v of Object.values(bySite)) {
      doc.text(`${v.client} / ${v.site}: ${v.count} inspections · Good ${v.good} · Bad ${v.bad} · Refill ${v.refill} · GPS flags ${v.gpsFlag}`);
    }
    doc.moveDown();

    // Consumption per consumable
    const consumption: Record<string, number> = {};
    for (const i of data) for (const r of i.replacements) {
      const k = r.consumableModel.name;
      consumption[k] = (consumption[k] ?? 0) + r.quantity;
    }
    doc.fontSize(12).text('Consumption by consumable', { underline: true });
    doc.fontSize(9);
    for (const [k, v] of Object.entries(consumption)) doc.text(`${k}: ${v}`);
    doc.moveDown();

    // Inspector list with GPS flags
    doc.fontSize(12).text('Inspections detail', { underline: true });
    doc.fontSize(9);
    for (const i of data) {
      doc.text(`• ${i.visit.site.client.name} / ${i.visit.site.name} — ${i.inspector.name} — ${i.submittedAt?.toLocaleDateString('pt-MZ')} ${i.gpsFlag ? '(GPS flagged)' : ''}`);
      if (i.reviewComment) doc.text(`   Supervisor: ${i.reviewComment}`);
    }

    doc.end();
  });
}

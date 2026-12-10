import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';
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

    doc.fontSize(12).text('Inspection Details & Photos', { underline: true });
    doc.fontSize(9);
    for (const i of data) {
      doc.text(`• ${i.visit.site.client.name} / ${i.visit.site.name} — ${i.inspector.name} — ${i.submittedAt?.toLocaleDateString('pt-MZ')} ${i.gpsFlag ? '(GPS flagged)' : ''}`);
      
      for (const f of i.itemFlags) {
        doc.text(`   Flag: ${f.installation.dispenserModel.name} - ${f.note}`);
        if (f.photoPath) {
          const fullPath = path.join(process.cwd(), 'storage', f.photoPath);
          if (fs.existsSync(fullPath)) {
            try { doc.image(fullPath, { width: 150, margin: 10 }); } catch (e) { doc.text('   [Image could not be loaded]'); }
          }
        }
      }
      doc.moveDown(0.5);
    }

    doc.end();
  });
}

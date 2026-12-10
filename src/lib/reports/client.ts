import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';
import { prisma } from '../db';
import { gatherApprovedData } from './data';

export async function buildClientReport(opts: { clientId: string; from: Date; to: Date }): Promise<Buffer> {
  const client = await prisma.client.findUnique({ where: { id: opts.clientId } });
  const data = await gatherApprovedData(opts);
  
  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.fontSize(18).text('Hygiene Inspection Report', { align: 'center' });
    doc.moveDown(0.5);
    doc.fontSize(12).text(client?.name ?? '', { align: 'center' });
    doc.fontSize(10).text(`Period: ${opts.from.toLocaleDateString('pt-MZ')} – ${opts.to.toLocaleDateString('pt-MZ')}`, { align: 'center' });
    doc.moveDown(1);

    const bySite: Record<string, any> = {};
    for (const i of data) {
      const key = i.visit.site.id;
      bySite[key] ??= { site: i.visit.site.name, dates: [], scores: { good: 0, bad: 0, refill: 0 }, issues: [], replacements: {} };
      bySite[key].dates.push(i.submittedAt?.toLocaleDateString('pt-MZ') ?? '');
      for (const s of i.areaScores) {
        if (s.score === 'GOOD') bySite[key].scores.good++;
        else if (s.score === 'BAD') bySite[key].scores.bad++;
        else bySite[key].scores.refill++;
      }
      for (const f of i.itemFlags) {
        bySite[key].issues.push({ text: `${f.installation.dispenserModel.name}: ${f.note}`, photo: f.photoPath });
      }
      for (const r of i.replacements) {
        const k = r.consumableModel.name;
        bySite[key].replacements[k] = (bySite[key].replacements[k] ?? 0) + r.quantity;
      }
    }

    doc.fontSize(12).text('Sites', { underline: true });
    doc.fontSize(9);
    for (const v of Object.values(bySite)) {
      doc.text(`• ${v.site} — visits: ${v.dates.join(', ')}`);
      doc.text(`  Scores: Good ${v.scores.good} · Bad ${v.scores.bad} · Refill ${v.scores.refill}`);
      if (v.issues.length > 0) {
        doc.text(`  Issues:`);
        for (const x of v.issues) {
          doc.text(`   - ${x.text}`);
          if (x.photo) {
            const fullPath = path.join(process.cwd(), 'storage', x.photo);
            if (fs.existsSync(fullPath)) {
              try { doc.image(fullPath, { width: 120, margin: 10 }); } catch (e) {}
            }
          }
        }
      }
      if (Object.keys(v.replacements).length > 0) {
        doc.text(`  Replacements:`);
        for (const [c, q] of Object.entries(v.replacements)) doc.text(`   - ${c} × ${q}`);
      }
      doc.moveDown(0.5);
    }

    doc.end();
  });
}

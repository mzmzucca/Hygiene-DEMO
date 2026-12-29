import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';
import { gatherApprovedData } from './data';

export async function buildInternalReport(
  opts: {
    from: Date;
    to: Date;
    clientId?: string;
    siteId?: string;
  }
): Promise<Buffer> {
  const data = await gatherApprovedData(opts);

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 40,
    });

    const chunks: Buffer[] = [];

    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.fontSize(18).text(
      'Internal Inspection Report',
      { align: 'center' }
    );

    doc.moveDown(0.5);

    doc.fontSize(10).text(
      `Period: ${opts.from.toLocaleDateString('pt-MZ')} – ${opts.to.toLocaleDateString('pt-MZ')}`,
      { align: 'center' }
    );

    doc.moveDown(1);

    const bySite: Record<
      string,
      {
        client: string;
        site: string;
        count: number;
        good: number;
        bad: number;
        refill: number;
        gpsFlag: number;
      }
    > = {};

    for (const i of data) {
      const key = `${i.visit.site.client.name}||${i.visit.site.name}`;

      bySite[key] ??= {
        client: i.visit.site.client.name,
        site: i.visit.site.name,
        count: 0,
        good: 0,
        bad: 0,
        refill: 0,
        gpsFlag: 0,
      };

      bySite[key].count++;

      if (i.gpsFlag) {
        bySite[key].gpsFlag++;
      }

      for (const score of i.areaScores) {
        if (score.score === 'GOOD') {
          bySite[key].good++;
        } else if (score.score === 'BAD') {
          bySite[key].bad++;
        } else {
          bySite[key].refill++;
        }
      }
    }

    doc.fontSize(12).text(
      'Totals per client / site',
      { underline: true }
    );

    doc.fontSize(9);

    for (const site of Object.values(bySite)) {
      doc.text(
        `${site.client} / ${site.site}: ${site.count} inspections · Good ${site.good} · Bad ${site.bad} · Refill ${site.refill} · GPS flags ${site.gpsFlag}`
      );
    }

    doc.moveDown();

    doc.fontSize(12).text(
      'Inspection Details & Photos',
      { underline: true }
    );

    doc.fontSize(9);

    for (const inspection of data) {
      doc.text(
        `• ${inspection.visit.site.client.name} / ${inspection.visit.site.name} — ${inspection.inspector.name} — ${inspection.submittedAt?.toLocaleDateString('pt-MZ')} ${inspection.gpsFlag ? '(GPS flagged)' : ''}`
      );

      for (const flag of inspection.itemFlags) {
        doc.text(
          `   Flag: ${flag.installation.dispenserModel.name} - ${flag.note}`
        );

        if (flag.photoPath) {
          const fullPath = path.join(
            process.cwd(),
            'storage',
            flag.photoPath
          );

          if (fs.existsSync(fullPath)) {
            try {
              doc.image(fullPath, {
                width: 150,
                height: 180,
                fit: [150, 180],
              });

              doc.moveDown(0.5);
            } catch {
              doc.text('   [Image could not be loaded]');
            }
          }
        }
      }

      doc.moveDown(0.5);
    }

    doc.end();
  });
}

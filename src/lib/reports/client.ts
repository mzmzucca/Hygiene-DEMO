import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';
import { prisma } from '../db';
import { gatherApprovedData } from './data';

export async function buildClientReport(
  opts: {
    clientId: string;
    from: Date;
    to: Date;
  }
): Promise<Buffer> {
  const client = await prisma.client.findUnique({
    where: { id: opts.clientId },
  });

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
      'Hygiene Inspection Report',
      { align: 'center' }
    );

    doc.moveDown(0.5);

    doc.fontSize(12).text(
      client?.name ?? '',
      { align: 'center' }
    );

    doc.fontSize(10).text(
      `Period: ${opts.from.toLocaleDateString('pt-MZ')} – ${opts.to.toLocaleDateString('pt-MZ')}`,
      { align: 'center' }
    );

    doc.moveDown(1);

    const bySite: Record<string, any> = {};

    for (const i of data) {
      const key = i.visit.site.id;

      bySite[key] ??= {
        site: i.visit.site.name,
        dates: [],
        scores: {
          good: 0,
          bad: 0,
          refill: 0,
        },
        issues: [],
        replacements: {},
      };

      bySite[key].dates.push(
        i.submittedAt?.toLocaleDateString('pt-MZ') ?? ''
      );

      for (const score of i.areaScores) {
        if (score.score === 'GOOD') {
          bySite[key].scores.good++;
        } else if (score.score === 'BAD') {
          bySite[key].scores.bad++;
        } else {
          bySite[key].scores.refill++;
        }
      }

      for (const flag of i.itemFlags) {
        bySite[key].issues.push({
          text: `${flag.installation.dispenserModel.name}: ${flag.note}`,
          photo: flag.photoPath,
        });
      }

      for (const replacement of i.replacements) {
        const name = replacement.consumableModel.name;

        bySite[key].replacements[name] =
          (bySite[key].replacements[name] ?? 0) +
          replacement.quantity;
      }
    }

    doc.fontSize(12).text(
      'Sites',
      { underline: true }
    );

    doc.fontSize(9);

    for (const site of Object.values(bySite) as any[]) {
      doc.text(
        `• ${site.site} — visits: ${site.dates.join(', ')}`
      );

      doc.text(
        `  Scores: Good ${site.scores.good} · Bad ${site.scores.bad} · Refill ${site.scores.refill}`
      );

      if (site.issues.length > 0) {
        doc.text('  Issues:');

        for (const issue of site.issues) {
          doc.text(`   - ${issue.text}`);

          if (issue.photo) {
            const fullPath = path.join(
              process.cwd(),
              'storage',
              issue.photo
            );

            if (fs.existsSync(fullPath)) {
              try {
                doc.image(fullPath, {
                  width: 120,
                  height: 160,
                  fit: [120, 160],
                });

                doc.moveDown(0.5);
              } catch {
                doc.text('   [Image could not be loaded]');
              }
            }
          }
        }
      }

      if (Object.keys(site.replacements).length > 0) {
        doc.text('  Replacements:');

        for (const [name, quantity] of Object.entries(
          site.replacements
        )) {
          doc.text(`   - ${name} × ${quantity}`);
        }
      }

      doc.moveDown(0.5);
    }

    doc.end();
  });
}

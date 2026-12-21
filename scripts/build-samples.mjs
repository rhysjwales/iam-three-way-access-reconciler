// Regenerates samples/input and samples/output from the committed demo data.
// Usage: npm run samples
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createServer } from 'vite';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
execFileSync(process.execPath, [join(root, 'scripts/generate-demo-data.mjs')], { stdio: 'inherit' });

const server = await createServer({ root, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
try {
  const { parseCsv } = await server.ssrLoadModule('/src/shell/csvParser.ts');
  const { autoMapColumns } = await server.ssrLoadModule('/src/shell/columns.ts');
  const cols = await server.ssrLoadModule('/src/data/columns.ts');
  const { reconcile } = await server.ssrLoadModule('/src/rules/reconcile.ts');
  const { findingsCsv, matrixCsv, reconciliationPack } = await server.ssrLoadModule('/src/rules/exports.ts');

  const load = (name, defs) => {
    const p = parseCsv(readFileSync(join(root, 'samples/input', name), 'utf8'));
    return { rows: p.rows, mapping: autoMapColumns(p.headers, defs) };
  };
  const result = reconcile({
    app: load('application-export.csv', cols.APP_COLUMNS),
    ad: load('ad-group-members.csv', cols.AD_COLUMNS),
    sp: load('sailpoint-accounts.csv', cols.SP_COLUMNS),
    mapping: load('mapping.csv', cols.MAP_COLUMNS),
  });
  const out = join(root, 'samples/output');
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'reconciliation-findings.csv'), findingsCsv(result));
  writeFileSync(join(out, 'reconciliation-matrix.csv'), matrixCsv(result));
  writeFileSync(
    join(out, 'reconciliation-pack.md'),
    reconciliationPack(result, {
      datasetLabel: 'Taff Valley Treasury cutover (fictional)',
      sources: {
        app: 'application-export.csv',
        ad: 'ad-group-members.csv',
        sp: 'sailpoint-accounts.csv',
        mapping: 'mapping.csv',
      },
    }),
  );
  console.log('Findings by rule:', result.kpis.byRule, 'KPIs:', result.kpis);
} finally {
  await server.close();
}

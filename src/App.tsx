import { useMemo, useState } from 'react';
import { AppShell } from './shell/AppShell';
import { ColumnMapper } from './shell/ColumnMapper';
import { DemoButton } from './shell/DemoButton';
import { Dropzone } from './shell/Dropzone';
import { ExportBar } from './shell/ExportBar';
import { FindingsTable, type FindingRow } from './shell/FindingsTable';
import { KpiCards, type Kpi } from './shell/KpiCards';
import { useFileSlot, type FileSlot } from './shell/useFileSlot';
import { AD_COLUMNS, APP_COLUMNS, MAP_COLUMNS, SP_COLUMNS } from './data/columns';
import { DEMO_FILES, DEMO_LABEL } from './data/demo';
import { findingsCsv, matrixCsv, reconciliationPack } from './rules/exports';
import { RECONCILE_RULES, reconcile } from './rules/reconcile';

const TOOL_NAME = '3-Way Access Reconciler';

interface SlotViewProps {
  title: string;
  description: string;
  required: boolean;
  slot: FileSlot;
  columns: typeof APP_COLUMNS;
}

function SlotView({ title, description, required, slot, columns }: SlotViewProps) {
  return (
    <div className="stack">
      <Dropzone
        title={title}
        description={description}
        required={required}
        fileName={slot.fileName}
        rowCount={slot.parsed ? slot.parsed.rows.length : null}
        error={slot.error}
        onFile={(f) => void slot.loadFile(f)}
        onClear={slot.clear}
      />
      {slot.parsed ? (
        <ColumnMapper
          slotTitle={title}
          headers={slot.parsed.headers}
          columns={columns}
          mapping={slot.mapping}
          onChange={slot.setMapping}
        />
      ) : null}
    </div>
  );
}

export function App() {
  const app = useFileSlot(APP_COLUMNS);
  const ad = useFileSlot(AD_COLUMNS);
  const sp = useFileSlot(SP_COLUMNS);
  const map = useFileSlot(MAP_COLUMNS);
  const [ran, setRan] = useState(false);

  const loadDemo = () => {
    app.loadText(DEMO_FILES.app.fileName, DEMO_FILES.app.text, true);
    ad.loadText(DEMO_FILES.ad.fileName, DEMO_FILES.ad.text, true);
    sp.loadText(DEMO_FILES.sp.fileName, DEMO_FILES.sp.text, true);
    map.loadText(DEMO_FILES.mapping.fileName, DEMO_FILES.mapping.text, true);
    setRan(true);
  };

  const reset = () => {
    app.clear();
    ad.clear();
    sp.clear();
    map.clear();
    setRan(false);
  };

  const mappingUsable = !!map.parsed && map.ready;
  const canRun = app.ready && ad.ready && sp.ready && (!map.parsed || map.ready);
  const demoLoaded = app.isDemo && ad.isDemo && sp.isDemo;

  const result = useMemo(() => {
    if (!ran || !canRun || !app.parsed || !ad.parsed || !sp.parsed) return null;
    return reconcile({
      app: { rows: app.parsed.rows, mapping: app.mapping },
      ad: { rows: ad.parsed.rows, mapping: ad.mapping },
      sp: { rows: sp.parsed.rows, mapping: sp.mapping },
      mapping: mappingUsable && map.parsed ? { rows: map.parsed.rows, mapping: map.mapping } : null,
    });
  }, [ran, canRun, app.parsed, app.mapping, ad.parsed, ad.mapping, sp.parsed, sp.mapping, map.parsed, map.mapping, mappingUsable]);

  const datasetLabel = demoLoaded ? DEMO_LABEL : 'Uploaded exports (processed locally)';
  const packOptions = {
    datasetLabel,
    sources: {
      app: app.fileName ?? '',
      ad: ad.fileName ?? '',
      sp: sp.fileName ?? '',
      mapping: mappingUsable ? map.fileName : null,
    },
  };

  const kpis: Kpi[] = result
    ? [
        { label: 'Users compared', value: result.kpis.usersCompared, tone: 'info' },
        { label: 'Fully matched', value: result.kpis.fullyMatched, tone: 'ok', hint: 'In all three sources with no findings' },
        { label: 'Match rate', value: `${result.kpis.matchRate}%`, tone: 'info' },
        { label: 'Critical', value: result.kpis.bySeverity.Critical, tone: 'danger' },
        { label: 'High', value: result.kpis.bySeverity.High, tone: 'warn' },
        { label: 'Medium', value: result.kpis.bySeverity.Medium, tone: 'medium' },
        { label: 'Low', value: result.kpis.bySeverity.Low, tone: 'info' },
      ]
    : [];

  const findingRows: FindingRow[] = result
    ? result.findings.map((f) => ({
        id: f.id,
        ruleId: f.ruleId,
        severity: f.severity,
        cells: {
          person: f.person,
          employeeId: f.employeeId,
          appUsername: f.appUsername,
          samAccountName: f.samAccountName,
          identityName: f.identityName,
          detail: f.detail,
          action: f.action,
        },
      }))
    : [];

  const warnings = [app.parsed, ad.parsed, sp.parsed, map.parsed].flatMap((p) => p?.warnings ?? []);

  return (
    <AppShell toolName={TOOL_NAME}>
      <div className="tool-intro">
        <p className="kicker">IAM demo tool</p>
        <h1>{TOOL_NAME}</h1>
        <p className="lead">
          Compare who has access in an application export, Active Directory access groups and SailPoint accounts, and see
          exactly where the three disagree. Built as a practical demo of access reconciliation after a migration or ahead of
          an audit. Your files are read in this browser tab only.
        </p>
        <div className="button-row">
          <DemoButton onLoad={loadDemo} loaded={demoLoaded} />
          <button type="button" className="btn btn-danger" onClick={reset} disabled={!app.fileName && !ad.fileName && !sp.fileName && !map.fileName}>
            Clear all
          </button>
        </div>
      </div>

      <section className="section" aria-labelledby="inputs-heading">
        <h2 id="inputs-heading">1. Add your exports</h2>
        <p className="muted">
          Load the three required CSV exports, plus an optional mapping file if usernames differ between systems. Or try the
          fictional Taff Valley Services demo data above.
        </p>
        <div className="slot-grid">
          <SlotView title="Application export" description="Users and access levels in the application." required slot={app} columns={APP_COLUMNS} />
          <SlotView title="AD group members" description="Members of the application access groups." required slot={ad} columns={AD_COLUMNS} />
          <SlotView title="SailPoint accounts" description="Accounts and entitlements held in SailPoint." required slot={sp} columns={SP_COLUMNS} />
          <SlotView title="Mapping file" description="Links employee ID, app username, AD account and SailPoint identity." required={false} slot={map} columns={MAP_COLUMNS} />
        </div>
        {warnings.length > 0 ? (
          <div className="notice notice-warn" role="status">
            {warnings.map((w) => (
              <div key={w}>{w}</div>
            ))}
          </div>
        ) : null}
        <div className="button-row" style={{ marginTop: 20 }}>
          <button type="button" className="btn btn-primary" disabled={!canRun} onClick={() => setRan(true)}>
            Run reconciliation
          </button>
          {!canRun ? <span className="muted">Load the three required files and map all required columns to continue.</span> : null}
        </div>
      </section>

      {result ? (
        <>
          <section className="section" aria-labelledby="summary-heading">
            <h2 id="summary-heading">2. Summary</h2>
            <p className="muted">
              {datasetLabel}.{' '}
              {result.usedMappingFile
                ? 'Rows were linked with the mapping file, then by Employee ID, email and username.'
                : 'No mapping file was used, so rows were joined on Employee ID, then email, then a normalised username.'}
            </p>
            <KpiCards items={kpis} />
          </section>

          <section className="section" aria-labelledby="findings-heading">
            <h2 id="findings-heading">3. Findings</h2>
            <FindingsTable
              rows={findingRows}
              caption="Reconciliation findings"
              rules={RECONCILE_RULES.map((r) => ({ id: r.id, label: r.label }))}
              columns={[
                { key: 'person', label: 'Person' },
                { key: 'employeeId', label: 'Employee ID' },
                { key: 'appUsername', label: 'App username' },
                { key: 'samAccountName', label: 'AD account' },
                { key: 'identityName', label: 'SailPoint identity' },
                { key: 'detail', label: 'Detail' },
                { key: 'action', label: 'Recommended action' },
              ]}
            />
          </section>

          <section className="section" aria-labelledby="matrix-heading">
            <h2 id="matrix-heading">4. Reconciliation matrix</h2>
            <p className="muted">One row per user, with the application, Active Directory and SailPoint views side by side.</p>
            <div className="table-wrap table-scroll-tall" role="region" aria-label="Reconciliation matrix" tabIndex={0}>
              <table className="data-table">
                <caption className="visually-hidden">Reconciliation matrix</caption>
                <thead>
                  <tr>
                    <th scope="col">Person</th>
                    <th scope="col">Employee ID</th>
                    <th scope="col">App status</th>
                    <th scope="col">App access</th>
                    <th scope="col">AD enabled</th>
                    <th scope="col">AD groups</th>
                    <th scope="col">SailPoint status</th>
                    <th scope="col">SailPoint entitlements</th>
                    <th scope="col">Matched by</th>
                    <th scope="col">Result</th>
                    <th scope="col">Findings</th>
                  </tr>
                </thead>
                <tbody>
                  {result.matrix.map((m) => (
                    <tr key={`${m.person}-${m.employeeId}`}>
                      <td>{m.person}</td>
                      <td className="mono">{m.employeeId}</td>
                      <td>{m.appStatus}</td>
                      <td>{m.appAccess}</td>
                      <td>{m.adEnabled}</td>
                      <td>{m.adGroups}</td>
                      <td>{m.spIdentityStatus}</td>
                      <td>{m.spEntitlements}</td>
                      <td>{m.matchedBy}</td>
                      <td>
                        <span className={`chip ${m.result === 'Fully matched' ? 'chip-ok' : m.result === 'Findings' ? 'chip-warn' : 'chip-neutral'}`}>
                          {m.result}
                        </span>
                      </td>
                      <td className="mono">{m.findings}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="section" aria-labelledby="export-heading">
            <h2 id="export-heading">5. Export</h2>
            <p className="muted">Downloads are built in memory in your browser. Nothing is uploaded or stored.</p>
            <ExportBar
              items={[
                { filename: 'reconciliation-findings.csv', label: 'Download findings CSV', kind: 'csv', build: () => findingsCsv(result) },
                { filename: 'reconciliation-matrix.csv', label: 'Download matrix CSV', kind: 'csv', build: () => matrixCsv(result) },
                { filename: 'reconciliation-pack.md', label: 'Download reconciliation pack', kind: 'markdown', build: () => reconciliationPack(result, packOptions) },
              ]}
              copyMarkdown={() => reconciliationPack(result, packOptions)}
            />
          </section>
        </>
      ) : null}

      <section className="section" aria-labelledby="rules-heading">
        <h2 id="rules-heading">Rules</h2>
        <div className="table-wrap" role="region" aria-label="Reconciliation rules" tabIndex={0}>
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Rule</th>
                <th scope="col">Check</th>
                <th scope="col">Severity</th>
              </tr>
            </thead>
            <tbody>
              {RECONCILE_RULES.map((r) => (
                <tr key={r.id}>
                  <td className="mono">{r.id}</td>
                  <td>{r.label}</td>
                  <td>{r.severity}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </AppShell>
  );
}

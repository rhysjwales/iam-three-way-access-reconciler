import application_exportCsv from '../data/application-export.csv?raw';
import ad_group_membersCsv from '../data/ad-group-members.csv?raw';
import sailpoint_accountsCsv from '../data/sailpoint-accounts.csv?raw';
import mappingCsv from '../data/mapping.csv?raw';
import { describe, expect, it } from 'vitest';
import { autoMapColumns } from '../shell/columns';
import { parseCsv } from '../shell/csvParser';
import { AD_COLUMNS, APP_COLUMNS, MAP_COLUMNS, SP_COLUMNS } from '../data/columns';
import { findingsCsv, matrixCsv, reconciliationPack } from './exports';
import { reconcile, type ReconcileInputs } from './reconcile';

const DATA: Record<string, string> = {
  'application-export.csv': application_exportCsv,
  'ad-group-members.csv': ad_group_membersCsv,
  'sailpoint-accounts.csv': sailpoint_accountsCsv,
  'mapping.csv': mappingCsv,
};
const read = (name: string) => DATA[name];

function demoInputs(withMapping = true): ReconcileInputs {
  const app = parseCsv(read('application-export.csv'));
  const ad = parseCsv(read('ad-group-members.csv'));
  const sp = parseCsv(read('sailpoint-accounts.csv'));
  const map = parseCsv(read('mapping.csv'));
  return {
    app: { rows: app.rows, mapping: autoMapColumns(app.headers, APP_COLUMNS) },
    ad: { rows: ad.rows, mapping: autoMapColumns(ad.headers, AD_COLUMNS) },
    sp: { rows: sp.rows, mapping: autoMapColumns(sp.headers, SP_COLUMNS) },
    mapping: withMapping ? { rows: map.rows, mapping: autoMapColumns(map.headers, MAP_COLUMNS) } : null,
  };
}

const byRule = (r: ReturnType<typeof reconcile>, id: string) => r.findings.filter((f) => f.ruleId === id);

describe('3-way reconciliation demo data (Taff Valley Treasury cutover)', () => {
  const result = reconcile(demoInputs());

  it('auto-maps every required column in the demo files', () => {
    const i = demoInputs();
    expect(i.app.mapping.AppUsername).toBe('AppUsername');
    expect(i.ad.mapping.SamAccountName).toBe('SamAccountName');
    expect(i.sp.mapping.IdentityStatus).toBe('IdentityStatus');
    expect(i.mapping?.mapping.IdentityName).toBe('IdentityName');
  });

  it('compares 40 users, with 29 fully matched and a 72.5% match rate', () => {
    expect(result.kpis.usersCompared).toBe(40);
    expect(result.kpis.fullyMatched).toBe(29);
    expect(result.kpis.matchRate).toBe(72.5);
  });

  it('REC-01 finds 3 app-only accounts', () => {
    expect(byRule(result, 'REC-01')).toHaveLength(3);
    expect(byRule(result, 'REC-01').every((f) => f.severity === 'High')).toBe(true);
  });

  it('REC-02 finds 1 AD group member missing from the application', () => {
    const f = byRule(result, 'REC-02');
    expect(f).toHaveLength(1);
    expect(f[0].person).toBe('Cai Harries');
    expect(f[0].severity).toBe('Medium');
  });

  it('REC-03 finds 1 application user with no SailPoint account', () => {
    const f = byRule(result, 'REC-03');
    expect(f).toHaveLength(1);
    expect(f[0].person).toBe('nerys.richards');
  });

  it('REC-04 finds 2 ghost entitlements in SailPoint', () => {
    expect(byRule(result, 'REC-04').map((f) => f.person).sort()).toEqual(['Cai Harries', 'Osian David']);
  });

  it('REC-05 finds 2 leavers disabled in AD but still active in the application', () => {
    const f = byRule(result, 'REC-05');
    expect(f).toHaveLength(2);
    expect(f.every((x) => x.severity === 'Critical')).toBe(true);
    expect(f[0].detail).toContain('disabled');
  });

  it('REC-06 finds 2 privilege drift cases', () => {
    const f = byRule(result, 'REC-06');
    expect(f).toHaveLength(2);
    expect(f.map((x) => x.detail)).toEqual([
      'Application access level is Administrator but SailPoint records Viewer.',
      'Application access level is Approver but SailPoint records Preparer.',
    ]);
  });

  it('REC-07 finds 1 duplicate row and 1 unmatched row', () => {
    const f = byRule(result, 'REC-07');
    expect(f).toHaveLength(2);
    expect(f.filter((x) => x.detail.startsWith('Duplicate row'))).toHaveLength(1);
    expect(f.filter((x) => x.detail.startsWith('Unmatched'))).toHaveLength(1);
  });

  it('totals 13 findings with the expected severity split', () => {
    expect(result.kpis.totalFindings).toBe(13);
    expect(result.kpis.bySeverity).toEqual({ Critical: 2, High: 6, Medium: 3, Low: 2 });
    expect(result.kpis.byRule).toEqual({
      'REC-01': 3,
      'REC-02': 1,
      'REC-03': 1,
      'REC-04': 2,
      'REC-05': 2,
      'REC-06': 2,
      'REC-07': 2,
    });
  });

  it('gives the same result without the mapping file, joining on employee ID, email and username', () => {
    const noMap = reconcile(demoInputs(false));
    expect(noMap.usedMappingFile).toBe(false);
    expect(noMap.kpis.byRule).toEqual(result.kpis.byRule);
    expect(noMap.kpis.usersCompared).toBe(40);
    expect(noMap.kpis.fullyMatched).toBe(29);
  });

  it('builds the findings CSV, matrix CSV and reconciliation pack', () => {
    const f = findingsCsv(result);
    expect(f.split('\r\n')[0]).toBe(
      'FindingId,RuleId,Check,Severity,Person,EmployeeId,AppUsername,SamAccountName,IdentityName,Detail,RecommendedAction',
    );
    expect(f.trim().split('\r\n')).toHaveLength(14);
    const m = matrixCsv(result);
    expect(m.trim().split('\r\n')).toHaveLength(41);
    const pack = reconciliationPack(result, {
      datasetLabel: 'Taff Valley Treasury cutover (fictional)',
      sources: { app: 'application-export.csv', ad: 'ad-group-members.csv', sp: 'sailpoint-accounts.csv', mapping: 'mapping.csv' },
    });
    expect(pack).toContain('| Match rate | 72.5% |');
    expect(pack).toContain('## RACI sign-off');
    expect(pack).toContain('| Role | Name | Signature | Date |');
  });
});

describe('3-way reconciliation edge cases', () => {
  const mk = (rows: Record<string, string>[], cols: typeof APP_COLUMNS) => ({
    rows,
    mapping: autoMapColumns(rows.length ? Object.keys(rows[0]) : cols.map((c) => c.key), cols),
  });

  it('does not merge two people who share a username but have different employee IDs', () => {
    const r = reconcile({
      app: mk([{ UserId: '1', AppUsername: 'jsmith', AccessLevel: 'Viewer', AccountStatus: 'Active', EmployeeId: 'E1' }], APP_COLUMNS),
      ad: mk([{ SamAccountName: 'jsmith', GroupName: 'G', Enabled: 'True', EmployeeId: 'E2' }], AD_COLUMNS),
      sp: mk([], SP_COLUMNS),
    });
    expect(r.kpis.usersCompared).toBe(2);
  });

  it('treats a disabled application account as not active for REC-01 and REC-03', () => {
    const r = reconcile({
      app: mk([{ UserId: '1', AppUsername: 'a.b', AccessLevel: 'Viewer', AccountStatus: 'Disabled', EmployeeId: 'E1' }], APP_COLUMNS),
      ad: mk([], AD_COLUMNS),
      sp: mk([], SP_COLUMNS),
    });
    expect(r.kpis.byRule['REC-01']).toBe(0);
    expect(r.kpis.byRule['REC-03']).toBe(0);
    expect(r.kpis.byRule['REC-07']).toBe(1);
  });

  it('matches DOMAIN\\user and user@domain forms of the same username', () => {
    const r = reconcile({
      app: mk([{ UserId: '1', AppUsername: 'TAFF\\ajones', AccessLevel: 'Viewer', AccountStatus: 'Active' }], APP_COLUMNS),
      ad: mk([{ SamAccountName: 'ajones', GroupName: 'G', Enabled: 'True', UserPrincipalName: 'ajones@taffvalley.example' }], AD_COLUMNS),
      sp: mk([{ IdentityName: 'A Jones', AccountName: 'ajones@taffvalley.example', Application: 'X', Entitlement: 'viewer', IdentityStatus: 'Active' }], SP_COLUMNS),
    });
    expect(r.kpis.usersCompared).toBe(1);
    expect(r.kpis.fullyMatched).toBe(1);
  });
});

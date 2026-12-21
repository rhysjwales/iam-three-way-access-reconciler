/** CSV and Markdown export builders for the 3-Way Access Reconciler. */
import { toCsv } from '../shell/csvParser';
import { RECONCILE_RULES, type ReconcileResult } from './reconcile';

export const FINDINGS_HEADERS = [
  'FindingId',
  'RuleId',
  'Check',
  'Severity',
  'Person',
  'EmployeeId',
  'AppUsername',
  'SamAccountName',
  'IdentityName',
  'Detail',
  'RecommendedAction',
];

export const MATRIX_HEADERS = [
  'Person',
  'EmployeeId',
  'Email',
  'AppUsername',
  'AppStatus',
  'AppAccessLevel',
  'SamAccountName',
  'ADEnabled',
  'ADGroups',
  'IdentityName',
  'SailPointIdentityStatus',
  'SailPointEntitlements',
  'Sources',
  'MatchedBy',
  'Result',
  'Findings',
];

export function findingsCsv(result: ReconcileResult): string {
  return toCsv(
    FINDINGS_HEADERS,
    result.findings.map((f) => [
      f.id,
      f.ruleId,
      f.check,
      f.severity,
      f.person,
      f.employeeId,
      f.appUsername,
      f.samAccountName,
      f.identityName,
      f.detail,
      f.action,
    ]),
  );
}

export function matrixCsv(result: ReconcileResult): string {
  return toCsv(
    MATRIX_HEADERS,
    result.matrix.map((m) => [
      m.person,
      m.employeeId,
      m.email,
      m.appUsername,
      m.appStatus,
      m.appAccess,
      m.samAccountName,
      m.adEnabled,
      m.adGroups,
      m.identityName,
      m.spIdentityStatus,
      m.spEntitlements,
      m.sources,
      m.matchedBy,
      m.result,
      m.findings,
    ]),
  );
}

function mdCell(value: string): string {
  return value.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

export interface PackOptions {
  datasetLabel: string;
  sources: { app: string; ad: string; sp: string; mapping: string | null };
}

export function reconciliationPack(result: ReconcileResult, opts: PackOptions): string {
  const k = result.kpis;
  const lines: string[] = [];
  lines.push('# Access reconciliation pack', '');
  lines.push(`Dataset: ${opts.datasetLabel}`, '');
  lines.push('## Sources', '');
  lines.push(`- Application export: ${opts.sources.app}`);
  lines.push(`- Active Directory group members: ${opts.sources.ad}`);
  lines.push(`- SailPoint accounts: ${opts.sources.sp}`);
  lines.push(`- Mapping file: ${opts.sources.mapping ?? 'Not supplied (joined on Employee ID, then email, then normalised username)'}`, '');
  lines.push('## Summary', '');
  lines.push('| Measure | Value |', '|---|---|');
  lines.push(`| Users compared | ${k.usersCompared} |`);
  lines.push(`| Fully matched | ${k.fullyMatched} |`);
  lines.push(`| Match rate | ${k.matchRate}% |`);
  lines.push(`| Total findings | ${k.totalFindings} |`);
  lines.push(`| Critical | ${k.bySeverity.Critical} |`);
  lines.push(`| High | ${k.bySeverity.High} |`);
  lines.push(`| Medium | ${k.bySeverity.Medium} |`);
  lines.push(`| Low | ${k.bySeverity.Low} |`, '');
  lines.push('## Findings by rule', '');
  lines.push('| Rule | Check | Severity | Findings |', '|---|---|---|---|');
  for (const r of RECONCILE_RULES) {
    lines.push(`| ${r.id} | ${mdCell(r.label)} | ${r.severity} | ${k.byRule[r.id] ?? 0} |`);
  }
  lines.push('');
  lines.push('## Findings', '');
  if (result.findings.length === 0) {
    lines.push('No findings. All compared users agree across the application, Active Directory and SailPoint.', '');
  } else {
    lines.push('| ID | Rule | Severity | Person | Employee ID | Detail | Recommended action |', '|---|---|---|---|---|---|---|');
    for (const f of result.findings) {
      lines.push(
        `| ${f.id} | ${f.ruleId} | ${f.severity} | ${mdCell(f.person)} | ${mdCell(f.employeeId)} | ${mdCell(f.detail)} | ${mdCell(f.action)} |`,
      );
    }
    lines.push('');
  }
  lines.push('## Reconciliation matrix', '');
  lines.push('| Person | Employee ID | Application | AD | SailPoint | Result | Findings |', '|---|---|---|---|---|---|---|');
  for (const m of result.matrix) {
    const app = m.appStatus === 'Not present' ? 'Not present' : `${m.appStatus}${m.appAccess ? `: ${m.appAccess}` : ''}`;
    const ad = m.adEnabled === 'Not present' ? 'Not present' : `${m.adEnabled}: ${m.adGroups}`;
    const sp = m.spIdentityStatus === 'Not present' ? 'Not present' : `${m.spIdentityStatus}${m.spEntitlements ? `: ${m.spEntitlements}` : ''}`;
    lines.push(
      `| ${mdCell(m.person)} | ${mdCell(m.employeeId)} | ${mdCell(app)} | ${mdCell(ad)} | ${mdCell(sp)} | ${m.result} | ${m.findings} |`,
    );
  }
  lines.push('');
  lines.push('## RACI sign-off', '');
  lines.push('Mark each cell R (Responsible), A (Accountable), C (Consulted) or I (Informed), then sign below.', '');
  lines.push('| Activity | Business owner | Application owner | IAM | Audit |', '|---|---|---|---|---|');
  for (const activity of [
    'Confirm source extracts are complete and current',
    'Review reconciliation findings',
    'Approve remediation of Critical and High findings',
    'Complete remediation and re-run reconciliation',
    'Accept residual risk and sign off',
  ]) {
    lines.push(`| ${activity} | | | | |`);
  }
  lines.push('');
  lines.push('| Role | Name | Signature | Date |', '|---|---|---|---|');
  for (const role of ['Business owner', 'Application owner', 'IAM', 'Audit']) {
    lines.push(`| ${role} | | | |`);
  }
  lines.push('');
  lines.push('---', '');
  lines.push('Generated locally by the 3-Way Access Reconciler demo. All processing happens in the browser and nothing is uploaded.', '');
  return lines.join('\n');
}

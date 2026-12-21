/**
 * 3-Way Access Reconciliation: application export vs Active Directory group members vs SailPoint accounts.
 * Pure functions, no I/O, so the same code runs in the browser and in Vitest.
 */
import { readField, type ColumnMapping } from '../shell/columns';
import { isActiveOrBlank, isInactive, normaliseKey, normaliseLevel, normaliseUsername } from '../shell/status';
import type { Severity } from '../shell/severity';

export type SourceId = 'app' | 'ad' | 'sp';

export interface RuleInfo {
  id: string;
  label: string;
  severity: Severity;
  action: string;
}

export const RECONCILE_RULES: RuleInfo[] = [
  {
    id: 'REC-01',
    label: 'In the application but in no mapped AD access group (app-only access)',
    severity: 'High',
    action: 'Confirm with the application owner whether access was granted directly. Add the user to the correct AD access group or remove the application access.',
  },
  {
    id: 'REC-02',
    label: 'In an AD access group but missing from the application (provisioning gap or stale group)',
    severity: 'Medium',
    action: 'Check whether provisioning failed or the group membership is left over. Provision the application account or remove the stale group membership.',
  },
  {
    id: 'REC-03',
    label: 'In the application but no SailPoint account or entitlement (ungoverned access)',
    severity: 'High',
    action: 'Aggregate or correlate the account in SailPoint so the access is governed, or remove it if it is not needed.',
  },
  {
    id: 'REC-04',
    label: 'SailPoint lists an entitlement the application does not have (ghost entitlement)',
    severity: 'Medium',
    action: 'Check the SailPoint aggregation is current. Remove the ghost entitlement from SailPoint, or restore application access if it is still required.',
  },
  {
    id: 'REC-05',
    label: 'Account disabled in AD or identity inactive in SailPoint, but still active in the application',
    severity: 'Critical',
    action: 'Disable or remove the application account now, confirm the leaver process completed, and record the fix as evidence.',
  },
  {
    id: 'REC-06',
    label: 'Access level differs between the application and the SailPoint entitlement (privilege drift)',
    severity: 'High',
    action: 'Agree the correct access level with the business owner, then align the application and SailPoint and record the decision.',
  },
  {
    id: 'REC-07',
    label: 'Duplicate rows, or rows that match no identity in any other source (unmatched)',
    severity: 'Low',
    action: 'Remove duplicate rows before sign-off. For unmatched rows, check the identity keys and add the person to the mapping file if the accounts belong together.',
  },
];

const RULE_BY_ID = new Map(RECONCILE_RULES.map((r) => [r.id, r]));

export interface ReconcileInputs {
  app: { rows: Record<string, string>[]; mapping: ColumnMapping };
  ad: { rows: Record<string, string>[]; mapping: ColumnMapping };
  sp: { rows: Record<string, string>[]; mapping: ColumnMapping };
  mapping?: { rows: Record<string, string>[]; mapping: ColumnMapping } | null;
}

interface SourceRow {
  node: number;
  source: SourceId;
  index: number;
  employeeId: string;
  email: string;
  usernames: string[];
  display: string;
  raw: Record<string, string>;
  duplicateOf: number | null;
}

export interface Finding {
  id: string;
  ruleId: string;
  check: string;
  severity: Severity;
  person: string;
  employeeId: string;
  appUsername: string;
  samAccountName: string;
  identityName: string;
  detail: string;
  action: string;
}

export interface MatrixRow {
  person: string;
  employeeId: string;
  email: string;
  appUsername: string;
  appStatus: string;
  appAccess: string;
  samAccountName: string;
  adEnabled: string;
  adGroups: string;
  identityName: string;
  spIdentityStatus: string;
  spEntitlements: string;
  sources: string;
  matchedBy: string;
  result: string;
  findings: string;
}

export interface ReconcileResult {
  findings: Finding[];
  matrix: MatrixRow[];
  kpis: {
    usersCompared: number;
    fullyMatched: number;
    matchRate: number;
    totalFindings: number;
    bySeverity: Record<Severity, number>;
    byRule: Record<string, number>;
  };
  usedMappingFile: boolean;
  notes: string[];
}

class UnionFind {
  private parent: number[];
  constructor(n: number) {
    this.parent = Array.from({ length: n }, (_, i) => i);
  }
  find(x: number): number {
    while (this.parent[x] !== x) {
      this.parent[x] = this.parent[this.parent[x]];
      x = this.parent[x];
    }
    return x;
  }
  union(a: number, b: number): void {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.parent[Math.max(ra, rb)] = Math.min(ra, rb);
  }
}

function uniq(values: string[]): string[] {
  return [...new Set(values.filter((v) => v !== ''))];
}

function dupKey(source: SourceId, r: Record<string, string>, m: ColumnMapping): string {
  if (source === 'app') return [normaliseKey(readField(r, m, 'AppUsername')), normaliseLevel(readField(r, m, 'AccessLevel'))].join('|');
  if (source === 'ad') return [normaliseKey(readField(r, m, 'SamAccountName')), normaliseKey(readField(r, m, 'GroupName'))].join('|');
  return [
    normaliseKey(readField(r, m, 'IdentityName')),
    normaliseKey(readField(r, m, 'AccountName')),
    normaliseKey(readField(r, m, 'Application')),
    normaliseLevel(readField(r, m, 'Entitlement')),
  ].join('|');
}

function toSourceRows(source: SourceId, rows: Record<string, string>[], m: ColumnMapping, startNode: number): SourceRow[] {
  const firstSeen = new Map<string, number>();
  return rows.map((raw, index) => {
    const node = startNode + index;
    let employeeId = '';
    let email = '';
    let usernames: string[] = [];
    let display = '';
    if (source === 'app') {
      employeeId = normaliseKey(readField(raw, m, 'EmployeeId'));
      email = normaliseKey(readField(raw, m, 'Email'));
      usernames = [normaliseUsername(readField(raw, m, 'AppUsername'))];
      display = readField(raw, m, 'AppUsername');
    } else if (source === 'ad') {
      employeeId = normaliseKey(readField(raw, m, 'EmployeeId'));
      email = normaliseKey(readField(raw, m, 'Email'));
      usernames = [normaliseUsername(readField(raw, m, 'SamAccountName')), normaliseUsername(readField(raw, m, 'UserPrincipalName'))];
      display = readField(raw, m, 'SamAccountName');
    } else {
      employeeId = normaliseKey(readField(raw, m, 'EmployeeId'));
      email = normaliseKey(readField(raw, m, 'Email'));
      usernames = [normaliseUsername(readField(raw, m, 'AccountName'))];
      display = readField(raw, m, 'IdentityName') || readField(raw, m, 'AccountName');
    }
    const key = dupKey(source, raw, m);
    let duplicateOf: number | null = null;
    if (firstSeen.has(key)) duplicateOf = firstSeen.get(key) ?? null;
    else firstSeen.set(key, index);
    return { node, source, index, employeeId, email, usernames: uniq(usernames), display, raw, duplicateOf };
  });
}

const SOURCE_LABEL: Record<SourceId, string> = {
  app: 'Application',
  ad: 'Active Directory',
  sp: 'SailPoint',
};

export function reconcile(inputs: ReconcileInputs): ReconcileResult {
  const notes: string[] = [];
  const appRows = toSourceRows('app', inputs.app.rows, inputs.app.mapping, 0);
  const adRows = toSourceRows('ad', inputs.ad.rows, inputs.ad.mapping, appRows.length);
  const spRows = toSourceRows('sp', inputs.sp.rows, inputs.sp.mapping, appRows.length + adRows.length);
  const all = [...appRows, ...adRows, ...spRows];
  const uf = new UnionFind(all.length);

  // Duplicate rows join their first occurrence so they never create a separate person.
  for (const r of all) {
    if (r.duplicateOf !== null) {
      const first = all.find((o) => o.source === r.source && o.index === r.duplicateOf);
      if (first) uf.union(first.node, r.node);
    }
  }

  const clusterSets = () => {
    const emps = new Map<number, Set<string>>();
    const emails = new Map<number, Set<string>>();
    for (const r of all) {
      const root = uf.find(r.node);
      if (r.employeeId) {
        if (!emps.has(root)) emps.set(root, new Set());
        emps.get(root)!.add(r.employeeId);
      }
      if (r.email) {
        if (!emails.has(root)) emails.set(root, new Set());
        emails.get(root)!.add(r.email);
      }
    }
    return { emps, emails };
  };

  const disjoint = (a?: Set<string>, b?: Set<string>) => {
    if (!a || !b || a.size === 0 || b.size === 0) return false;
    for (const v of a) if (b.has(v)) return false;
    return true;
  };

  const matchedBy = new Map<number, Set<string>>();
  const note = (node: number, how: string) => {
    const root = uf.find(node);
    if (!matchedBy.has(root)) matchedBy.set(root, new Set());
    matchedBy.get(root)!.add(how);
  };

  const unionByIndex = (index: Map<string, SourceRow[]>, how: string, checkEmail: boolean) => {
    for (const list of index.values()) {
      for (let i = 1; i < list.length; i++) {
        const a = list[0];
        const b = list[i];
        if (uf.find(a.node) === uf.find(b.node)) continue;
        const { emps, emails } = clusterSets();
        if (disjoint(emps.get(uf.find(a.node)), emps.get(uf.find(b.node)))) continue;
        if (checkEmail && disjoint(emails.get(uf.find(a.node)), emails.get(uf.find(b.node)))) continue;
        uf.union(a.node, b.node);
        note(a.node, how);
      }
    }
  };

  const addTo = (index: Map<string, SourceRow[]>, key: string, row: SourceRow) => {
    if (!key) return;
    if (!index.has(key)) index.set(key, []);
    index.get(key)!.push(row);
  };

  // 1. Optional mapping file: links app username, sAMAccountName, identity name and employee ID.
  const usedMappingFile = !!inputs.mapping && inputs.mapping.rows.length > 0;
  if (inputs.mapping && usedMappingFile) {
    const mm = inputs.mapping.mapping;
    for (const mrow of inputs.mapping.rows) {
      const emp = normaliseKey(readField(mrow, mm, 'EmployeeId'));
      const email = normaliseKey(readField(mrow, mm, 'Email'));
      const appU = normaliseUsername(readField(mrow, mm, 'AppUsername'));
      const sam = normaliseUsername(readField(mrow, mm, 'SamAccountName'));
      const idn = normaliseKey(readField(mrow, mm, 'IdentityName'));
      const hits = all.filter((r) => {
        if (emp && r.employeeId === emp) return true;
        if (email && r.email === email) return true;
        if (r.source === 'app' && appU && r.usernames.includes(appU)) return true;
        if (r.source === 'ad' && sam && r.usernames.includes(sam)) return true;
        if (r.source === 'sp') {
          if (idn && normaliseKey(readField(r.raw, inputs.sp.mapping, 'IdentityName')) === idn) return true;
          if (appU && r.usernames.includes(appU)) return true;
          if (sam && r.usernames.includes(sam)) return true;
        }
        return false;
      });
      for (let i = 1; i < hits.length; i++) {
        if (uf.find(hits[0].node) !== uf.find(hits[i].node)) {
          uf.union(hits[0].node, hits[i].node);
          note(hits[0].node, 'Mapping file');
        }
      }
    }
  }

  // 2. EmployeeId, 3. Email, 4. normalised username.
  const byEmp = new Map<string, SourceRow[]>();
  const byEmail = new Map<string, SourceRow[]>();
  const byUser = new Map<string, SourceRow[]>();
  for (const r of all) {
    addTo(byEmp, r.employeeId, r);
    addTo(byEmail, r.email, r);
    for (const u of r.usernames) addTo(byUser, u, r);
  }
  unionByIndex(byEmp, 'Employee ID', false);
  unionByIndex(byEmail, 'Email', false);
  unionByIndex(byUser, 'Username', true);

  // Group rows by person.
  const people = new Map<number, SourceRow[]>();
  for (const r of all) {
    const root = uf.find(r.node);
    if (!people.has(root)) people.set(root, []);
    people.get(root)!.push(r);
  }

  const findings: Finding[] = [];
  const dupRoots = new Set<number>();
  const matrix: MatrixRow[] = [];
  let counter = 0;
  const addFinding = (ruleId: string, base: Omit<Finding, 'id' | 'ruleId' | 'check' | 'severity' | 'action'>, action?: string) => {
    const rule = RULE_BY_ID.get(ruleId)!;
    counter++;
    findings.push({
      id: `F${String(counter).padStart(3, '0')}`,
      ruleId,
      check: rule.label,
      severity: rule.severity,
      action: action ?? rule.action,
      ...base,
    });
  };

  // Duplicate rows: REC-07.
  for (const r of all) {
    if (r.duplicateOf === null) continue;
    const personRows = people.get(uf.find(r.node)) ?? [r];
    dupRoots.add(uf.find(r.node));
    addFinding(
      'REC-07',
      {
        ...keysOf(personRows, inputs),
        person: personLabel(personRows, inputs),
        detail: `Duplicate row in the ${SOURCE_LABEL[r.source]} export: ${describeRow(r, inputs)} repeats row ${r.duplicateOf + 2} of that file.`,
      },
      'Remove the duplicate row and re-export before sign-off, so counts and reviews are not inflated.',
    );
  }

  const sortedRoots = [...people.keys()].sort((a, b) => a - b);
  for (const root of sortedRoots) {
    const rows = people.get(root)!;
    const live = rows.filter((r) => r.duplicateOf === null);
    const apps = live.filter((r) => r.source === 'app');
    const ads = live.filter((r) => r.source === 'ad');
    const sps = live.filter((r) => r.source === 'sp');
    const sources = uniq([apps.length ? 'app' : '', ads.length ? 'ad' : '', sps.length ? 'sp' : '']) as SourceId[];
    const keys = keysOf(rows, inputs);
    const person = personLabel(rows, inputs);
    const personFindings: string[] = [];
    const push = (ruleId: string, detail: string) => {
      addFinding(ruleId, { ...keys, person, detail });
      personFindings.push(ruleId);
    };

    const appActive = apps.some((r) => isActiveOrBlank(readField(r.raw, inputs.app.mapping, 'AccountStatus')));
    const appLevels = uniq(apps.map((r) => readField(r.raw, inputs.app.mapping, 'AccessLevel')));
    const spEnts = uniq(sps.map((r) => readField(r.raw, inputs.sp.mapping, 'Entitlement')));

    if (apps.length > 0 && appActive && ads.length === 0) {
      push('REC-01', `Active in the application (${appLevels.join(', ') || 'no level'}) but not a member of any AD access group.`);
    }
    if (ads.length > 0 && apps.length === 0) {
      const groups = uniq(ads.map((r) => readField(r.raw, inputs.ad.mapping, 'GroupName')));
      push('REC-02', `Member of AD ${groups.length === 1 ? 'group' : 'groups'} ${groups.join(', ')} but has no account in the application export.`);
    }
    if (apps.length > 0 && appActive && sps.length === 0) {
      push('REC-03', `Active in the application (${appLevels.join(', ') || 'no level'}) but SailPoint holds no account or entitlement for this person.`);
    }
    if (sps.length > 0 && apps.length === 0) {
      push('REC-04', `SailPoint lists ${spEnts.length === 1 ? 'entitlement' : 'entitlements'} ${spEnts.join(', ')} but the application export has no account for this person.`);
    }
    if (apps.length > 0 && appActive) {
      const adDisabled = ads.filter((r) => isInactive(readField(r.raw, inputs.ad.mapping, 'Enabled')));
      const spInactive = sps.filter((r) => isInactive(readField(r.raw, inputs.sp.mapping, 'IdentityStatus')));
      if (adDisabled.length > 0 || spInactive.length > 0) {
        const reasons: string[] = [];
        if (adDisabled.length > 0) reasons.push(`AD account ${readField(adDisabled[0].raw, inputs.ad.mapping, 'SamAccountName')} is disabled`);
        if (spInactive.length > 0) reasons.push(`SailPoint identity status is ${readField(spInactive[0].raw, inputs.sp.mapping, 'IdentityStatus')}`);
        push('REC-05', `${reasons.join(' and ')}, but the application account is still active.`);
      }
    }
    if (sps.length > 0 && apps.length > 0 && appLevels.length > 0 && spEnts.length > 0) {
      const a = new Set(appLevels.map(normaliseLevel));
      const s = new Set(spEnts.map(normaliseLevel));
      const same = a.size === s.size && [...a].every((v) => s.has(v));
      if (!same) {
        push('REC-06', `Application access level is ${appLevels.join(', ')} but SailPoint records ${spEnts.join(', ')}.`);
      }
    }
    if (sources.length === 1) {
      const only = SOURCE_LABEL[sources[0]];
      addFinding(
        'REC-07',
        {
          ...keys,
          person,
          detail: `Unmatched: found only in the ${only} export and not linked to any identity in the other sources${usedMappingFile ? ' or the mapping file' : ''}.`,
        },
        'Check the identity keys (employee ID, email, username) and add the person to the mapping file if the accounts belong together.',
      );
      personFindings.push('REC-07');
    }

    const how = [...(matchedBy.get(root) ?? [])];
    if (dupRoots.has(root)) personFindings.push('REC-07');
    const fully = sources.length === 3 && personFindings.length === 0;
    matrix.push({
      person,
      employeeId: keys.employeeId,
      email: uniq(rows.map((r) => r.email))[0] ?? '',
      appUsername: keys.appUsername,
      appStatus: apps.length ? uniq(apps.map((r) => readField(r.raw, inputs.app.mapping, 'AccountStatus') || 'Active')).join(', ') : 'Not present',
      appAccess: apps.length ? appLevels.join(', ') : '',
      samAccountName: keys.samAccountName,
      adEnabled: ads.length ? uniq(ads.map((r) => readField(r.raw, inputs.ad.mapping, 'Enabled'))).join(', ') : 'Not present',
      adGroups: uniq(ads.map((r) => readField(r.raw, inputs.ad.mapping, 'GroupName'))).join('; '),
      identityName: keys.identityName,
      spIdentityStatus: sps.length ? uniq(sps.map((r) => readField(r.raw, inputs.sp.mapping, 'IdentityStatus'))).join(', ') : 'Not present',
      spEntitlements: spEnts.join('; '),
      sources: sources.map((s) => SOURCE_LABEL[s]).join(', '),
      matchedBy: sources.length > 1 ? (how.length ? how.join(', ') : 'Linked') : 'Not matched',
      result: fully ? 'Fully matched' : personFindings.length ? 'Findings' : 'Partial match',
      findings: uniq(personFindings).sort().join(', '),
    });
  }

  matrix.sort((a, b) => a.person.localeCompare(b.person, 'en-GB', { sensitivity: 'base' }));
  findings.sort(
    (a, b) => a.ruleId.localeCompare(b.ruleId) || a.person.localeCompare(b.person, 'en-GB', { sensitivity: 'base' }) || a.id.localeCompare(b.id),
  );
  findings.forEach((f, i) => {
    f.id = `F${String(i + 1).padStart(3, '0')}`;
  });

  const bySeverity: Record<Severity, number> = { Critical: 0, High: 0, Medium: 0, Low: 0 };
  const byRule: Record<string, number> = {};
  for (const r of RECONCILE_RULES) byRule[r.id] = 0;
  for (const f of findings) {
    bySeverity[f.severity]++;
    byRule[f.ruleId] = (byRule[f.ruleId] ?? 0) + 1;
  }
  const usersCompared = matrix.length;
  const fullyMatched = matrix.filter((m) => m.result === 'Fully matched').length;
  const matchRate = usersCompared === 0 ? 0 : Math.round((fullyMatched / usersCompared) * 1000) / 10;

  if (!usedMappingFile) {
    notes.push('No mapping file was supplied, so rows were joined on Employee ID, then email, then a normalised username.');
  }

  return {
    findings,
    matrix,
    kpis: { usersCompared, fullyMatched, matchRate, totalFindings: findings.length, bySeverity, byRule },
    usedMappingFile,
    notes,
  };
}

function keysOf(rows: SourceRow[], inputs: ReconcileInputs) {
  const pick = (source: SourceId, key: string, mapping: ColumnMapping) =>
    uniq(rows.filter((r) => r.source === source).map((r) => readField(r.raw, mapping, key))).join('; ');
  return {
    employeeId: uniq(rows.map((r) => r.employeeId.toUpperCase())).join('; '),
    appUsername: pick('app', 'AppUsername', inputs.app.mapping),
    samAccountName: pick('ad', 'SamAccountName', inputs.ad.mapping),
    identityName: pick('sp', 'IdentityName', inputs.sp.mapping),
  };
}

function personLabel(rows: SourceRow[], inputs: ReconcileInputs): string {
  const sp = rows.find((r) => r.source === 'sp' && readField(r.raw, inputs.sp.mapping, 'IdentityName'));
  if (sp) return readField(sp.raw, inputs.sp.mapping, 'IdentityName');
  const app = rows.find((r) => r.source === 'app');
  if (app) return readField(app.raw, inputs.app.mapping, 'AppUsername');
  return rows[0]?.display ?? '';
}

function describeRow(r: SourceRow, inputs: ReconcileInputs): string {
  if (r.source === 'app') {
    return `${readField(r.raw, inputs.app.mapping, 'AppUsername')} (${readField(r.raw, inputs.app.mapping, 'AccessLevel')})`;
  }
  if (r.source === 'ad') {
    return `${readField(r.raw, inputs.ad.mapping, 'SamAccountName')} in ${readField(r.raw, inputs.ad.mapping, 'GroupName')}`;
  }
  return `${readField(r.raw, inputs.sp.mapping, 'IdentityName')} with ${readField(r.raw, inputs.sp.mapping, 'Entitlement')}`;
}

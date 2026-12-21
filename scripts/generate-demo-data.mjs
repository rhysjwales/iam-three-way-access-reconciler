// Generates the synthetic Taff Valley Treasury cutover demo CSVs for samples/input and src/data.
// Deterministic: running it again produces identical files. All data is fictional.
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const first = ['Carys','Rhys','Ffion','Owain','Seren','Gethin','Elin','Iwan','Nia','Dylan','Megan','Tomos','Bethan','Huw','Lowri','Gareth','Angharad','Rhian','Steffan','Eleri','Aled','Cerys','Morgan','Sioned','Ieuan','Catrin','Geraint','Mared','Emrys','Heledd','Llinos','Dewi','Anwen','Macsen','Tegwen','Bryn','Efa','Cai','Nerys','Osian'];
const last = ['Morgan','Evans','Price','Davies','Rees','Lewis','Hughes','Thomas','Jones','Williams','Bevan','Prosser','Watkins','Howells','Vaughan','Llewellyn','Meredith','Bowen','Parry','Griffiths','Edwards','James','Powell','Lloyd','Owen','Jenkins','Phillips','Hopkins','Havard','Pritchard','Roberts','Samuel','Beynon','Mathias','Walters','Francis','Pugh','Harries','Richards','David'];

const APP = 'Taff Valley Treasury';
const levels = ['Viewer', 'Preparer', 'Approver', 'Administrator'];
const groupFor = { Viewer: 'TVT-Treasury-Viewer', Preparer: 'TVT-Treasury-Preparer', Approver: 'TVT-Treasury-Approver', Administrator: 'TVT-Treasury-Admin' };

const q = (v) => {
  const s = String(v ?? '');
  return /[",;\n\r]/.test(s) || s !== s.trim() ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = (headers, rows, { bom = false, eol = '\r\n', delim = ',' } = {}) =>
  (bom ? '\uFEFF' : '') + [headers.join(delim), ...rows.map((r) => headers.map((h) => q(r[h])).join(delim))].join(eol) + eol;

const app = [];
const ad = [];
const sp = [];
const map = [];

const pad = (n) => String(n).padStart(4, '0');
const day = (i) => `2026-${String(((i * 7) % 11) + 1).padStart(2, '0')}-${String(((i * 3) % 27) + 1).padStart(2, '0')}`;

for (let i = 0; i < 40; i++) {
  const n = i + 1;
  const f = first[i];
  const l = last[i];
  const emp = `TVS${pad(n)}`;
  const sam = `${f[0]}${l}`.toLowerCase();
  const appUser = `${f}.${l}`.toLowerCase();
  const email = `${f}.${l}@taffvalley.example`.toLowerCase();
  const name = `${f} ${l}`;
  const level = levels[i % 4 === 3 ? 1 : i % 4];
  const p = { n, emp, sam, appUser, email, name, level };

  const appRow = (lvl = level, status = 'Active', extra = {}) => ({
    UserId: `U${pad(100 + n)}`, AppUsername: appUser, AccessLevel: lvl, AccountStatus: status,
    Email: email, EmployeeId: emp, LastLogin: day(n), ...extra,
  });
  const adRow = (enabled = 'True', grp = groupFor[level], extra = {}) => ({
    SamAccountName: sam, GroupName: grp, Enabled: enabled, EmployeeId: emp, Email: email,
    UserPrincipalName: `${sam}@taffvalley.example`, ...extra,
  });
  const spRow = (ent = level, status = 'Active', extra = {}) => ({
    IdentityName: name, AccountName: appUser, Application: APP, Entitlement: ent, IdentityStatus: status,
    EmployeeId: emp, Email: email, AccountStatus: 'Active', ...extra,
  });
  const mapRow = () => ({ EmployeeId: emp, AppUsername: appUser, SamAccountName: sam, IdentityName: name, Email: email });

  if (n <= 30) {
    // Fully reconciled users.
    app.push(appRow());
    ad.push(adRow());
    if (n % 5 === 0) ad.push(adRow('True', 'TVT-Treasury-Users'));
    sp.push(spRow());
    map.push(mapRow());
  } else if (n <= 33) {
    // 31 to 33: app-only access, known to SailPoint but in no AD access group (REC-01).
    app.push(appRow());
    sp.push(spRow());
    map.push(mapRow());
  } else if (n <= 35) {
    // 34, 35: leavers disabled in AD, identity terminated in SailPoint, still active in the app (REC-05).
    app.push(appRow());
    ad.push(adRow('False'));
    sp.push(spRow(level, 'Terminated', { AccountStatus: 'Active' }));
    map.push(mapRow());
  } else if (n === 36) {
    // Privilege drift: app says Administrator, SailPoint says Viewer (REC-06).
    app.push(appRow('Administrator'));
    ad.push(adRow('True', groupFor.Administrator));
    sp.push(spRow('Viewer'));
    map.push(mapRow());
  } else if (n === 37) {
    // Privilege drift: app says Approver, SailPoint says Preparer (REC-06).
    app.push(appRow('Approver'));
    ad.push(adRow('True', groupFor.Approver));
    sp.push(spRow('Preparer'));
    map.push(mapRow());
  } else if (n === 38) {
    // In AD group and SailPoint but missing from the application (REC-02 and REC-04).
    ad.push(adRow());
    sp.push(spRow());
    map.push(mapRow());
  } else if (n === 39) {
    // In the application and AD but no SailPoint account (REC-03).
    app.push(appRow());
    ad.push(adRow());
    map.push(mapRow());
  } else if (n === 40) {
    // SailPoint ghost entitlement with no application account and no AD group (REC-04 and REC-07 unmatched).
    sp.push(spRow());
    map.push(mapRow());
  }
}

// A few rows deliberately leave EmployeeId blank so matching falls back to email or username.
app[4].EmployeeId = '';
ad[6].EmployeeId = '';
sp[8].EmployeeId = '';
app[11].EmployeeId = '';
app[11].Email = '';

// One duplicated application row (REC-07 duplicate): user 12 exported twice.
app.push({ ...app[11] });

const outputs = {
  'application-export.csv': csv(['UserId', 'AppUsername', 'AccessLevel', 'AccountStatus', 'Email', 'EmployeeId', 'LastLogin'], app, { bom: true }),
  'ad-group-members.csv': csv(['SamAccountName', 'GroupName', 'Enabled', 'EmployeeId', 'Email', 'UserPrincipalName'], ad),
  'sailpoint-accounts.csv': csv(['IdentityName', 'AccountName', 'Application', 'Entitlement', 'IdentityStatus', 'EmployeeId', 'Email', 'AccountStatus'], sp, { delim: ';' }),
  'mapping.csv': csv(['EmployeeId', 'AppUsername', 'SamAccountName', 'IdentityName', 'Email'], map),
};

for (const dir of ['samples/input', 'src/data']) {
  mkdirSync(join(root, dir), { recursive: true });
  for (const [name, content] of Object.entries(outputs)) writeFileSync(join(root, dir, name), content);
}
console.log('app rows', app.length, 'ad rows', ad.length, 'sp rows', sp.length, 'mapping rows', map.length);

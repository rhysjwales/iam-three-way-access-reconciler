# 3-Way Access Reconciler

A 100% client-side, zero-upload browser demo that reconciles access across an application export, Active Directory group members and SailPoint accounts, and lists exactly where the three disagree.

This is a practical demo of identity and access management practice, built around a fictional cutover at **Taff Valley Services** (the "Taff Valley Treasury" application). All sample data is synthetic and uses `@taffvalley.example` addresses.

Live demo: [https://rhysj.wales/tools/access-reconciler/](https://rhysj.wales/tools/access-reconciler/)

## Privacy & Security Guarantees

- **100% local execution:** CSV parsing, identity matching, rule checks and exports all happen in browser memory.
- **Zero network requests:** no backend, telemetry, analytics, CDN fonts or CDN scripts. Fonts fall back to clean system fonts.
- **Strict Content Security Policy (CSP):** `index.html` enforces `default-src 'self'; connect-src 'none'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self';`.
- **No browser persistence:** nothing is written to `localStorage`, `sessionStorage`, `IndexedDB` or cookies. Refreshing the page clears everything.
- **Downloads use Blob URLs only**, created in memory.
- **Offline Check pill** in the header reflects `navigator.onLine`.
- **Theme follows your system** light or dark setting. There is no per-app theme toggle.

## Features

- One dropzone per input file, with drag and drop or a keyboard-accessible file picker.
- Column mapper that matches headers by name and common alternatives, lets you fix a wrong match, and flags missing required columns.
- **Load Taff Valley Services demo data** button.
- Joins rows with the optional mapping file first, then on Employee ID, then email, then a normalised username (`DOMAIN\user` and `user@domain` forms are treated as the same username). Rows that share a username but have different employee IDs are never merged.
- KPI cards for users compared, fully matched, match rate and findings by severity.
- Findings table with severity filters, rule filter, search and sortable columns.
- Reconciliation matrix with the application, Active Directory and SailPoint view of each user side by side.
- Exports: `reconciliation-findings.csv`, `reconciliation-matrix.csv` and `reconciliation-pack.md` (summary for audit evidence with a blank RACI sign-off table).

## Input formats

| File | Required columns | Optional columns |
|---|---|---|
| Application export | `UserId`, `AppUsername`, `AccessLevel`, `AccountStatus` | `Email`, `EmployeeId`, `LastLogin` |
| AD group members | `SamAccountName`, `GroupName`, `Enabled` | `EmployeeId`, `Email`, `UserPrincipalName` |
| SailPoint accounts | `IdentityName`, `AccountName`, `Application`, `Entitlement`, `IdentityStatus` | `EmployeeId`, `Email`, `AccountStatus` |
| Mapping file (optional) | `EmployeeId`, `AppUsername`, `SamAccountName`, `IdentityName` | `Email` |

Comma, semicolon and tab delimited files are accepted, as are UTF-8 files with a byte order mark. Header names are matched case-insensitively and ignore spaces and underscores.

## Rules

| ID | Check | Severity |
|---|---|---|
| REC-01 | In the application but in no mapped AD access group (app-only access) | High |
| REC-02 | In an AD access group but missing from the application (provisioning gap or stale group) | Medium |
| REC-03 | In the application but no SailPoint account or entitlement (ungoverned access) | High |
| REC-04 | SailPoint lists an entitlement the application does not have (ghost entitlement) | Medium |
| REC-05 | Account disabled in AD or identity inactive in SailPoint, but still active in the application | Critical |
| REC-06 | Access level differs between the application and the SailPoint entitlement (privilege drift) | High |
| REC-07 | Duplicate rows, or rows that match no identity in any other source (unmatched) | Low |

REC-01 and REC-03 only count application accounts that are active (a blank status counts as active). A user is **fully matched** when they appear in all three sources and have no findings, including no duplicate rows.

## Sample result

Running the demo data (40 users) gives:

| Measure | Value |
|---|---|
| Users compared | 40 |
| Fully matched | 29 |
| Match rate | 72.5% |
| REC-01 app-only access | 3 |
| REC-02 in AD but missing from the application | 1 |
| REC-03 ungoverned access | 1 |
| REC-04 ghost entitlement | 2 |
| REC-05 leaver still active in the application | 2 |
| REC-06 privilege drift | 2 |
| REC-07 duplicate or unmatched | 2 (1 duplicate, 1 unmatched) |
| Total findings | 13 (2 Critical, 6 High, 3 Medium, 2 Low) |

The demo inputs and the exported results are committed under [`samples/`](./samples), so you can inspect them without running anything:

- `samples/input/application-export.csv` (UTF-8 with BOM)
- `samples/input/ad-group-members.csv`
- `samples/input/sailpoint-accounts.csv` (semicolon delimited)
- `samples/input/mapping.csv`
- `samples/output/reconciliation-findings.csv`
- `samples/output/reconciliation-matrix.csv`
- `samples/output/reconciliation-pack.md`

## Files

- `index.html`: CSP and page shell.
- `src/App.tsx`: tool layout and state.
- `src/shell/`: shared zero-upload tool shell (tokens, styles, `AppShell`, `Dropzone`, `ColumnMapper`, `DemoButton`, `KpiCards`, `FindingsTable`, `ExportBar`, `CsvParser`). Copied verbatim into the other IAM tool repos.
- `src/rules/reconcile.ts`: matching and rules REC-01 to REC-07.
- `src/rules/exports.ts`: CSV and Markdown export builders.
- `src/data/`: column definitions and the demo CSVs.
- `scripts/`: regenerate the demo data and sample outputs (`npm run samples`).

## Local Development

Requirements: Node.js 20+ and npm.

```bash
npm install
npm run dev
```

### Testing & Production Build

```bash
# Run the Vitest unit test suite
npm test

# Type-check with TypeScript (strict mode) and build the production bundle
npm run build

# Preview the built static site locally
npm run preview

# Regenerate the demo data and sample outputs
npm run samples
```

## Deployment

`vite.config.ts` uses a relative base path (`base: './'`), so the built `dist/` bundle works when dropped under `rhysj.wales/tools/access-reconciler/`.

## Ideas for later

- Optional date cut-off so recently disabled accounts inside a grace period are reported separately.
- Side-by-side comparison of two reconciliation runs to show remediation progress.

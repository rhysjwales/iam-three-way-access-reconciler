# Access reconciliation pack

Dataset: Taff Valley Treasury cutover (fictional)

## Sources

- Application export: application-export.csv
- Active Directory group members: ad-group-members.csv
- SailPoint accounts: sailpoint-accounts.csv
- Mapping file: mapping.csv

## Summary

| Measure | Value |
|---|---|
| Users compared | 40 |
| Fully matched | 29 |
| Match rate | 72.5% |
| Total findings | 13 |
| Critical | 2 |
| High | 6 |
| Medium | 3 |
| Low | 2 |

## Findings by rule

| Rule | Check | Severity | Findings |
|---|---|---|---|
| REC-01 | In the application but in no mapped AD access group (app-only access) | High | 3 |
| REC-02 | In an AD access group but missing from the application (provisioning gap or stale group) | Medium | 1 |
| REC-03 | In the application but no SailPoint account or entitlement (ungoverned access) | High | 1 |
| REC-04 | SailPoint lists an entitlement the application does not have (ghost entitlement) | Medium | 2 |
| REC-05 | Account disabled in AD or identity inactive in SailPoint, but still active in the application | Critical | 2 |
| REC-06 | Access level differs between the application and the SailPoint entitlement (privilege drift) | High | 2 |
| REC-07 | Duplicate rows, or rows that match no identity in any other source (unmatched) | Low | 2 |

## Findings

| ID | Rule | Severity | Person | Employee ID | Detail | Recommended action |
|---|---|---|---|---|---|---|
| F001 | REC-01 | High | Anwen Beynon | TVS0033 | Active in the application (Viewer) but not a member of any AD access group. | Confirm with the application owner whether access was granted directly. Add the user to the correct AD access group or remove the application access. |
| F002 | REC-01 | High | Dewi Samuel | TVS0032 | Active in the application (Preparer) but not a member of any AD access group. | Confirm with the application owner whether access was granted directly. Add the user to the correct AD access group or remove the application access. |
| F003 | REC-01 | High | Llinos Roberts | TVS0031 | Active in the application (Approver) but not a member of any AD access group. | Confirm with the application owner whether access was granted directly. Add the user to the correct AD access group or remove the application access. |
| F004 | REC-02 | Medium | Cai Harries | TVS0038 | Member of AD group TVT-Treasury-Preparer but has no account in the application export. | Check whether provisioning failed or the group membership is left over. Provision the application account or remove the stale group membership. |
| F005 | REC-03 | High | nerys.richards | TVS0039 | Active in the application (Approver) but SailPoint holds no account or entitlement for this person. | Aggregate or correlate the account in SailPoint so the access is governed, or remove it if it is not needed. |
| F006 | REC-04 | Medium | Cai Harries | TVS0038 | SailPoint lists entitlement Preparer but the application export has no account for this person. | Check the SailPoint aggregation is current. Remove the ghost entitlement from SailPoint, or restore application access if it is still required. |
| F007 | REC-04 | Medium | Osian David | TVS0040 | SailPoint lists entitlement Preparer but the application export has no account for this person. | Check the SailPoint aggregation is current. Remove the ghost entitlement from SailPoint, or restore application access if it is still required. |
| F008 | REC-05 | Critical | Macsen Mathias | TVS0034 | AD account mmathias is disabled and SailPoint identity status is Terminated, but the application account is still active. | Disable or remove the application account now, confirm the leaver process completed, and record the fix as evidence. |
| F009 | REC-05 | Critical | Tegwen Walters | TVS0035 | AD account twalters is disabled and SailPoint identity status is Terminated, but the application account is still active. | Disable or remove the application account now, confirm the leaver process completed, and record the fix as evidence. |
| F010 | REC-06 | High | Bryn Francis | TVS0036 | Application access level is Administrator but SailPoint records Viewer. | Agree the correct access level with the business owner, then align the application and SailPoint and record the decision. |
| F011 | REC-06 | High | Efa Pugh | TVS0037 | Application access level is Approver but SailPoint records Preparer. | Agree the correct access level with the business owner, then align the application and SailPoint and record the decision. |
| F012 | REC-07 | Low | Osian David | TVS0040 | Unmatched: found only in the SailPoint export and not linked to any identity in the other sources or the mapping file. | Check the identity keys (employee ID, email, username) and add the person to the mapping file if the accounts belong together. |
| F013 | REC-07 | Low | Tomos Prosser | TVS0012 | Duplicate row in the Application export: tomos.prosser (Preparer) repeats row 13 of that file. | Remove the duplicate row and re-export before sign-off, so counts and reviews are not inflated. |

## Reconciliation matrix

| Person | Employee ID | Application | AD | SailPoint | Result | Findings |
|---|---|---|---|---|---|---|
| Aled Edwards | TVS0021 | Active: Viewer | True: TVT-Treasury-Viewer | Active: Viewer | Fully matched |  |
| Angharad Meredith | TVS0017 | Active: Viewer | True: TVT-Treasury-Viewer | Active: Viewer | Fully matched |  |
| Anwen Beynon | TVS0033 | Active: Viewer | Not present | Active: Viewer | Findings | REC-01 |
| Bethan Watkins | TVS0013 | Active: Viewer | True: TVT-Treasury-Viewer | Active: Viewer | Fully matched |  |
| Bryn Francis | TVS0036 | Active: Administrator | True: TVT-Treasury-Admin | Active: Viewer | Findings | REC-06 |
| Cai Harries | TVS0038 | Not present | True: TVT-Treasury-Preparer | Active: Preparer | Findings | REC-02, REC-04 |
| Carys Morgan | TVS0001 | Active: Viewer | True: TVT-Treasury-Viewer | Active: Viewer | Fully matched |  |
| Catrin Jenkins | TVS0026 | Active: Preparer | True: TVT-Treasury-Preparer | Active: Preparer | Fully matched |  |
| Cerys James | TVS0022 | Active: Preparer | True: TVT-Treasury-Preparer | Active: Preparer | Fully matched |  |
| Dewi Samuel | TVS0032 | Active: Preparer | Not present | Active: Preparer | Findings | REC-01 |
| Dylan Williams | TVS0010 | Active: Preparer | True: TVT-Treasury-Preparer; TVT-Treasury-Users | Active: Preparer | Fully matched |  |
| Efa Pugh | TVS0037 | Active: Approver | True: TVT-Treasury-Approver | Active: Preparer | Findings | REC-06 |
| Eleri Griffiths | TVS0020 | Active: Preparer | True: TVT-Treasury-Preparer; TVT-Treasury-Users | Active: Preparer | Fully matched |  |
| Elin Hughes | TVS0007 | Active: Approver | True: TVT-Treasury-Approver | Active: Approver | Fully matched |  |
| Emrys Havard | TVS0029 | Active: Viewer | True: TVT-Treasury-Viewer | Active: Viewer | Fully matched |  |
| Ffion Price | TVS0003 | Active: Approver | True: TVT-Treasury-Approver | Active: Approver | Fully matched |  |
| Gareth Llewellyn | TVS0016 | Active: Preparer | True: TVT-Treasury-Preparer | Active: Preparer | Fully matched |  |
| Geraint Phillips | TVS0027 | Active: Approver | True: TVT-Treasury-Approver | Active: Approver | Fully matched |  |
| Gethin Lewis | TVS0006 | Active: Preparer | True: TVT-Treasury-Preparer | Active: Preparer | Fully matched |  |
| Heledd Pritchard | TVS0030 | Active: Preparer | True: TVT-Treasury-Preparer; TVT-Treasury-Users | Active: Preparer | Fully matched |  |
| Huw Howells | TVS0014 | Active: Preparer | True: TVT-Treasury-Preparer | Active: Preparer | Fully matched |  |
| Ieuan Owen | TVS0025 | Active: Viewer | True: TVT-Treasury-Viewer; TVT-Treasury-Users | Active: Viewer | Fully matched |  |
| Iwan Thomas | TVS0008 | Active: Preparer | True: TVT-Treasury-Preparer | Active: Preparer | Fully matched |  |
| Llinos Roberts | TVS0031 | Active: Approver | Not present | Active: Approver | Findings | REC-01 |
| Lowri Vaughan | TVS0015 | Active: Approver | True: TVT-Treasury-Approver; TVT-Treasury-Users | Active: Approver | Fully matched |  |
| Macsen Mathias | TVS0034 | Active: Preparer | False: TVT-Treasury-Preparer | Terminated: Preparer | Findings | REC-05 |
| Mared Hopkins | TVS0028 | Active: Preparer | True: TVT-Treasury-Preparer | Active: Preparer | Fully matched |  |
| Megan Bevan | TVS0011 | Active: Approver | True: TVT-Treasury-Approver | Active: Approver | Fully matched |  |
| Morgan Powell | TVS0023 | Active: Approver | True: TVT-Treasury-Approver | Active: Approver | Fully matched |  |
| nerys.richards | TVS0039 | Active: Approver | True: TVT-Treasury-Approver | Not present | Findings | REC-03 |
| Nia Jones | TVS0009 | Active: Viewer | True: TVT-Treasury-Viewer | Active: Viewer | Fully matched |  |
| Osian David | TVS0040 | Not present | Not present | Active: Preparer | Findings | REC-04, REC-07 |
| Owain Davies | TVS0004 | Active: Preparer | True: TVT-Treasury-Preparer | Active: Preparer | Fully matched |  |
| Rhian Bowen | TVS0018 | Active: Preparer | True: TVT-Treasury-Preparer | Active: Preparer | Fully matched |  |
| Rhys Evans | TVS0002 | Active: Preparer | True: TVT-Treasury-Preparer | Active: Preparer | Fully matched |  |
| Seren Rees | TVS0005 | Active: Viewer | True: TVT-Treasury-Viewer; TVT-Treasury-Users | Active: Viewer | Fully matched |  |
| Sioned Lloyd | TVS0024 | Active: Preparer | True: TVT-Treasury-Preparer | Active: Preparer | Fully matched |  |
| Steffan Parry | TVS0019 | Active: Approver | True: TVT-Treasury-Approver | Active: Approver | Fully matched |  |
| Tegwen Walters | TVS0035 | Active: Approver | False: TVT-Treasury-Approver | Terminated: Approver | Findings | REC-05 |
| Tomos Prosser | TVS0012 | Active: Preparer | True: TVT-Treasury-Preparer | Active: Preparer | Findings | REC-07 |

## RACI sign-off

Mark each cell R (Responsible), A (Accountable), C (Consulted) or I (Informed), then sign below.

| Activity | Business owner | Application owner | IAM | Audit |
|---|---|---|---|---|
| Confirm source extracts are complete and current | | | | |
| Review reconciliation findings | | | | |
| Approve remediation of Critical and High findings | | | | |
| Complete remediation and re-run reconciliation | | | | |
| Accept residual risk and sign off | | | | |

| Role | Name | Signature | Date |
|---|---|---|---|
| Business owner | | | |
| Application owner | | | |
| IAM | | | |
| Audit | | | |

---

Generated locally by the 3-Way Access Reconciler demo. All processing happens in the browser and nothing is uploaded.

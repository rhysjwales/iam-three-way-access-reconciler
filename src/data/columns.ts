import type { ColumnDef } from '../shell/columns';

export const APP_COLUMNS: ColumnDef[] = [
  { key: 'UserId', label: 'UserId', required: true, aliases: ['user id', 'id', 'app user id'] },
  { key: 'AppUsername', label: 'AppUsername', required: true, aliases: ['app username', 'username', 'user name', 'login', 'app login'] },
  { key: 'AccessLevel', label: 'AccessLevel', required: true, aliases: ['access level', 'role', 'app role', 'profile', 'permission'] },
  { key: 'AccountStatus', label: 'AccountStatus', required: true, aliases: ['account status', 'status', 'state', 'enabled'] },
  { key: 'Email', label: 'Email', required: false, aliases: ['email address', 'e-mail', 'mail'] },
  { key: 'EmployeeId', label: 'EmployeeId', required: false, aliases: ['employee id', 'employee number', 'emp id', 'payroll id', 'staff id'] },
  { key: 'LastLogin', label: 'LastLogin', required: false, aliases: ['last login', 'last logon', 'last sign in'] },
];

export const AD_COLUMNS: ColumnDef[] = [
  { key: 'SamAccountName', label: 'SamAccountName', required: true, aliases: ['sam account name', 'samaccountname', 'sam', 'account name', 'logon name'] },
  { key: 'GroupName', label: 'GroupName', required: true, aliases: ['group name', 'group', 'ad group'] },
  { key: 'Enabled', label: 'Enabled', required: true, aliases: ['enabled', 'account enabled', 'status', 'account status'] },
  { key: 'EmployeeId', label: 'EmployeeId', required: false, aliases: ['employee id', 'employee number', 'employeeid', 'emp id'] },
  { key: 'Email', label: 'Email', required: false, aliases: ['email address', 'mail', 'e-mail'] },
  { key: 'UserPrincipalName', label: 'UserPrincipalName', required: false, aliases: ['user principal name', 'upn'] },
];

export const SP_COLUMNS: ColumnDef[] = [
  { key: 'IdentityName', label: 'IdentityName', required: true, aliases: ['identity name', 'identity', 'display name', 'name'] },
  { key: 'AccountName', label: 'AccountName', required: true, aliases: ['account name', 'native identity', 'account', 'account id'] },
  { key: 'Application', label: 'Application', required: true, aliases: ['application name', 'app', 'source'] },
  { key: 'Entitlement', label: 'Entitlement', required: true, aliases: ['entitlement name', 'entitlements', 'access', 'role', 'value'] },
  { key: 'IdentityStatus', label: 'IdentityStatus', required: true, aliases: ['identity status', 'status', 'lifecycle state'] },
  { key: 'EmployeeId', label: 'EmployeeId', required: false, aliases: ['employee id', 'employee number', 'emp id'] },
  { key: 'Email', label: 'Email', required: false, aliases: ['email address', 'mail', 'e-mail'] },
  { key: 'AccountStatus', label: 'AccountStatus', required: false, aliases: ['account status', 'link status'] },
];

export const MAP_COLUMNS: ColumnDef[] = [
  { key: 'EmployeeId', label: 'EmployeeId', required: true, aliases: ['employee id', 'employee number', 'emp id'] },
  { key: 'AppUsername', label: 'AppUsername', required: true, aliases: ['app username', 'username', 'application username'] },
  { key: 'SamAccountName', label: 'SamAccountName', required: true, aliases: ['sam account name', 'sam', 'ad account'] },
  { key: 'IdentityName', label: 'IdentityName', required: true, aliases: ['identity name', 'identity', 'sailpoint identity'] },
  { key: 'Email', label: 'Email', required: false, aliases: ['email address', 'mail', 'e-mail'] },
];

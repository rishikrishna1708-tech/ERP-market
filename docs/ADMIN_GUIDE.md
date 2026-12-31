# MarketFlow admin guide

## Before opening

Confirm the store, GST type, GSTIN where applicable, FSSAI, HSN/tax mappings,
opening stock, financial accounts, employee users, roles, and printer setup.
Do not use demo or placeholder tax/store data for live billing.

## Daily administration

- Review the dashboard and report totals.
- Open and close cashier shifts.
- Approve role-restricted voids and credit adjustments.
- Review staff salary information only under the Admin or Manager role.
- Export sales, stock, dues, GST and expense reports.
- Review audit and employee-login activity for unauthorized access.

## Backups

Use the Neon test branch and `scripts/backup-neon.ps1` only after verifying
branch identity. Store dumps outside the source repository. Test restore
procedure in the test branch before treating a backup as usable.

## Security

- Never share temporary passwords or reset links in public channels.
- Deactivate an account instead of sharing credentials.
- Restrict salary management to Admin/Manager permissions.
- Review failed sign-ins and audit events regularly.

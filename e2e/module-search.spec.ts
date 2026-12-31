import { expect, test } from '@playwright/test';
import { filterModuleSuggestions } from '../src/lib/moduleSearch';

test('module search prioritizes support and supplier suggestions for su', () => {
  const modules = [
    { key: 'suppliers', label: 'Supplier Management' },
    { key: 'help', label: 'Help & Support' },
    { key: 'staff', label: 'User Management' },
  ];

  expect(filterModuleSuggestions(modules, 'su').map((item) => item.label)).toEqual([
    'Supplier Management',
    'Help & Support',
  ]);
});

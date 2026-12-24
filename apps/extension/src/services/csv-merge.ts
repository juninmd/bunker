// Merges the rows of a CSV into the vault. The user is told to delete the file right after the import,
// so nothing in it may be dropped or overwritten in silence.

interface CsvItem {
  type?: string;
  site: string;
  title?: string;
  username?: string;
  password?: string;
  notes?: string;
  totp?: string;
  grouping?: string;
  updatedAt?: string;
  deletedAt?: string;
  history?: { password: string; timestamp: string }[];
}

const SECRET_FIELDS = ['password', 'notes', 'totp'] as const;
type Changes = Partial<Record<(typeof SECRET_FIELDS)[number], string>>;

// LastPass writes this for entries without an address (routers, servers, PINs): it says nothing about which entry it is.
const NO_ADDRESS = /^https?:\/\/$/i;

function ownTitle(item: CsvItem): string {
  return item.title && item.title !== item.site ? item.title : '';
}

// Same type and site (and username for passwords). Without an address, two different names are two different entries.
function sameKey(a: CsvItem, b: CsvItem): boolean {
  if ((a.type || 'password') !== (b.type || 'password') || a.site !== b.site) return false;
  if (b.type === 'note') return true;
  if ((a.username || '') !== (b.username || '')) return false;
  const [left, right] = [ownTitle(a), ownTitle(b)];
  return !NO_ADDRESS.test(b.site) || !left || !right || left === right;
}

// What the file would change; an empty column is missing information, not an order to erase.
function changes(existing: CsvItem, row: CsvItem): Changes {
  const changed: Changes = {};
  for (const field of SECRET_FIELDS) {
    const value = row[field];
    if (value && value !== existing[field]) changed[field] = value;
  }
  return changed;
}

function sameContent(existing: CsvItem, row: CsvItem): boolean {
  return sameKey(existing, row) && Object.keys(changes(existing, row)).length === 0;
}

function update(existing: CsvItem, row: CsvItem): boolean {
  const changed = changes(existing, row);
  const isDifferent = Object.keys(changed).length > 0;
  // Old deleted data lingering in the file is ignored; changed data restores the item.
  if (existing.deletedAt ? !isDifferent : !isDifferent && (existing.grouping || '') === (row.grouping || '')) return false;
  if (existing.password && changed.password) {
    // The replaced password stays recoverable from the item history.
    existing.history = [...(existing.history || []), { password: existing.password, timestamp: existing.updatedAt || new Date().toISOString() }];
  }
  Object.assign(existing, changed, { grouping: row.grouping || '', updatedAt: new Date().toISOString() });
  delete existing.deletedAt;
  return true;
}

export function mergeCsvItems(localVault: CsvItem[], importedItems: CsvItem[]): { merged: CsvItem[]; added: number; updated: number } {
  // Clone to avoid mutating the cached vault before it is saved.
  const vault = localVault.map(item => ({ ...item }));
  const added: CsvItem[] = [];
  const claimed = new Set<CsvItem>();
  let updated = 0;
  // A file never deletes: a tampered CSV marking rows "Deleted" must not erase the vault.
  const rows = importedItems.filter(row => row.grouping !== 'Deleted');

  // Rows the vault already has go first, so a row that changed cannot take over an item that belongs to another row.
  const changedRows = rows.filter(row => {
    const known = vault.find(item => sameContent(item, row));
    if (!known) return true;
    claimed.add(known);
    if (update(known, row)) updated++;
    return false;
  });
  for (const row of changedRows) {
    // Each item takes one row: LastPass allows many entries with the same name, and the last one used to replace the others.
    const free = vault.filter(item => !claimed.has(item) && sameKey(item, row));
    const match = free.find(item => !item.deletedAt && ownTitle(item) === ownTitle(row)) ?? free.find(item => !item.deletedAt) ?? free[0];
    if (match) {
      claimed.add(match);
      if (update(match, row)) updated++;
    } else if (!added.some(item => sameContent(item, row))) {
      added.push(row);
    }
  }
  return { merged: [...vault, ...added], added: added.length, updated };
}

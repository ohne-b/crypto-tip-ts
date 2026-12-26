import { COINS } from '../data/catalog';
import type { Wallet } from '../renderer/config';
import { prepareWallet, walletKey } from './wallet';

interface Review {
  wallets: Wallet[];
  errors: string[];
}

// Plain rows or spreadsheet columns. Never guess a network from an address or
// choose the first result of a fuzzy search when importing destinations.
export function reviewWalletList(text: string, existing: Wallet[]): Review {
  const fail = (message: string) => ({ wallets: [], errors: [message] });
  if (text.length > 65536) return fail('Paste a smaller list of up to 64 wallets.');
  const rows = text
    .split(/\r\n?|\n/)
    .map((line, i) => ({ line, number: i + 1 }))
    .filter(({ line }) => line.trim());
  const separator = rows[0]?.line.includes('\t') ? '\t' : ',';
  const columns = rows[0]?.line.split(separator).map((field) => field.trim().toLowerCase());
  if (
    columns &&
    columns.length >= 3 &&
    columns.every((name, i) => name === ['symbol', 'network', 'address', 'memo', 'color'][i])
  )
    rows.shift();
  if (!rows.length) return fail('Paste at least one wallet.');
  if (existing.length + rows.length > 64)
    return fail(`A project can have up to 64 wallets. You have room for ${64 - existing.length} more.`);

  const catalog = new Map(COINS.map((asset) => [walletKey(asset), asset]));
  const seen = new Map<string, number>();
  const wallets: Wallet[] = [];
  const errors: string[] = [];
  for (const { line, number } of rows) {
    try {
      const fields = line.split(separator);
      if (fields.length < 3 || fields.length > 5)
        throw Error('Use three to five columns. For a memo with commas, use tabs between columns.');
      if (fields.some((cell) => /^"|"$/.test(cell.trim())))
        throw Error('Use plain values without quotation marks.');
      const [symbol, network, address, memo, color] = fields;
      const key = walletKey({ symbol, network });
      const asset = catalog.get(key);
      if (!asset)
        throw Error('Check the symbol and network in the currency list. Add custom assets separately.');
      if (seen.has(key)) throw Error(`Same currency and network as line ${seen.get(key)}.`);
      const wallet = prepareWallet(
        { name: asset.name, symbol: asset.symbol, network: asset.network, address, memo, color },
        existing,
      );
      wallets.push(wallet);
      seen.set(key, number);
    } catch (error) {
      errors.push(`Line ${number} · ${error instanceof Error ? error.message : 'Check this wallet.'}`);
    }
  }
  return { wallets: errors.length ? [] : wallets, errors };
}

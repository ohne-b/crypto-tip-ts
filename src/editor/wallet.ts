import { isAddress, isText, validColor, type Wallet } from '../renderer/config';

export function walletKey(wallet: Pick<Wallet, 'symbol' | 'network'>) {
  return JSON.stringify([wallet.symbol.trim(), wallet.network.trim()]).toLowerCase();
}

/** Never abbreviate or silently truncate the destination on its way into a draft. */
export function prepareWallet(input: Wallet, others: Wallet[]): Wallet {
  const name = input.name.trim();
  const symbol = input.symbol.trim().toUpperCase();
  const network = input.network.trim();
  const address = input.address.trim();
  const memo = input.memo;
  const color = input.color?.trim();
  if (!isText(name) || !isText(symbol, 16) || !isText(network))
    throw Error('Check the currency name, symbol and network.');
  if (others.some((w) => walletKey(w) === walletKey({ symbol, network })))
    throw Error('This asset and network are already in your project.');
  if (!isAddress(address) || address.includes('-not-a-wallet-'))
    throw Error(
      'Enter one public address of up to 512 characters, without spaces, payment links or sample text.',
    );
  if (memo && !isText(memo, 128))
    throw Error('Use up to 128 characters on one line for the memo or destination tag.');
  if (color && !validColor(color)) throw Error('Use a six-digit hex color such as #2468F0.');
  return {
    name,
    symbol,
    network,
    address,
    ...(memo ? { memo } : {}),
    ...(color ? { color: color.toUpperCase() } : {}),
  };
}

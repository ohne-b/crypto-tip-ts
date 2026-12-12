import { type Asset, COINS } from '../data/catalog';
import {
  type Config,
  cat,
  clean,
  clipboard,
  coin,
  contrast,
  defaults,
  esc,
  icon,
  isAddress,
  isText,
  pack,
  patterns,
  qrSurface,
  ranges,
  shorten,
  stamp,
  theme,
  unpack,
  validColor,
} from '../renderer/config';
import { tipQR } from '../renderer/qr';
import { background, badge, qrFor, qrPreview, readmeSVG, scene } from '../renderer/scene';
import { register } from './button';

// The standalone build wraps this module so exports can carry only the chosen logos.
declare function installTipTS(assets: Asset[]): void;
register();
function websiteBundle(c: Config) {
  // Only include vetted local icon assets. Receiving addresses live in the HTML.
  const used = [...new Set(c.wallets.map((w) => w.symbol))].map((s) => cat.get(s)).filter(Boolean);
  return '(' + installTipTS.toString() + ')(' + JSON.stringify(used) + ');';
}
const api = Object.freeze({
  scene,
  readmeSVG,
  qrFor,
  qrPreview,
  qrSurface,
  qr: tipQR,
  shorten,
  websiteBundle,
  catalog: COINS,
  theme,
  icon,
  coin,
  background,
  patterns,
  badge,
  stamp,
  esc,
  clean,
  pack,
  unpack,
  clipboard,
  isAddress,
  isText,
  defaults,
  ranges,
  contrast,
  validColor,
});
Object.assign(window, { TipTS: api, Tipcard: (window as Window & { Tipcard?: unknown }).Tipcard ?? api });

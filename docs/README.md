# Using tip-ts

1. Choose a template. **View all** lets you try different currencies. Pick a
   design to keep your text and wallets, or use its arrow to open a separate
   draft with the template text.
2. Select **Add wallet** and search for the currency and network together,
   such as `USDC Base`. Your first wallet replaces the samples. In **Wallets**,
   select a row to check its details or choose **Make default**.
3. Edit the heading and description in **Content**. Switch the preview to
   **Button** to change the tip button's label, icon, size and color.
4. In **QR code**, choose **Test scan** or test every wallet. The editor
   decodes the rendered artwork locally and compares the full address.
5. Choose **Export** and expand the wallet summary to review what you will
   publish. **Opens first** sets the initial wallet. Check **Only export this
   wallet** to omit the others.

Use only **public receiving addresses**. Never enter private keys or recovery
phrases. The editor cannot verify ownership, the network or the receiving
account. Scan the result at its final size and compare the entire address
with your wallet. A QR code contains the address alone. Include a required
memo or destination tag separately.

## Put a card or button on a website

Choose **Export → Website**, then **Card** or **Tip button**. For a hosted
embed, open [the published editor](https://ohne-b.github.io/tip-ts/) or
enter `https://ohne-b.github.io/tip-ts/` in **Published editor URL**.
If you [host your own copy](CONTRIBUTING.md#publish), use its HTTPS address
including the project path.

- **HTML** — Paste the snippet where the card or button belongs. Your site
  must allow iframes from the editor host. Generate a fresh snippet for each
  button on the same page so its popover has a unique ID.
- **React** — Choose **Save JSX** for the hosted component or **Save standalone
  JSX** to include the artwork and runtime in the same file. Place the file
  beside the page that imports it. For the button, use React 19 or newer and
  replace `TipCard` with `TipButton` throughout the example.

```jsx
import TipCard from './TipCard.jsx';

export default function Support() {
  return <TipCard className="support" title="Support our work" />;
}
```

Both components accept `className` and `style` for the outer element and
`title` for the iframe. Set `label` on `TipButton` to change the button text.

**Save standalone HTML** creates a page you can open offline. The standalone
files run an inline script. If your site blocks inline scripts, use a hosted
embed. For an existing `<tip-ts>` or `<tip-button>` integration, expand
**Web component** and load the script once per page.

## Add a README badge

1. Choose **Export → README → Hosted badge**. Set **Click opens** to all
   wallets or one specific network.
2. Edit the label, message, colors, style and optional logo. **View on
   Shields.io** opens the actual [Shields badge](https://shields.io/badges/static-badge).
3. Confirm the published editor URL and choose **Open card** to check the
   destination. Select **Copy Markdown** and paste the line into your README.

The image URL contains your badge settings. The destination link includes a
snapshot of the selected public addresses and memos. Replace published links
and embeds after changing a wallet.

To keep the image in your repository, choose **Link → README badge** and
commit the downloaded SVG next to the README. For a full card, choose
**README → Card image**, save the SVG and paste its Markdown. Use **Stack all
wallets** to show every network. **Bundle** packages the selected files in a
ZIP, including all wallets in project order.

## Add several wallets at once

Choose **Add wallet → Paste list**. Paste plain comma-separated rows or
tab-separated spreadsheet columns. The optional fourth and fifth columns
hold the memo and a six-digit hex color. Use tabs if a memo contains commas.
Replace the examples below with your public addresses.

```csv
symbol,network,address,memo,color
BTC,Bitcoin,<address>,,#FFBC18
USDC,Base,<address>,000072,
```

Use symbols and networks from the currency list. Add custom assets separately.
Check every row in **Review wallets** before adding the group. One undo
removes the whole import.

## Save or reuse a design

Choose the project name to switch or duplicate drafts. **Restore points**
keeps up to ten named versions per project in this browser. Select a point
to check its wallets and restore it. Undo reverses a restore.

Use **Save JSON** before clearing browser data or switching domains. **Open
JSON** creates a separate project. Backups include public wallets and badge
settings. Restore points stay local. To share the design without text or
wallet details, choose **Save as template** and download it from **View all**.

On desktop, drag a corner to resize and hold Shift to keep proportions.
Press **F** for focus mode, **1** for actual size or **0** to fit. Use Ctrl
or Command with **K** to find a setting or export, **Z** to undo,
**Shift Z** to redo and **E** to export.

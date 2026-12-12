# Using tip-ts

1. Open **Design → View all** and try the currency icons below a template.
   Select the design to keep your current text and wallets, or use the arrow
   to open a separate draft with the template text.
2. Edit the heading and description in **Content**.
3. Choose **Add wallet** and search by currency and network together,
   such as `USDC Base`. Your first wallet replaces the samples.
4. Use the arrows in **Wallets** to put your default currency first.
   Choose **Export** when the preview looks right.

Use only a **public receiving address**. Never enter private keys or recovery
phrases. tip-ts checks the shape of the input. It cannot verify ownership,
the chain, a token contract or the receiving account.

## Where will it go?

| Destination | Choose in Export | What to do |
| --- | --- | --- |
| Website | Website → Card | Paste the HTML where the card should appear. |
| Navigation bar or article footer | Website → Tip button | The button opens the full card in a dialog. Edit its label in **Button → Content**. |
| GitHub README | README | Commit the SVG beside the README and paste the Markdown. Choose **Stack all wallets** for multiple currencies. |
| Small README link | Link → README badge | Commit `tip-badge.svg` and paste the Markdown. Clicking the badge opens the hosted card. |
| Social profile | Link → Share link | Copy the URL. It contains a snapshot of all public wallet details. |
| Print or image | QR code | Save an SVG or PNG. Display the currency, network and any memo alongside it. |

**Before publishing**, scan the QR at its final size and compare the entire
address with your wallet. Test each network separately. A QR contains the
address alone. Copy a required memo or destination tag separately. Shortening
the visible address leaves copied and scanned text intact.

## Website setup

The hosted snippet loads `tip-ts.js` from your published editor. Keep one
script tag per page. You can place several `<tip-ts>` or `<tip-button>`
elements anywhere in the page. A site builder must allow custom HTML and
scripts. If it only accepts links, use the share link.

For your own copy, choose **Self-hosted**, save the JS beside the HTML and
paste the snippet. The smaller download includes the selected logos. Export
again after adding currencies, or serve the full build of `tip-ts.js` for
several different projects. **Save standalone HTML** puts the entire card
or button in one file that also works offline.

Links and badges need the HTTPS URL of a published editor. A localhost URL
works on your computer only. Re-export snapshots when addresses change.

## Projects

Select the project name to rename, duplicate or switch projects. Changes save
in this browser on this site. Use **Save JSON** before clearing storage or
switching domains. **Open JSON** creates a separate project. Saved templates
contain appearance settings only.

Use Ctrl or Command with **K** to find a setting, **Z** to undo,
**Shift Z** to redo and **E** to export. Press **F** for focus mode and
**Esc** to return.

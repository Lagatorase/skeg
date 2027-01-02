# SKEG

Shows where your PayLah and digibank money went. Add your month-end PDFs, and every payment is sorted into your own categories, ready for Excel or Google Sheets. Use it alone, or share chosen costs with a partner or housemates.

**Open it: [skegapp.pages.dev](https://skegapp.pages.dev)** or [get the Windows app](https://github.com/Lagatorase/skeg/releases/latest)

![A month in SKEG with a total, a bar for each category and month by month spending](docs/pictures/overview.webp)

## What it does
- **Reads PDFs on your device.** PayLah statements and digibank Transaction History. Files are never uploaded.
- **Covers money out and money in.** Each has its own categories, totals, month by month chart and lines in the workbook, and you see what is left over.
- **Sorts into your categories.** Rename, add or remove any. Payments it doesn't know come up one at a time: tap a category and go on to the next. Shops, names and phone numbers are remembered on your device. Online shops ask each time, as one order can be a gift and the next one not.
- **Counts each dollar once.** PayLah top-ups appear in both apps, so they're left out of the total. If a PayLah statement is missing, it tells you.
- **Goes to Excel or Google Sheets.** One workbook for every month, with formulas that follow your changes. Or copy and paste into a sheet you already have.
- **Works for two or more.** Share a category or a single payment with an invite link. Everyone sees changes live, and who owes whom. Shared income stays with the person who got it unless they split it.

| Sorting | Shared | On a phone |
|---|---|---|
| ![One payment with a coloured button for each category](docs/pictures/sort.webp) | ![Two people's shared costs and balance](docs/pictures/shared.webp) | ![The same month on a phone](docs/pictures/overview-phone.webp) |

Everything in the pictures is made up.

## How it reads the files
PayLah statements hold real text. SKEG adds up the rows and compares them with the closing balance.

digibank's Transaction History is a set of pictures, so the words come from [Tesseract](https://github.com/naptha/tesseract.js) running in the browser. Amounts it isn't sure of are read a second time at a larger size, and marked for you if they still don't agree.

Tested on two real files of each kind: 421 payments. Both PayLah files matched their closing balance exactly. digibank files have no running balance to check against, so look over anything that seems off.

## How sharing stays private
The invite link holds a random key after the `#`, a part browsers don't send to servers. Records are encrypted on your device with AES-GCM before they leave. The server stores them, passes on changes, and can't read them. It can see how many there are and when they change. Anyone with the link can read and change the space. More in [Privacy](https://skegapp.pages.dev/privacy.html).

## Limits
- Only PayLah statements and digibank Transaction History. Monthly consolidated bank statements and other banks aren't supported.
- Payments live in one browser. Use Data, Save a backup to move them. The backup file isn't locked.
- "Equally" means between everyone in the space now, so a new person changes older balances too. Use percentages to avoid that.
- The Windows app isn't signed, so Windows may warn you the first time.
- It tracks spending. It doesn't move money or give financial advice.

## Run it yourself
Needs Node 22 or later.
```
npm install
npm run setup     # copies the text recognition files
npm run dev       # http://localhost:8799
npm test
npm run windows   # builds windows/out/SKEG.exe, needs the .NET 10 SDK
```
With the local server running, `node tests/space.mjs` tests sharing between three people and `node tests/look.mjs` checks every screen at five sizes. The plan is in [docs/design.md](docs/design.md).

## Credits
The layout follows [Mercury](https://mercury.com)'s dashboard, and the sorting page is laid out like a [Kahoot](https://kahoot.com) question. Text recognition by Tesseract.js, PDF reading by PDF.js, both Apache 2.0. Font: Hanken Grotesk, OFL. Built with Preact and fflate, MIT.

Not made by or connected to DBS or POSB. PayLah! and digibank are their trademarks. Code is MIT licensed.

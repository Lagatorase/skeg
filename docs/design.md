# SKEG design

Written before the build, 1 Jan 2027. The name is a working name and lives in `src/name.js`.

## What it is for
People in Singapore who pay with PayLah and digibank and want to know where the month went, alone or with a partner, without handing their bank files to anyone.
They come to: add this month's files, fix a few categories, take the result to Excel or Google Sheets. The first screen must show what was spent and on what.

## Goals
- Read PayLah statements and digibank transaction history PDFs on the device.
- Sort spending into categories the user makes, and remember every correction.
- One workbook for all months with live formulas, for Excel and Google Sheets, plus copy and paste.
- A live shared space: each person shares only what they choose, with a simple who-owes-whom.
- The same app on phone, PC browser and Windows.

## Not doing
Bank logins, moving money, investment advice, budgets, receipts, other banks.

## It has failed if
- A bank file, or anything not shared, leaves the device.
- A total is wrong without saying so.

## What the real files showed (tested on 4 of them, masked)
| File | Made of | Check |
|---|---|---|
| PayLah statement | Real text. Rows have no year | Opening + rows = closing balance, exact on both |
| digibank transaction history | One picture per page, needs text recognition | Read twice where unsure. 212 of 215 amounts agreed, the other 3 lost their decimal point |

- PayLah statement dates depend on the wallet number, so months are worked out from each payment's date.
- Top-ups appear in both files. They are never spending. If the PayLah file for those days is missing, the app says so.

## Approaches considered
1. **One web app, wrapped for Windows (chosen).** One set of code for all three. The window loads its own copy of the files, so it works offline.
2. Separate native Windows app. Nicer integration, but two readers to keep correct.
3. Read files on a server. Easier recognition, but it breaks the main promise.

## Structure
| Folder | Job |
|---|---|
| `src/read` | PDF to rows. No knowledge of categories |
| `src/money` | Rows to categories, totals, matching. Plain functions, no screen, no storage |
| `src/excel` | Totals to a workbook or a paste |
| `src/share` | Scrambling, syncing, balances |
| `src/ui` | Screens |
| `worker` | Stores scrambled records and passes them on. Cannot read them |
| `windows` | WebView2 window |

Money is whole cents everywhere.

## Sharing
- The invite link holds a random space id and a random key after the `#`, which browsers never send to a server.
- Records are encrypted with AES-GCM on the device. The server gets a separate pass derived from the key, and stores only its hash.
- The server can see: that a space exists, how many records, their sizes and times, and IP addresses in passing. It can't see names, shops, amounts or categories.
- Anyone with the link can read and change the space. Lost link on every device means lost space.
- A space nobody opens for 12 months is deleted.

## Logo
A perched bird with two lines cut out for its folded wing, in flat gold. Picked by Lucas from six. The smallest Windows icons leave the lines out.

## Money in
Online shops such as Shopee are asked about one payment at a time, with Gifts and the usual category first. The answer is saved on that payment and never remembered for the shop. The list of shops can be changed under Categories. Data saved before this keeps every choice made by hand.

Money in works like money out: its own categories and words, the same sort questions, totals, chart, Excel lines and sharing. Three choices of its own:
- Money in that nothing matches waits in Sort. It never lowers spending unless the person says it is someone paying them back.
- Shared income belongs to whoever got it until they split it. Otherwise sharing a salary would make its owner owe half of it.
- Data saved before this gets the new categories once. Old choices stay.

## Sorting
Unknown payments come up as questions, laid out like Kahoot: details on top, a coloured tile per category below. One tap files every payment from that place and moves on. Undo, skip, one payment only, new category and number keys are there for the exceptions. Transfers that show only a phone number are remembered by the number.

## Look
Follows **mercury.com** and its demo dashboard: side menu 218 px, 28 px page title, filter pills, a totals strip, then a plain table with 50 px rows and hairlines. It won because its transactions page does our job, it works with no photos, and it reads as a serious money product. Others: Lunch Money (mascot), Copilot (phone first, needs glossy phone pictures), Monarch (photos), Splitwise (pattern art), Wise (3D art).
Ours differs in colour, font and wording. On phones the table becomes two-line rows and the menu moves to the bottom, because Mercury's own table scrolls sideways there.

## The first name
The app was called Tallion until 2 January 2027. Browsers keep saved payments per address, so `old-address/` stays online at tallion.pages.dev and hands them to the new site from tab to tab. The shared spaces Worker, the storage name and the Windows data folder keep the old name, because renaming them would leave saved data behind.

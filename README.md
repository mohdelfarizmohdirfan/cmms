# 10Star Cinemas – Projector & Booth CMMS

A maintenance portal for projectors and media servers across all 10Star branches.
The web page is hosted on GitHub Pages. All data lives in a private Google Sheet
and is read and written through a Google Apps Script web app.

**This repository contains no business data.** Serial numbers, contacts and
maintenance records are stored only in the Google Sheet and are loaded after
the access key is entered.

## How it works

```
Phone / PC  ->  index.html (GitHub Pages)  ->  Apps Script Web App  ->  Google Sheet
```

- Staff open the GitHub Pages link and log maintenance records.
- Records are saved to the Google Sheet and appear for all branches.
- The page refreshes from the sheet every 60 seconds (or press **Sync Now**).
- If a branch loses internet, entries are kept on that device and sent automatically when it reconnects.

## Files

| File | Purpose |
|------|---------|
| `index.html` | The portal (upload this to GitHub). Renamed from `CMMS_GitHubPages.html`. |
| `Code_GitHubPages_API.gs` | Apps Script code that connects the page to the sheet. Paste into Apps Script, then deploy a new version. |
| `10Star_CMMS_Database.xlsx` | Starting data. Import into Google Sheets. Keep it off GitHub. |

## Setup

### 1. Create the Google Sheet
1. Open Google Sheets and choose **File > Import > Upload** the `.xlsx` file.
2. Choose **Create new spreadsheet**.
3. The tabs must be named `Branches`, `Screens`, `Logs` and `Transfers`. Do not rename, reorder or delete columns in row 1.

### 2. Add the Apps Script
1. In the sheet, open **Extensions > Apps Script**.
2. Delete the default code and paste in `Code_GitHubPages_API.gs`.
3. Change `ACCESS_KEY` from `CHANGE-ME` to your own secret word.
4. Click **Deploy > New deployment > Web app**.
   - Execute as: **Me**
   - Who has access: **Anyone**
5. Authorize when asked, then copy the Web app URL (ends with `/exec`).

### 3. Publish the page on GitHub Pages
1. Create a new **Public** repository, for example `10star-cmms`.
2. Upload `index.html` (renamed from `CMMS_GitHubPages.html`) and commit.
3. Go to **Settings > Pages**. Set Source to **Deploy from a branch**, branch **main**, folder **/ (root)**, then Save.
4. After a minute or two the link appears: `https://<your-username>.github.io/10star-cmms/`

### 4. Connect each device
1. Open the GitHub Pages link.
2. Click **Set Sheet Link**.
3. Paste the Apps Script URL, then enter the secret word.
4. The badge should turn green and say **Synced with Google Sheets**.

This is needed once per phone or PC. The browser remembers it afterwards.

## Daily use

| Tab | What it does |
|-----|--------------|
| 1. Fleet Overview | Branch cards, lamp alerts (85%+ of rated life), missing serial numbers |
| 2. Projector & IMB Registry | Searchable list of every screen, with Log PM and Edit S/N buttons |
| 3. Log Booth Maintenance | Form for service records. A *Lamp Replacement* resets runtime hours to 0 |
| 3b. Parts Swapping (category in the form) | Exchange a projector, media server or lamp hours between two halls. The registry updates for both halls automatically |
| 4. Service History | All submitted records, with CSV download |
| 5. Studio KDM Export & Transfers | Download a branch KDM sheet, update the KDM email, view asset transfers |

## Things to know

- **Update delay:** a change from one branch can take up to 60 seconds to show on another. Press **Sync Now** to refresh immediately.
- **Same item, same moment:** if two people edit the same projector at nearly the same time, the later edit wins. Log rows are always kept.
- **Parts Swapping** moves the equipment details between the two halls in the `Screens` tab, adds a log row for each hall, and adds two rows to the `Transfers` tab (projector and server swaps). Each hall keeps its own seats, branch and notes.
- **Transfers** can also be edited by hand in the `Transfers` tab of the sheet.
- **Runtime hours and lamp ratings** came from the original portal file, not from the May 2026 server details Excel.
- **Backups:** make a copy of the Google Sheet now and then. Use **File > Version history** to undo mistakes.

## Updating

- **Page changes:** upload a new `index.html` to the repository and commit. The site updates in 1–2 minutes.
- **Script changes:** edit the code in Apps Script, then **Deploy > Manage deployments > Edit > New version > Deploy**. The URL stays the same.
- **Changing the secret word:** edit `ACCESS_KEY`, deploy a new version, then re-enter the word with **Set Sheet Link** on each device.

## Troubleshooting

| Message | What to do |
|---------|-----------|
| `No data loaded yet` | Click **Set Sheet Link** and enter the URL and secret word. |
| `Sheet error: Unauthorized` | The secret word is wrong, or `ACCESS_KEY` is still `CHANGE-ME`. |
| `Sheet error: Missing sheet tab` | A tab was renamed or deleted. Restore the names `Branches`, `Screens`, `Logs`, `Transfers`. |
| `Sheet is empty - import the xlsx first` | The `Screens` tab has no rows. Re-import the data. |
| `Offline - N change(s) waiting to sync` | No internet. Entries are saved on the device and send when it reconnects. |
| Page works but changes do not reach the sheet | After editing the script, deploy a **new version** of the web app. |

## Security notes

- Anyone with the page link can open the page, but without the secret word they see no data.
- Anyone who knows the secret word can read and edit records. Share it only with staff who need it.
- Do not upload the `.xlsx` or any exported data to this repository.

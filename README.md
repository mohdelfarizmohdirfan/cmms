# 10Star Cinemas – Projector & Booth CMMS

**Portal:** https://10starcinemas.github.io/cmms/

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
- The page refreshes from the sheet every 60 seconds (or press **Sync now**).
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
3. The tabs must be named `Branches`, `Screens`, `Logs` and `Movements`. Do not rename, reorder or delete columns in row 1.

**Upgrading from the earlier version (with a `Transfers` tab):** you do not need to re-import. Paste the new script and deploy a new version. The first time the portal loads, the script creates the `Movements` tab and copies the old `Transfers` rows into it (the old tab is left untouched and can be deleted later).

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
4. After a minute or two the link appears: `https://<owner>.github.io/<repository>/`

### 4. Connect each device
1. Open the GitHub Pages link.
2. Click **Set sheet link**.
3. Paste the Apps Script URL, then enter the secret word.
4. The badge should turn green and say **Synced with Google Sheets**.

This is needed once per phone or PC. The browser remembers it afterwards.

## Daily use

| Tab | What it does |
|-----|--------------|
| 1. Fleet Overview | Branch cards, lamp alerts (85%+ of rated life), missing serial numbers |
| 2. Projector & IMB Registry | Searchable list of every screen, with Log PM, Edit S/N and **Edit details** buttons, plus **+ Add screen** (see below) |
| 3. Log Booth Maintenance | Form for service records. A *Lamp Replacement* resets runtime hours to 0 |
| 3b. Parts Swapping (category in the form) | Exchange a projector, media server or lamp hours between two halls. The registry updates for both halls automatically |
| 4. Service History | All submitted records, with CSV download |
| 5. Studio KDM Export | Download a branch KDM sheet and update the branch KDM email |
| 6. Asset Movement | Record and list every projector / media server movement between halls, branches, storage and vendors (see below) |

## Editing the fleet (tab 2)

You do not need to open the Google Sheet to change the `Screens` tab.

- **Edit details** (on each row): change seats, ratio, install date, status, notes, and the projector and media server make, model, serial, firmware, light source, rated hours and runtime hours. Only the fields you change are saved.
- **+ Add screen**: pick the branch and screen number (the next free number is suggested). The hall, projector and server IDs are created automatically, for example `BKT-H06`, `PRJ-BKT-H06`, `SRV-BKT-H06`.
- Branch, screen number and IDs can not be changed after a screen is created, because service history and movements are linked to them.
- Screens can not be deleted from the portal. To retire a hall, set its status to *Down / Awaiting Parts* and add a note, or delete the row in the sheet by hand if you are sure.
- To exchange units between halls use **Asset Movement**, and for a lamp change or service use **Log Booth Maintenance**, so the history is kept.

## Asset Movement (tab 6)

Use it to track where each projector and media server has been. Pick a movement type:

| Type | Use it when | Registry |
|------|-------------|----------|
| Exchange between two halls | Two halls swap a projector or server (same or different branch) | Both halls updated |
| Install / replace unit in a hall | A new, spare or repaired unit goes into a hall; the old unit goes to storage, a vendor, repair or scrap | The hall takes the new unit's details |
| Move out / between places | A unit leaves a hall (for repair, loan, storage) or moves between storage rooms, vendors or branches | Log only. Optionally marks the hall *Down / Awaiting Parts* |

- Every record shows the from/to branch and is flagged **Inter-branch** when the two branches differ.
- Search by serial number (or click a serial in the list) to see the full history of one unit.
- Filter by branch, movement type or *Inter-branch only*, and download the list as CSV.
- If a returning unit has the same serial number as the one already in the hall, only the "install" record is added.
- Records are saved in the `Movements` tab. Old records have no date, and a branch is only filled in when the place name starts with a branch code.

## Things to know

- **Update delay:** a change from one branch can take up to 60 seconds to show on another. Press **Sync now** to refresh immediately.
- **Same item, same moment:** if two people edit the same projector at nearly the same time, the later edit wins. Log rows are always kept.
- **Parts Swapping** (maintenance form) moves the equipment details between the two halls in the `Screens` tab, adds a log row for each hall, and adds two rows to the `Movements` tab (projector and server swaps). Each hall keeps its own seats, branch and notes.
- **Runtime hours and lamp ratings** came from the original portal file, not from the May 2026 server details Excel.
- **Backups:** make a copy of the Google Sheet now and then. Use **File > Version history** to undo mistakes.

## Updating

- **Page changes:** upload a new `index.html` to the repository and commit. The site updates in 1–2 minutes.
- **Script changes:** edit the code in Apps Script, then **Deploy > Manage deployments > Edit > New version > Deploy**. The URL stays the same.
- **Changing the secret word:** edit `ACCESS_KEY`, deploy a new version, then re-enter the word with **Set sheet link** on each device.

## Troubleshooting

| Message | What to do |
|---------|-----------|
| `No data loaded yet` | Click **Set sheet link** and enter the URL and secret word. |
| `Sheet error: Unauthorized` | The secret word is wrong, or `ACCESS_KEY` is still `CHANGE-ME`. |
| `Sheet error: Missing sheet tab` | A tab was renamed or deleted. Restore the names `Branches`, `Screens`, `Logs` (the `Movements` tab is created automatically if it is missing). |
| `Sheet is empty - import the xlsx first` | The `Screens` tab has no rows. Re-import the data. |
| `Offline - N change(s) waiting to sync` | No internet. Entries are saved on the device and send when it reconnects. |
| Page works but changes do not reach the sheet | After editing the script, deploy a **new version** of the web app. |

## Security notes

- Anyone with the page link can open the page, but without the secret word they see no data.
- Anyone who knows the secret word can read and edit records. Share it only with staff who need it.
- Do not upload the `.xlsx` or any exported data to this repository.

## Monthly lamp hours reminder

During the first 7 days of every month, Fleet Overview shows a reminder with the number of screens that still need this month's lamp hours.

1. Click **Update lamp hours**.
2. Type your name, then enter the current runtime hours from each projector. Leave a box empty to skip that screen.
3. Click **Save lamp hours**.

Each screen gets one history record (category "Lamp Hours Update") and its runtime hours are updated in the sheet. A screen counts as done once it has any maintenance record dated this month, so a service log or lamp change also clears it. The reminder is worked out from the shared sheet, so it is the same for every branch and disappears when all screens are done. No Apps Script change is needed.

## Preventive maintenance due dates

The registry has a **Last PM / next due** column. The last PM is the most recent "Preventive (Routine PM)" record for that projector, and the next one is due 90 days later. A screen past its due date shows an "Overdue" badge, appears in the Priority Watchlist, and can be listed with the **PM overdue** status filter. A screen with no PM record is shown as "No PM on record" and is not flagged. The 90 days is `PM_INTERVAL_DAYS` near the top of the script in `index.html`. No sheet change is needed, because the dates come from the maintenance records.

## On a phone

The registry and the watchlist show one card per screen, with the hall name, status and buttons. The browser remembers the last branch chosen in the registry, so that branch's projectors are listed first in the maintenance form. It also remembers the name typed in Performed By and Updated by.

On a phone the sections are in a bar at the bottom of the screen: Overview, Registry, Log service, History and More. **More** opens Studio KDM export, Asset movement and Problem tickets. The red number on Overview is how many screens are down. The red number on More is how many problem tickets are not solved.

## Problem tickets (tab 7)

Staff tap **Report a problem** in the header, fill in the form and tap **Send report**. The ticket is saved in the `Tickets` tab (created on the first report) and emailed to the manager. "Show stopped" also marks the screen as down.

The report needs an internet connection and is not kept for later. If it does not go through, the form says so and keeps what was typed. If the ticket is saved but the email fails, staff are told to phone, and the ticket shows "Email not sent".

In tab 7 a ticket can be moved between Open, In progress and Solved. When a ticket is solved and the hall is still marked as down, the portal asks whether to mark it Active. Anyone with the access key can change a ticket.

### Turning on the emails

1. In Apps Script, copy your current `ACCESS_KEY` somewhere safe, then replace all the code with `Code_GitHubPages_API.gs`.
2. Put your key back in `ACCESS_KEY` and your email address in `ALERT_EMAIL`. Save.
3. Choose `testTicketEmail` in the function list at the top, click **Run**, and approve the permission to send email.
4. Check that the test email arrived. Look in Junk too, and mark it as not junk.
5. **Deploy > Manage deployments > Edit > New version > Deploy**. The URL stays the same.

Never put your real key or email address in the copy on GitHub, because the repository is public. Google limits how many emails a script can send each day.

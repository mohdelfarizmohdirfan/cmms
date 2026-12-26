# 10Star Cinemas – Projector & Booth CMMS

**Portal:** https://10starcinemas.github.io/cmms/

A maintenance portal for projectors and media servers across all 10Star branches.
The web page is hosted on GitHub Pages. All data lives in a private Google Sheet
and is read and written through a Google Apps Script web app.

**This repository contains no business data.** Serial numbers, contacts and
maintenance records are stored only in the Google Sheet and are loaded after
the user signs in.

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
3. Type a password for the IT Administrator role in `ADMIN_PASSWORD` (at least 8 characters) and your email address in `ALERT_EMAIL`. Save.
4. Click **Deploy > New deployment > Web app**.
   - Execute as: **Me**
   - Who has access: **Anyone**
5. Authorize when asked, then copy the Web app URL (ends with `/exec`).

### 3. Publish the page on GitHub Pages
1. Create a new **Public** repository, for example `10star-cmms`.
2. Upload `index.html` (renamed from `CMMS_GitHubPages.html`) and commit.
3. Go to **Settings > Pages**. Set Source to **Deploy from a branch**, branch **main**, folder **/ (root)**, then Save.
4. After a minute or two the link appears: `https://<owner>.github.io/<repository>/`

### 4. Set up each device
1. Open the portal. The first time, it asks for the **system link**: paste the Apps Script URL. This is needed once per phone or PC.
2. Choose your role. Only IT Administrator asks for a password.

## Logins and roles

| | Cinema Manager | IT Administrator |
|---|---|---|
| 1. Fleet Overview | Yes, including Mark Active and lamp hours | Yes |
| 2. Registry | View only | View, add and edit |
| 3. Log Booth Maintenance | Yes, including serial numbers and Parts Swapping | Yes |
| 4. Service History | Yes | Yes |
| 5. Studio KDM Export | No | Yes |
| 6. Asset Movement | No | Yes |
| 7. Tickets | Send and view | Send, view and change status |
| Password | Not needed | Needed |
| Stays signed in for | 30 days | 12 hours |

The Apps Script checks the role on every request. Managers are never sent KDM emails, branch contacts or movements.

**Changing the IT password:** edit `ADMIN_PASSWORD` in the Apps Script, save, and deploy a new version. This signs out every IT Administrator.

Five wrong passwords lock new IT sign-ins for 15 minutes. Signing in needs the internet, but a signed-in device keeps working offline. To change role, tap the role name in the header, then **Sign out or change role**.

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
- **After pasting a new script:** put your own values back in `ADMIN_PASSWORD` and `ALERT_EMAIL`.

## Troubleshooting

| Message | What to do |
|---------|-----------|
| `No data loaded yet` | Click **Sync now**. |
| `The Apps Script has not been updated for this login yet` | Paste the new script and deploy a **new version**. |
| `Too many wrong passwords` | Wait 15 minutes, then try again. |
| `Set ADMIN_PASSWORD in the Apps Script first` | `ADMIN_PASSWORD` is empty or too short. Set it and deploy a new version. |
| `Sheet error: Missing sheet tab` | A tab was renamed or deleted. Restore the names `Branches`, `Screens`, `Logs` (the `Movements` tab is created automatically if it is missing). |
| `Sheet is empty - import the xlsx first` | The `Screens` tab has no rows. Re-import the data. |
| `Offline - N change(s) waiting to sync` | No internet. Entries are saved on the device and send when it reconnects. |
| Page works but changes do not reach the sheet | After editing the script, deploy a **new version** of the web app. |

## Security notes

- Without the system link, the page shows no data. **Anyone who has the system link can enter as Cinema Manager without a password**, so send it only to staff and never post it publicly.
- Anyone who can open the Google Sheet or the Apps Script can see everything, including the IT password. Share them only with IT.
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

In tab 7 a ticket can be moved between Open, In progress and Solved. When a ticket is solved and the hall is still marked as down, the portal asks whether to mark it Active. Only an IT Administrator can change a ticket.

### Turning on the emails

1. In Apps Script, type your address in `ALERT_EMAIL`. Save.
2. Choose `testTicketEmail` in the function list, click **Run**, and approve the permission to send email.
3. Check that the test email arrived. Look in Junk too, and mark it as not junk.
4. **Deploy > Manage deployments > Edit > New version > Deploy**. The URL stays the same.

Never put your real password or email address in the copy on GitHub, because the repository is public. Google limits how many emails a script can send each day.

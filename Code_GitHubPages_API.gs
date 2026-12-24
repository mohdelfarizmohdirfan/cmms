/**
 * 10Star CMMS - Google Sheets API (Apps Script Web App) - for the GitHub Pages version
 * Sheets required (row 1 = headers): Branches, Screens, Logs, Transfers
 * Set ACCESS_KEY to a secret word; the same word is entered in the portal ("Set Sheet Link").
 *
 * Actions: addLog, updateScreen, updateBranch, swap (Parts Swapping between two halls)
 */
const ACCESS_KEY = 'CHANGE-ME';

const SCREEN_EDITABLE = ['prjSerial', 'prjFw', 'srvSerial', 'srvFw', 'status', 'runtimeHrs', 'notes'];
const BRANCH_EDITABLE = ['kdmEmail', 'contact', 'phone', 'email'];

// Columns of the Screens tab that move between two halls in a Parts Swap
const SWAP_FIELDS = {
  projector: ['prjMake', 'prjModel', 'prjSerial', 'prjFw', 'lightType', 'ratedHrs', 'runtimeHrs'],
  server: ['srvMake', 'srvModel', 'srvSerial', 'srvFw'],
  lamp: ['runtimeHrs']
};

function doGet(e) {
  if (!authOk_((e.parameter || {}).key)) return json_({ ok: false, error: 'Unauthorized' });
  return json_({
    ok: true,
    branches: read_('Branches'),
    screens: read_('Screens'),
    logs: read_('Logs').reverse(), // newest first
    transfers: read_('Transfers')
  });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const body = JSON.parse(e.postData.contents);
    if (!authOk_(body.key)) return json_({ ok: false, error: 'Unauthorized' });
    const d = body.data || {};
    if (body.action === 'addLog') return json_(addLog_(d));
    if (body.action === 'updateScreen') return json_(updateRow_('Screens', 'prjId', d.prjId, d.fields, SCREEN_EDITABLE));
    if (body.action === 'updateBranch') return json_(updateRow_('Branches', 'code', d.code, d.fields, BRANCH_EDITABLE));
    if (body.action === 'swap') return json_(swap_(d));
    return json_({ ok: false, error: 'Unknown action' });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function addLog_(d) {
  const id = appendLog_(d.log || {});
  updateRow_('Screens', 'prjId', d.prjId, { runtimeHrs: d.runtimeHrs, status: d.status, prjFw: d.prjFw }, SCREEN_EDITABLE);
  return { ok: true, id: id };
}

// Adds one row to the Logs tab and returns its new ID
function appendLog_(l) {
  const sh = sheet_('Logs');
  const headers = headers_(sh);
  const year = new Date().getFullYear();
  const id = 'MNT-' + year + '-' + String(Math.max(sh.getLastRow(), 1)).padStart(4, '0');
  const rec = {
    id: id, date: l.date, prjId: l.prjId, hallId: l.hallId, model: l.model, cat: l.cat,
    hours: Number(l.hours), fl: l.fl, temp: l.temp, cost: Number(l.cost || 0), tech: l.tech,
    notes: l.notes, checklist: (l.checklist || []).join(' | '),
    loggedAt: Utilities.formatDate(new Date(), 'Asia/Kuala_Lumpur', 'yyyy-MM-dd HH:mm:ss')
  };
  const row = headers.map(function (h) { return rec[h] === undefined ? '' : rec[h]; });
  sh.getRange(sh.getLastRow() + 1, 1, 1, headers.length).setNumberFormat('@').setValues([row]);
  const last = sh.getLastRow();
  ['hours', 'cost'].forEach(function (h) {
    sh.getRange(last, headers.indexOf(h) + 1).setNumberFormat('0.##').setValue(rec[h]);
  });
  return id;
}

// Parts Swapping: exchange equipment between two halls in the Screens tab,
// add one log row per hall, and record the movement in the Transfers tab.
function swap_(d) {
  const fields = SWAP_FIELDS[d.group];
  if (!fields) return { ok: false, error: 'Unknown swap type: ' + d.group };
  if (!d.a || !d.b || d.a === d.b) return { ok: false, error: 'Two different halls are required' };

  const sh = sheet_('Screens');
  const headers = headers_(sh);
  const values = sh.getDataRange().getValues();
  const col = function (h) { return headers.indexOf(h); };
  const keyIdx = col('prjId');
  let ra = -1, rb = -1;
  for (let r = 1; r < values.length; r++) {
    if (String(values[r][keyIdx]) === String(d.a)) ra = r;
    if (String(values[r][keyIdx]) === String(d.b)) rb = r;
  }
  if (ra < 0) return { ok: false, error: 'prjId not found: ' + d.a };
  if (rb < 0) return { ok: false, error: 'prjId not found: ' + d.b };

  // hours reading taken at hall A before the exchange
  if (d.hoursA !== undefined && d.hoursA !== null && d.hoursA !== '') values[ra][col('runtimeHrs')] = Number(d.hoursA);
  const A0 = values[ra].slice(), B0 = values[rb].slice();

  fields.forEach(function (f) {
    const c = col(f);
    if (c < 0) return;
    const t = values[ra][c];
    values[ra][c] = values[rb][c];
    values[rb][c] = t;
  });
  if (d.statusA && col('status') >= 0) values[ra][col('status')] = d.statusA;

  const cols = fields.concat(['runtimeHrs', 'status']).filter(function (f, i, arr) { return arr.indexOf(f) === i; });
  [ra, rb].forEach(function (r) {
    cols.forEach(function (f) {
      const c = col(f);
      if (c >= 0) sh.getRange(r + 1, c + 1).setValue(values[r][c]);
    });
  });

  const ids = (d.logs || []).map(function (l) { return appendLog_(l); });

  if (d.group === 'projector' || d.group === 'server') {
    const label = d.group === 'projector' ? 'Projector' : 'Media server';
    const desc = function (row) {
      return d.group === 'projector'
        ? row[col('prjMake')] + ' ' + row[col('prjModel')] + ' S/N ' + row[col('prjSerial')]
        : row[col('srvMake')] + ' ' + row[col('srvModel')] + ' S/N ' + row[col('srvSerial')];
    };
    const note = 'Parts swap ' + (d.date || '') + ' | ' + (d.tech || '');
    appendTransfer_(label + ' ' + desc(A0), A0[col('hallId')], B0[col('hallId')], note);
    appendTransfer_(label + ' ' + desc(B0), B0[col('hallId')], A0[col('hallId')], note);
  }
  return { ok: true, ids: ids };
}

function appendTransfer_(asset, from, to, notes) {
  const sh = sheet_('Transfers');
  const headers = headers_(sh);
  const id = 'TRF-' + String(Math.max(sh.getLastRow(), 1)).padStart(3, '0');
  const rec = { id: id, asset: asset, from: from, to: to, notes: notes };
  const row = headers.map(function (h) { return rec[h] === undefined ? '' : rec[h]; });
  sh.getRange(sh.getLastRow() + 1, 1, 1, headers.length).setNumberFormat('@').setValues([row]);
}

function updateRow_(name, keyCol, keyVal, fields, allowed) {
  const sh = sheet_(name);
  const headers = headers_(sh);
  const keyIdx = headers.indexOf(keyCol);
  const values = sh.getDataRange().getValues();
  for (let r = 1; r < values.length; r++) {
    if (String(values[r][keyIdx]) === String(keyVal)) {
      Object.keys(fields || {}).forEach(function (k) {
        const c = headers.indexOf(k);
        if (c >= 0 && allowed.indexOf(k) >= 0 && fields[k] !== undefined && fields[k] !== null) {
          sh.getRange(r + 1, c + 1).setValue(fields[k]);
        }
      });
      return { ok: true };
    }
  }
  return { ok: false, error: keyCol + ' not found: ' + keyVal };
}

function read_(name) {
  const sh = sheet_(name);
  const values = sh.getDataRange().getValues();
  if (values.length < 2) return [];
  const headers = values[0];
  return values.slice(1)
    .filter(function (r) { return String(r[0]) !== ''; })
    .map(function (r) {
      const o = {};
      headers.forEach(function (h, i) {
        let v = r[i];
        if (v instanceof Date) v = Utilities.formatDate(v, 'Asia/Kuala_Lumpur', 'yyyy-MM-dd');
        o[h] = v;
      });
      return o;
    });
}

function sheet_(name) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sh) throw new Error('Missing sheet tab: ' + name);
  return sh;
}
function headers_(sh) { return sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0]; }
function authOk_(key) { return ACCESS_KEY === 'CHANGE-ME' ? false : String(key || '') === ACCESS_KEY; }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

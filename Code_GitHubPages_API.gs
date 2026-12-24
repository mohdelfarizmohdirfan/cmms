/**
 * 10Star CMMS - Google Sheets API (Apps Script Web App) - for the GitHub Pages version
 * Sheets required (row 1 = headers): Branches, Screens, Logs, Movements
 * (The Movements tab is created automatically on first use; rows from an old Transfers tab are copied into it once.)
 * Set ACCESS_KEY to a secret word; the same word is entered in the portal ("Set Sheet Link").
 *
 * Actions: addLog, updateScreen, updateBranch, swap (exchange between two halls),
 *          install (new/spare unit installed in a hall), move (unit leaves a hall / moves between places)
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
    movements: (movementSheet_(), read_('Movements'))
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
    if (body.action === 'install') return json_(install_(d));
    if (body.action === 'move') return json_(move_(d));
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
    const unit = function (row) {
      return d.group === 'projector'
        ? { make: row[col('prjMake')], model: row[col('prjModel')], serial: row[col('prjSerial')] }
        : { make: row[col('srvMake')], model: row[col('srvModel')], serial: row[col('srvSerial')] };
    };
    const base = {
      date: d.date, assetType: d.group === 'projector' ? 'Projector' : 'Media server',
      moveType: 'Exchange between halls', reason: d.reason || 'Parts swap', tech: d.tech, notes: d.moveNotes || ''
    };
    appendMovement_(Object.assign({}, base, unit(A0), {
      fromBranch: A0[col('branch')], fromLocation: A0[col('hallId')],
      toBranch: B0[col('branch')], toLocation: B0[col('hallId')]
    }));
    appendMovement_(Object.assign({}, base, unit(B0), {
      fromBranch: B0[col('branch')], fromLocation: B0[col('hallId')],
      toBranch: A0[col('branch')], toLocation: A0[col('hallId')]
    }));
  }
  return { ok: true, ids: ids };
}

// ---------- Movements ----------
const MOVEMENT_HEADERS = ['id', 'date', 'assetType', 'make', 'model', 'serial', 'fromBranch', 'fromLocation',
  'toBranch', 'toLocation', 'moveType', 'reason', 'tech', 'notes', 'loggedAt'];

const INSTALL_FIELDS = {
  projector: { make: 'prjMake', model: 'prjModel', serial: 'prjSerial', fw: 'prjFw', lightType: 'lightType', ratedHrs: 'ratedHrs', runtimeHrs: 'runtimeHrs' },
  server: { make: 'srvMake', model: 'srvModel', serial: 'srvSerial', fw: 'srvFw' }
};

// Returns the Movements tab; creates it (and copies rows from an old Transfers tab) the first time.
function movementSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('Movements');
  if (sh) return sh;
  sh = ss.insertSheet('Movements');
  sh.getRange(1, 1, 1, MOVEMENT_HEADERS.length).setValues([MOVEMENT_HEADERS]);
  sh.setFrozenRows(1);
  const old = ss.getSheetByName('Transfers');
  if (old && old.getLastRow() > 1) {
    const codes = read_('Branches').map(function (b) { return String(b.code); });
    const branchOf = function (text) {
      const t = String(text || '').toUpperCase();
      for (let i = 0; i < codes.length; i++) {
        const c = codes[i].toUpperCase();
        if (t === c || t.indexOf(c + '-') === 0 || t.indexOf(c + ' ') === 0) return codes[i];
      }
      return '';
    };
    const rows = old.getDataRange().getValues().slice(1).filter(function (r) { return String(r[0]) !== ''; });
    rows.forEach(function (r) {
      const asset = String(r[1] || '');
      const hasP = asset.indexOf('PRJ-') >= 0, hasS = asset.indexOf('SRV-') >= 0;
      appendMovement_({
        id: String(r[0]), date: '', assetType: hasP && hasS ? 'Projector + Media server' : hasP ? 'Projector' : hasS ? 'Media server' : 'Other',
        make: '', model: '', serial: '',
        fromBranch: branchOf(r[2]), fromLocation: r[2], toBranch: branchOf(r[3]), toLocation: r[3],
        moveType: 'Replacement (legacy)', reason: 'Replacement', tech: '',
        notes: String(r[4] || '') + (asset ? ' | Asset ref: ' + asset : '')
      }, sh);
    });
  }
  return sh;
}

function nextMovementId_(sh, headers) {
  const idIdx = headers.indexOf('id');
  const n = sh.getLastRow() - 1;
  const vals = n > 0 ? sh.getRange(2, idIdx + 1, n, 1).getValues() : [];
  let max = 0;
  vals.forEach(function (r) {
    const m = /^MOV-(\d+)$/.exec(String(r[0]));
    if (m) max = Math.max(max, Number(m[1]));
  });
  return 'MOV-' + String(max + 1).padStart(4, '0');
}

function appendMovement_(m, shArg) {
  const sh = shArg || movementSheet_();
  const headers = headers_(sh);
  const rec = {
    id: m.id || nextMovementId_(sh, headers), date: m.date, assetType: m.assetType, make: m.make, model: m.model,
    serial: m.serial, fromBranch: m.fromBranch, fromLocation: m.fromLocation, toBranch: m.toBranch, toLocation: m.toLocation,
    moveType: m.moveType, reason: m.reason, tech: m.tech, notes: m.notes,
    loggedAt: Utilities.formatDate(new Date(), 'Asia/Kuala_Lumpur', 'yyyy-MM-dd HH:mm:ss')
  };
  const row = headers.map(function (h) { return rec[h] === undefined || rec[h] === null ? '' : rec[h]; });
  sh.getRange(sh.getLastRow() + 1, 1, 1, headers.length).setNumberFormat('@').setValues([row]);
  return rec.id;
}

function findScreenRow_(prjId) {
  const sh = sheet_('Screens');
  const headers = headers_(sh);
  const values = sh.getDataRange().getValues();
  const keyIdx = headers.indexOf('prjId');
  for (let r = 1; r < values.length; r++) {
    if (String(values[r][keyIdx]) === String(prjId)) return { sh: sh, headers: headers, row: values[r], r: r };
  }
  return null;
}

function cell_(f, field) { return f.row[f.headers.indexOf(field)]; }
function setCell_(f, field, value) {
  const c = f.headers.indexOf(field);
  if (c >= 0) { f.sh.getRange(f.r + 1, c + 1).setValue(value); f.row[c] = value; }
}

// A new / spare / repaired unit is installed in a hall. The registry row of that hall gets the new unit's details.
function install_(d) {
  const map = INSTALL_FIELDS[d.group];
  if (!map) return { ok: false, error: 'Unknown asset type: ' + d.group };
  const f = findScreenRow_(d.prjId);
  if (!f) return { ok: false, error: 'prjId not found: ' + d.prjId };
  const u = d.unit || {};
  if (!String(u.serial || '').trim()) return { ok: false, error: 'Serial number is required' };

  const old = {};
  Object.keys(map).forEach(function (k) { old[k] = cell_(f, map[k]); });
  Object.keys(map).forEach(function (k) {
    if (u[k] !== undefined && u[k] !== null && u[k] !== '') setCell_(f, map[k], (k === 'ratedHrs' || k === 'runtimeHrs') ? Number(u[k]) : u[k]);
  });
  if (d.status) setCell_(f, 'status', d.status);

  const hallId = cell_(f, 'hallId'), branch = cell_(f, 'branch');
  const label = d.group === 'projector' ? 'Projector' : 'Media server';
  const common = { date: d.date, assetType: label, reason: d.reason, tech: d.tech, notes: d.notes };
  const ids = [];
  ids.push(appendMovement_(Object.assign({}, common, {
    make: u.make, model: u.model, serial: u.serial,
    fromBranch: (d.from || {}).branch, fromLocation: (d.from || {}).location, toBranch: branch, toLocation: hallId,
    moveType: 'Install / Replacement'
  })));
  const sameUnit = String(old.serial).trim().toLowerCase() === String(u.serial).trim().toLowerCase();
  if (!sameUnit && d.oldTo && d.oldTo.location) {
    ids.push(appendMovement_(Object.assign({}, common, {
      make: old.make, model: old.model, serial: old.serial,
      fromBranch: branch, fromLocation: hallId, toBranch: d.oldTo.branch, toLocation: d.oldTo.location,
      moveType: 'Removed from hall'
    })));
  }
  return { ok: true, ids: ids };
}

// A unit leaves a hall (or moves between places such as storage, a vendor or another branch). Log only,
// plus an optional "Down / Awaiting Parts" status on the hall it left.
function move_(d) {
  const m = {
    date: d.date, assetType: d.assetType, make: d.make, model: d.model, serial: d.serial,
    fromBranch: (d.from || {}).branch, fromLocation: (d.from || {}).location,
    toBranch: (d.to || {}).branch, toLocation: (d.to || {}).location,
    moveType: 'Move / Transfer', reason: d.reason, tech: d.tech, notes: d.notes
  };
  if (d.fromPrjId) {
    const f = findScreenRow_(d.fromPrjId);
    if (!f) return { ok: false, error: 'prjId not found: ' + d.fromPrjId };
    const map = INSTALL_FIELDS[d.group];
    if (map) { m.make = cell_(f, map.make); m.model = cell_(f, map.model); m.serial = cell_(f, map.serial); }
    m.fromBranch = cell_(f, 'branch'); m.fromLocation = cell_(f, 'hallId');
    if (d.markDown) setCell_(f, 'status', 'Down / Awaiting Parts');
  }
  if (!m.toLocation) return { ok: false, error: 'Destination is required' };
  return { ok: true, id: appendMovement_(m) };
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

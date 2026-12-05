/**
 * Gurk Collectibles: JSON feed of the Inventory tab for the website, plus the admin actions
 * (add a listing with photos, update price or status).
 *
 * Setup (once, in the Inventory Google Sheet):
 * 1. Extensions > Apps Script, paste this file, save.
 * 2. Project Settings > Script Properties > add TOKEN = a long random string.
 * 3. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone.
 *    (The token is what keeps it private: without it every request returns an error.)
 * 4. Put the web app URL in INVENTORY_SOURCE_URL and the token in INVENTORY_TOKEN
 *    (Cloudflare: Settings > Variables and Secrets, as secrets).
 *
 * Updating this script: Deploy > Manage deployments > edit (pencil) > Version: New version,
 * so the web app URL stays the same. Script properties take effect without redeploying.
 * The first time after this version, Google asks again for permission: it now also needs
 * Google Drive (to save listing photos in a "Gurk Collectibles photos" folder).
 *
 * GET  ?token=...                     -> { updatedAt, values }  (header row first)
 * POST ?token=...  { action: "add", item, type, condition, status, cost, listPrice, notes, photos: [{ name, mimeType, data(base64) }] }
 * POST ?token=...  { action: "update", sku, item?, condition?, description?, status?, listPrice?, soldPrice?, soldDate?, postage?, fees?,
 *                    notes?, appendNote?, addPhotos?: [...], photos?: [ { url } | { name, mimeType, data } ] (final order, replaces all) }
 * POST ?token=...  { action: "duplicate", sku }  -> copies the row as another unit with SKU <sku>-2, -3, ... (In stock)
 *
 * POST ?token=...  { action: "stockImages", limit? }  -> fills the "Stock image" column for English singles without
 *                    one, from the free Pokémon TCG API (official card scans). Never touches the Photos column.
 *                    Optional script property POKEMONTCG_KEY (free key from pokemontcg.io) raises the API's rate limit.
 *
 * Status "Removed" hides an item from the website without deleting its row (the history stays).
 */
var HEADER_ROW = 7; // SKU, Item, Type, ... (rows 1-5 are summary formulas)
var FIRST_DATA_ROW = 8;
var PHOTO_FOLDER = 'Gurk Collectibles photos';
var MAX_PHOTOS = 5;

function doGet(e) {
  var err = checkToken_(e);
  if (err) return json_({ error: err });
  var sheet = inventory_();
  if (!sheet) return json_({ error: 'Inventory tab not found' });

  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  var values = sheet.getRange(HEADER_ROW, 1, Math.max(lastRow - HEADER_ROW + 1, 1), lastCol).getValues();
  var tz = Session.getScriptTimeZone();
  var rows = values
    .filter(function (r, i) { return i === 0 || String(r[0]).trim() !== ''; })
    .map(function (r) {
      return r.map(function (v) { return v instanceof Date ? Utilities.formatDate(v, tz, 'yyyy-MM-dd') : v; });
    });
  return json_({ updatedAt: new Date().toISOString(), values: rows });
}

function doPost(e) {
  var err = checkToken_(e);
  if (err) return json_({ error: err });
  var body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (x) {
    return json_({ error: 'Body is not valid JSON' });
  }
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return json_({ error: 'Sheet is busy, try again' });
  try {
    if (body.action === 'add') return json_(add_(body));
    if (body.action === 'update') return json_(update_(body));
    if (body.action === 'duplicate') return json_(duplicate_(body));
    if (body.action === 'stockImages') return json_(stockImages_(body));
    return json_({ error: 'Unknown action' });
  } catch (x) {
    return json_({ error: String(x && x.message || x) });
  } finally {
    lock.releaseLock();
  }
}

function add_(b) {
  if (!b.item || !b.type) throw new Error('Item and type are required');
  var sheet = inventory_();
  var cols = columns_(sheet);
  var sku = nextSku_(sheet, b.type);
  var row = firstEmptyRow_(sheet);
  var photos = savePhotos_(sku, b.photos || []);
  var today = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  var status = b.status || 'In stock';
  set_(sheet, row, cols, 'sku', sku);
  set_(sheet, row, cols, 'item', b.item);
  set_(sheet, row, cols, 'type', b.type);
  set_(sheet, row, cols, 'condition', b.condition || '');
  set_(sheet, row, cols, 'status', status);
  set_(sheet, row, cols, 'cost', num_(b.cost));
  set_(sheet, row, cols, 'list price', num_(b.listPrice));
  if (status === 'Listed') set_(sheet, row, cols, 'listed date', today);
  set_(sheet, row, cols, 'notes', b.notes || '');
  if (b.description) set_(sheet, row, cols, 'description', b.description);
  set_(sheet, row, cols, 'photo', photos.join(' '));
  return { ok: true, sku: sku, row: row, photos: photos };
}

function update_(b) {
  var sheet = inventory_();
  var cols = columns_(sheet);
  var row = findSku_(sheet, b.sku);
  if (!row) throw new Error('SKU ' + b.sku + ' not found');
  var tz = Session.getScriptTimeZone();
  var today = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
  if ('item' in b) {
    if (!String(b.item || '').trim()) throw new Error('Item name cannot be empty');
    set_(sheet, row, cols, 'item', String(b.item).trim());
  }
  if ('condition' in b) set_(sheet, row, cols, 'condition', b.condition || '');
  if ('description' in b) set_(sheet, row, cols, 'description', b.description || '');
  if (b.status) {
    set_(sheet, row, cols, 'status', b.status);
    if (b.status === 'Listed' && !get_(sheet, row, cols, 'listed date')) set_(sheet, row, cols, 'listed date', today);
    if (b.status === 'Sold' && !b.soldDate && !get_(sheet, row, cols, 'sold date')) set_(sheet, row, cols, 'sold date', today);
  }
  if ('listPrice' in b) set_(sheet, row, cols, 'list price', num_(b.listPrice));
  if ('soldPrice' in b) set_(sheet, row, cols, 'sold price', num_(b.soldPrice));
  if (b.soldDate) set_(sheet, row, cols, 'sold date', b.soldDate);
  if ('postage' in b) set_(sheet, row, cols, 'postage', num_(b.postage));
  // Only for direct sales: overwrites the eBay fee formula on this row (as the Sheet header says).
  if ('fees' in b) set_(sheet, row, cols, 'selling fees', num_(b.fees));
  if ('notes' in b) set_(sheet, row, cols, 'notes', b.notes);
  if (b.appendNote) {
    var current = String(get_(sheet, row, cols, 'notes') || '');
    set_(sheet, row, cols, 'notes', current ? current + '; ' + b.appendNote : b.appendNote);
  }
  if (b.photos) {
    // Final list in order: keep { url } entries, save { data } entries to Drive.
    var urls = b.photos.slice(0, MAX_PHOTOS).map(function (p) {
      if (p && p.url) return String(p.url);
      return savePhotos_(b.sku, [p])[0];
    }).filter(String);
    set_(sheet, row, cols, 'photo', urls.join(' '));
    return { ok: true, sku: b.sku, row: row, photos: urls };
  } else if (b.addPhotos && b.addPhotos.length) {
    var existing = String(get_(sheet, row, cols, 'photo') || '').split(/\s+/).filter(String);
    var added = savePhotos_(b.sku, b.addPhotos);
    set_(sheet, row, cols, 'photo', existing.concat(added).slice(0, MAX_PHOTOS).join(' '));
  }
  return { ok: true, sku: b.sku, row: row };
}

/** Another unit of the same item: copies the row to the first empty row as <base>-N, In stock, unsold. */
function duplicate_(b) {
  var sheet = inventory_();
  var cols = columns_(sheet);
  var src = findSku_(sheet, b.sku);
  if (!src) throw new Error('SKU ' + b.sku + ' not found');
  var base = String(b.sku).trim().toUpperCase().replace(/-\d+$/, '');
  var last = Math.max(sheet.getLastRow(), FIRST_DATA_ROW);
  var skus = sheet.getRange(FIRST_DATA_ROW, 1, last - FIRST_DATA_ROW + 1, 1).getValues();
  var max = 1;
  skus.forEach(function (r) {
    var m = String(r[0]).trim().toUpperCase().match(new RegExp('^' + base + '-(\\d+)$'));
    if (m) max = Math.max(max, Number(m[1]));
  });
  var sku = base + '-' + (max + 1);

  var row = firstEmptyRow_(sheet);
  var width = sheet.getLastColumn();
  // Keep the destination row's own fee/profit formulas (the source may hold a typed fee from a direct sale).
  var keep = ['selling fees', 'profit'].map(function (p) {
    var c = colFor_(cols, p);
    return c ? { c: c, f: sheet.getRange(row, c).getFormula() } : null;
  }).filter(Boolean);
  sheet.getRange(src, 1, 1, width).copyTo(sheet.getRange(row, 1, 1, width));
  keep.forEach(function (k) { if (k.f) sheet.getRange(row, k.c).setFormula(k.f); });

  set_(sheet, row, cols, 'sku', sku);
  set_(sheet, row, cols, 'status', 'In stock');
  ['listed date', 'sold price', 'sold date', 'postage'].forEach(function (p) { set_(sheet, row, cols, p, ''); });
  set_(sheet, row, cols, 'notes', 'Another unit of ' + String(b.sku).trim().toUpperCase());
  return { ok: true, sku: sku, row: row };
}

/* ---------- stock images (Pokémon TCG API) ---------- */

var NOT_FOUND = 'none';

/**
 * "Baxcalibur (Paldea Evolved, Illustration Rare • 210/193)" -> { name: 'Baxcalibur', set: 'Paldea Evolved',
 * number: '210', total: '193' }. Null for Japanese cards, sealed product and names without a number.
 */
function cardQuery_(item, type) {
  var t = String(type || '').toLowerCase();
  if (t.indexOf('card') < 0 || t.indexOf('sealed') >= 0) return null;
  var s = String(item || '').trim();
  if (/\(JP\)|japanese/i.test(s)) return null;
  var m = s.match(/^(.*\S)\s*\(([^()]*)\)$/);
  if (!m) return null;
  var inner = m[2];
  var bullet = inner.lastIndexOf('•');
  if (bullet < 0) return null;
  var head = inner.slice(0, bullet);
  var comma = head.lastIndexOf(',');
  var set = (comma >= 0 ? head.slice(0, comma) : '').trim();
  var raw = inner.slice(bullet + 1).trim(); // "210/193", "XY133", "TG15/TG30", "053"
  if (!raw) return null;
  var parts = raw.split('/');
  var number = parts[0].trim().replace(/^0+(?=\d)/, '');
  var total = parts[1] ? parts[1].trim().replace(/^0+(?=\d)/, '') : '';
  // Name without trailing notes in brackets: "Team Rocket's Zapdos (EB Games Exclusive)" -> "Team Rocket's Zapdos"
  var name = m[1].replace(/\s*\([^()]*\)\s*$/g, '').replace(/\s*\([^()]*\)\s*$/g, '').replace(/\s+-\s+\d+$/, '').trim();
  if (!name || !number) return null;
  if (set === 'Miscellaneous Cards & Products') set = '';
  return { name: name, set: set, number: number, total: total };
}

/** Picks the API result that matches: same set name, else same printed total, else the only result. */
function pickCard_(q, cards) {
  if (!cards || !cards.length) return null;
  var norm = function (x) { return String(x || '').toLowerCase().replace(/[^a-z0-9]/g, ''); };
  var bySet = cards.filter(function (c) { return q.set && norm(c.set && c.set.name) === norm(q.set); });
  if (bySet.length) return bySet[0];
  if (q.total && /^\d+$/.test(q.total)) {
    var byTotal = cards.filter(function (c) { return c.set && String(c.set.printedTotal) === q.total; });
    if (byTotal.length === 1) return byTotal[0];
  }
  return cards.length === 1 ? cards[0] : null;
}

function stockImages_(b) {
  var sheet = inventory_();
  var cols = columns_(sheet);
  var cSku = colFor_(cols, 'sku'), cItem = colFor_(cols, 'item'), cType = colFor_(cols, 'type');
  var cPhoto = colFor_(cols, 'photo'), cStock = colFor_(cols, 'stock image');
  var last = sheet.getLastRow();
  var n = last - FIRST_DATA_ROW + 1;
  if (n < 1) return { ok: true, filled: 0, notFound: 0, remaining: 0 };
  var width = sheet.getLastColumn();
  var grid = sheet.getRange(FIRST_DATA_ROW, 1, n, width).getValues();
  var limit = Math.min(Number(b.limit) || 15, 60);

  var todo = [];
  grid.forEach(function (r, i) {
    if (!String(r[cSku - 1]).trim() || String(r[cPhoto - 1]).trim() || String(r[cStock - 1]).trim()) return;
    var q = cardQuery_(r[cItem - 1], r[cType - 1]);
    if (q) todo.push({ row: FIRST_DATA_ROW + i, q: q });
  });
  var batch = todo.slice(0, limit);
  var key = String(PropertiesService.getScriptProperties().getProperty('POKEMONTCG_KEY') || '').trim();
  var headers = key ? { 'X-Api-Key': key } : {};
  var requests = batch.map(function (t) {
    var q = 'name:"' + t.q.name.replace(/"/g, '') + '" number:' + t.q.number;
    return {
      url: 'https://api.pokemontcg.io/v2/cards?pageSize=20&select=id,name,number,set,images&q=' + encodeURIComponent(q),
      headers: headers,
      muteHttpExceptions: true,
    };
  });
  var responses = requests.length ? UrlFetchApp.fetchAll(requests) : [];
  // pokemontcg.io sometimes answers 429/500/504 under load: retry those once, one at a time, after a pause.
  var retry = [];
  responses.forEach(function (res, i) { if (res.getResponseCode() !== 200) retry.push(i); });
  if (retry.length) {
    Utilities.sleep(2000);
    retry.forEach(function (i) {
      try { responses[i] = UrlFetchApp.fetch(requests[i].url, requests[i]); } catch (err) { /* keep the failed one */ }
      Utilities.sleep(300);
    });
  }
  var filled = 0, notFound = 0, failed = 0;
  responses.forEach(function (res, i) {
    var t = batch[i];
    if (res.getResponseCode() !== 200) { failed++; return; } // rate limited or down: try again later
    var data = JSON.parse(res.getContentText()).data || [];
    var card = pickCard_(t.q, data);
    var url = card && card.images ? card.images.large || card.images.small : '';
    sheet.getRange(t.row, cStock).setValue(url || NOT_FOUND);
    if (url) filled++; else notFound++;
  });
  return { ok: true, filled: filled, notFound: notFound, failed: failed, remaining: todo.length - filled - notFound };
}

/* ---------- helpers ---------- */

function checkToken_(e) {
  var expected = String(PropertiesService.getScriptProperties().getProperty('TOKEN') || '').trim();
  if (!expected) return 'TOKEN script property is not set (Project Settings > Script Properties)';
  var supplied = String((e && e.parameter && e.parameter.token) || '').trim();
  if (supplied !== expected) return 'unauthorized: token does not match the TOKEN script property';
  return null;
}

function inventory_() {
  return SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Inventory');
}

/** Header prefix (lowercase) -> 1-based column. Adds "Photos" and "Description" columns if missing. */
function columns_(sheet) {
  var lastCol = sheet.getLastColumn();
  var headers = sheet.getRange(HEADER_ROW, 1, 1, lastCol).getValues()[0].map(function (h) {
    return String(h).trim().toLowerCase();
  });
  [['photo', 'Photos'], ['description', 'Description'], ['stock image', 'Stock image']].forEach(function (pair) {
    var has = headers.some(function (h) { return h.indexOf(pair[0]) === 0; });
    if (!has) {
      sheet.getRange(HEADER_ROW, headers.length + 1).setValue(pair[1]);
      headers.push(pair[1].toLowerCase());
    }
  });
  return headers;
}

function colFor_(cols, prefix) {
  for (var i = 0; i < cols.length; i++) if (cols[i].indexOf(prefix) === 0) return i + 1;
  return 0;
}

function set_(sheet, row, cols, prefix, value) {
  var c = colFor_(cols, prefix);
  if (!c) return;
  sheet.getRange(row, c).setValue(value === null || value === undefined ? '' : value);
}

function get_(sheet, row, cols, prefix) {
  var c = colFor_(cols, prefix);
  return c ? sheet.getRange(row, c).getValue() : '';
}

function num_(v) {
  if (v === null || v === undefined || v === '') return '';
  var n = Number(String(v).replace(/[$,\s]/g, ''));
  return isNaN(n) ? '' : n;
}

/** First row at or below FIRST_DATA_ROW with an empty SKU (keeps the formula rows intact). */
function firstEmptyRow_(sheet) {
  var last = Math.max(sheet.getMaxRows(), FIRST_DATA_ROW);
  var skus = sheet.getRange(FIRST_DATA_ROW, 1, last - FIRST_DATA_ROW + 1, 1).getValues();
  for (var i = 0; i < skus.length; i++) if (String(skus[i][0]).trim() === '') return FIRST_DATA_ROW + i;
  sheet.insertRowAfter(last);
  return last + 1;
}

function findSku_(sheet, sku) {
  var target = String(sku || '').trim().toUpperCase();
  if (!target) return 0;
  var last = sheet.getLastRow();
  if (last < FIRST_DATA_ROW) return 0;
  var skus = sheet.getRange(FIRST_DATA_ROW, 1, last - FIRST_DATA_ROW + 1, 1).getValues();
  for (var i = 0; i < skus.length; i++) if (String(skus[i][0]).trim().toUpperCase() === target) return FIRST_DATA_ROW + i;
  return 0;
}

/** P = Pokémon card, S = sealed, N = coin/banknote, L = lot, X = other. Next free number. */
function nextSku_(sheet, type) {
  var t = String(type).toLowerCase();
  var prefix = t.indexOf('sealed') >= 0 ? 'S' : /coin|banknote/.test(t) ? 'N' : /lot|bundle/.test(t) ? 'L' : t.indexOf('card') >= 0 ? 'P' : 'X';
  var last = Math.max(sheet.getLastRow(), FIRST_DATA_ROW);
  var skus = sheet.getRange(FIRST_DATA_ROW, 1, last - FIRST_DATA_ROW + 1, 1).getValues();
  var max = 0;
  skus.forEach(function (r) {
    var m = String(r[0]).trim().match(new RegExp('^' + prefix + '(\\d+)$', 'i'));
    if (m) max = Math.max(max, Number(m[1]));
  });
  return prefix + ('00' + (max + 1)).slice(-Math.max(3, String(max + 1).length));
}

/** Saves base64 images to Drive (anyone with the link can view) and returns direct image URLs. */
function savePhotos_(sku, photos) {
  if (!photos.length) return [];
  var folders = DriveApp.getFoldersByName(PHOTO_FOLDER);
  var folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(PHOTO_FOLDER);
  var stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyyMMdd-HHmmss');
  return photos.slice(0, MAX_PHOTOS).map(function (p, i) {
    var blob = Utilities.newBlob(Utilities.base64Decode(p.data), p.mimeType || 'image/jpeg', sku + '-' + stamp + '-' + (i + 1) + '-' + (p.name || 'photo.jpg'));
    var file = folder.createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    return 'https://lh3.googleusercontent.com/d/' + file.getId();
  });
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

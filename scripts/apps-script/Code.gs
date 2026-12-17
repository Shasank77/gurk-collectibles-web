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
 * POST ?token=...  { action: "update", sku, item?, condition?, description?, status?, cost?, marketValue?, listPrice?, soldPrice?, soldDate?, postage?, fees?,
 *                    notes?, appendNote?, addPhotos?: [...], photos?: [ { url } | { name, mimeType, data } ] (final order, replaces all) }
 * POST ?token=...  { action: "duplicate", sku }  -> copies the row as another unit with SKU <sku>-2, -3, ... (In stock)
 *
 * POST ?token=...  { action: "reserve", skus: [...] }  -> checkout: all or nothing, under the script lock. Every SKU must
 *                    still be Listed or In stock (and unsold); then all are set Reserved in one go.
 *                    -> { ok: true, prev: { SKU: "Listed" | "In stock" } } or { ok: false, taken: [SKUs already gone] }
 * POST ?token=...  { action: "release", items: [{ sku, status }] }  -> puts reserved items back on sale, but only rows
 *                    that are still Reserved (a row marked Sold or Removed by hand meanwhile is left alone).
 *
 * POST ?token=...  { action: "stockImages", limit? }  -> fills the "Stock image" column for rows without photos:
 *                    English singles from the free Pokémon TCG API (official card scans), sealed product from TCGCSV
 *                    (tcgcsv.com, a free daily mirror of the TCGplayer catalogue). Never touches the Photos column.
 *                    Optional script property POKEMONTCG_KEY (free key from pokemontcg.io) raises the API's rate limit.
 *
 * POST ?token=...  { action: "sales", rows: [[Name, % off, Applies to, Except, Starts, Ends], ...] }
 *                    -> replaces the "Sales" tab (created if missing). GET also returns that tab as `sales`.
 *
 * POST ?token=...  { action: "mail", to, subject, text, html? }  -> sends an email from this Google account (MailApp,
 *                    free, ~100 a day on a personal Gmail): customer sign-in links and order notices. At most one email
 *                    to the same address every 60 seconds and MAIL_DAILY_CAP a day, so a spammer can't use the site's
 *                    sign-in form to flood an inbox or use up the quota. First run after this version asks for
 *                    "Send email as you" permission.
 *
 * POST ?token=...  { action: "enquiry", enquiry: { name, email, phone, location, kinds, cardCount, details, askingPrice } }
 *                    -> "Sell us your collection" form: adds a row to the "Buy enquiries" tab (created if missing) and
 *                    emails it to this Google account (counts toward MAIL_DAILY_CAP; the row is saved even when the
 *                    day's email allowance is used up).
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
  return json_({ updatedAt: new Date().toISOString(), values: rows, sales: salesValues_(tz) });
}

var SALES_TAB = 'Sales';

/** The Sales tab (header row first), dates as yyyy-MM-dd. Empty when the tab doesn't exist yet. */
function salesValues_(tz) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SALES_TAB);
  if (!sheet || sheet.getLastRow() < 1) return [];
  return sheet.getRange(1, 1, sheet.getLastRow(), Math.max(sheet.getLastColumn(), 6)).getValues()
    .filter(function (r) { return String(r[0]).trim() !== ''; })
    .map(function (r) {
      return r.map(function (v) { return v instanceof Date ? Utilities.formatDate(v, tz, 'yyyy-MM-dd') : v; });
    });
}

/** Rewrites the Sales tab from the admin page. Dates stay plain text (yyyy-MM-dd) so the Sheet can't reinterpret them. */
function saveSales_(b) {
  var rows = b.rows || [];
  if (!rows.length || !rows.every(function (r) { return r && r.length === 6; })) throw new Error('Sales rows must have 6 columns');
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SALES_TAB) || ss.insertSheet(SALES_TAB);
  sheet.clearContents();
  sheet.getRange(1, 5, Math.max(rows.length, 1), 2).setNumberFormat('@');
  sheet.getRange(1, 1, rows.length, 6).setValues(rows.map(function (r) {
    return r.map(function (v) { return v === null || v === undefined ? '' : v; });
  }));
  sheet.getRange(1, 1, 1, 6).setFontWeight('bold');
  return { ok: true, count: rows.length - 1 };
}

var MAIL_DAILY_CAP = 80;

/** True when `to` looks like one plain email address (no lists, no header tricks). */
function oneAddress_(to) {
  return typeof to === 'string' && to.length <= 254 && /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(to);
}

function mail_(b) {
  var to = String(b.to || '').trim();
  if (!oneAddress_(to)) throw new Error('Bad email address');
  var subject = String(b.subject || '').slice(0, 150);
  var text = String(b.text || '').slice(0, 5000);
  if (!subject || !text) throw new Error('Subject and text are required');
  var cache = CacheService.getScriptCache();
  var key = 'mail:' + to.toLowerCase();
  if (cache.get(key)) return { ok: true, skipped: 'recent' };
  var day = 'mailday:' + Utilities.formatDate(new Date(), 'Australia/Sydney', 'yyyyMMdd');
  var sent = Number(cache.get(day) || 0);
  if (sent >= MAIL_DAILY_CAP || MailApp.getRemainingDailyQuota() < 5) throw new Error('Daily email limit reached');
  var opts = { name: 'Gurk Collectibles' };
  if (b.html) opts.htmlBody = String(b.html).slice(0, 20000);
  MailApp.sendEmail(to, subject, text, opts);
  cache.put(key, '1', 60);
  cache.put(day, String(sent + 1), 6 * 60 * 60);
  return { ok: true };
}

var ENQUIRY_TAB = 'Buy enquiries';
var ENQUIRY_FIELDS = ['name', 'email', 'phone', 'location', 'kinds', 'cardCount', 'details', 'askingPrice'];

/** Saves a sell-us enquiry to its own tab and emails it to the shop's Google account. */
function enquiry_(b) {
  var q = b.enquiry || {};
  var clean = function (v, max) { return String(v === null || v === undefined ? '' : v).replace(/^[=+\-@]/, "'$&").slice(0, max); };
  var row = [Utilities.formatDate(new Date(), 'Australia/Sydney', 'yyyy-MM-dd HH:mm')].concat(ENQUIRY_FIELDS.map(function (f) {
    return clean(Array.isArray(q[f]) ? q[f].join(', ') : q[f], f === 'details' ? 3000 : 200);
  }));
  if (!row[1] || !row[2]) throw new Error('Name and email are required');
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(ENQUIRY_TAB);
  if (!sheet) {
    sheet = ss.insertSheet(ENQUIRY_TAB);
    sheet.appendRow(['Received', 'Name', 'Email', 'Phone', 'Suburb/state', 'Has', 'Cards', 'Details', 'Asking price', 'Status']);
    sheet.getRange(1, 1, 1, 10).setFontWeight('bold');
  }
  sheet.appendRow(row.concat(['New']));

  var mailed = false;
  try {
    var cache = CacheService.getScriptCache();
    var day = 'mailday:' + Utilities.formatDate(new Date(), 'Australia/Sydney', 'yyyyMMdd');
    var sent = Number(cache.get(day) || 0);
    var me = Session.getEffectiveUser().getEmail();
    if (me && sent < MAIL_DAILY_CAP && MailApp.getRemainingDailyQuota() >= 5) {
      var text = ENQUIRY_FIELDS.map(function (f, i) { return f + ': ' + row[i + 1]; }).join('\n') +
        '\n\nSaved in the "' + ENQUIRY_TAB + '" tab. Reply to this email to answer the seller.';
      var opts = { name: 'Gurk Collectibles website' };
      if (oneAddress_(row[2])) opts.replyTo = row[2];
      MailApp.sendEmail(me, 'Sell-us enquiry: ' + row[1].slice(0, 60), text, opts);
      cache.put(day, String(sent + 1), 6 * 60 * 60);
      mailed = true;
    }
  } catch (x) { /* the row is saved; the email is a bonus */ }
  return { ok: true, mailed: mailed };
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
  if (body.action === 'mail') {
    try {
      return json_(mail_(body));
    } catch (x) {
      return json_({ error: String(x && x.message || x) });
    }
  }
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return json_({ error: 'Sheet is busy, try again' });
  try {
    if (body.action === 'add') return json_(add_(body));
    if (body.action === 'update') return json_(update_(body));
    if (body.action === 'duplicate') return json_(duplicate_(body));
    if (body.action === 'reserve') return json_(reserve_(body));
    if (body.action === 'release') return json_(release_(body));
    if (body.action === 'stockImages') return json_(stockImages_(body));
    if (body.action === 'sales') return json_(saveSales_(body));
    if (body.action === 'enquiry') return json_(enquiry_(body));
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
  // Cost and market value from the admin's bulk edit. Never typed over a formula, so a formula column stays intact.
  if ('cost' in b) setValueNotFormula_(sheet, row, cols, 'cost', num_(b.cost));
  if ('marketValue' in b) setValueNotFormula_(sheet, row, cols, 'market value', num_(b.marketValue));
  if ('listPrice' in b) set_(sheet, row, cols, 'list price', num_(b.listPrice));
  if ('soldPrice' in b) set_(sheet, row, cols, 'sold price', num_(b.soldPrice));
  if (b.soldDate) set_(sheet, row, cols, 'sold date', b.soldDate);
  if ('postage' in b) set_(sheet, row, cols, 'postage', num_(b.postage));
  // Only for direct sales: overwrites the eBay fee formula on this row (as the Sheet header says).
  if ('fees' in b) set_(sheet, row, cols, 'selling fees', num_(b.fees));
  if ('notes' in b) set_(sheet, row, cols, 'notes', b.notes);
  if (b.appendNote) {
    var current = String(get_(sheet, row, cols, 'notes') || '');
    // Stripe retries a webhook until it gets a 200, so the same order note can arrive twice: add it once.
    if (current.indexOf(String(b.appendNote)) === -1) {
      set_(sheet, row, cols, 'notes', current ? current + '; ' + b.appendNote : b.appendNote);
    }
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

/* ---------- checkout holds ---------- */

var RESERVABLE = ['listed', 'in stock'];

/** SKU (upper case) -> { row, status, sold } for every data row, read in one go. */
function skuIndex_(sheet, cols) {
  var last = sheet.getLastRow();
  var out = {};
  if (last < FIRST_DATA_ROW) return out;
  var cSku = colFor_(cols, 'sku'), cStatus = colFor_(cols, 'status'), cSold = colFor_(cols, 'sold date');
  var grid = sheet.getRange(FIRST_DATA_ROW, 1, last - FIRST_DATA_ROW + 1, sheet.getLastColumn()).getValues();
  grid.forEach(function (r, i) {
    var sku = String(r[cSku - 1]).trim().toUpperCase();
    if (!sku || out[sku]) return;
    out[sku] = {
      row: FIRST_DATA_ROW + i,
      status: String(r[cStatus - 1]).trim(),
      sold: cSold ? String(r[cSold - 1]).trim() !== '' : false,
    };
  });
  return out;
}

/**
 * Checkout hold, all or nothing. doPost already holds the script lock, so two buyers can't both pass the check for
 * the same one-off card: the second one sees it Reserved and gets it back in `taken`.
 */
function reserve_(b) {
  var skus = (b.skus || []).map(function (s) { return String(s).trim().toUpperCase(); }).filter(String);
  if (!skus.length) throw new Error('No SKUs to reserve');
  var sheet = inventory_();
  var cols = columns_(sheet);
  var cStatus = colFor_(cols, 'status');
  var index = skuIndex_(sheet, cols);
  var taken = [], prev = {};
  skus.forEach(function (sku) {
    var hit = index[sku];
    if (!hit || hit.sold || RESERVABLE.indexOf(hit.status.toLowerCase()) < 0) taken.push(sku);
    else prev[sku] = hit.status.toLowerCase() === 'listed' ? 'Listed' : 'In stock';
  });
  if (taken.length) return { ok: false, taken: taken };
  skus.forEach(function (sku) { sheet.getRange(index[sku].row, cStatus).setValue('Reserved'); });
  return { ok: true, prev: prev };
}

/** Ends a checkout hold: each row goes back to its earlier status only if it is still Reserved. */
function release_(b) {
  var items = b.items || [];
  var sheet = inventory_();
  var cols = columns_(sheet);
  var cStatus = colFor_(cols, 'status');
  var index = skuIndex_(sheet, cols);
  var released = [], skipped = [];
  items.forEach(function (it) {
    var sku = String(it && it.sku || '').trim().toUpperCase();
    var hit = index[sku];
    if (!hit || hit.status.toLowerCase() !== 'reserved') { if (sku) skipped.push(sku); return; }
    sheet.getRange(hit.row, cStatus).setValue(it.status === 'Listed' ? 'Listed' : 'In stock');
    released.push(sku);
  });
  return { ok: true, released: released, skipped: skipped };
}

/* ---------- stock images (Pokémon TCG API) ---------- */

var NOT_FOUND = 'none';
/** Written when neither source has the item, so it isn't looked up again. Clear the cell to retry. */
var NOT_FOUND_ANY = 'none (both sources)';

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

  var todo = [], recheck = [];
  grid.forEach(function (r, i) {
    var stock = String(r[cStock - 1]).trim();
    if (!String(r[cSku - 1]).trim() || String(r[cPhoto - 1]).trim()) return;
    if (stock && stock !== NOT_FOUND) return;
    var q = cardQuery_(r[cItem - 1], r[cType - 1]);
    if (!q) return;
    var t = { row: FIRST_DATA_ROW + i, sku: String(r[cSku - 1]).trim(), q: q };
    // "none" from an earlier run means the Pokémon TCG API had no image: only TCGplayer is left to check.
    if (stock === NOT_FOUND) recheck.push(t); else todo.push(t);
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
  var cat = tcgcsvCatalog_();
  var sealed = sealedImages_(sheet, grid, cols, cat);
  var filled = sealed.filled, notFound = sealed.notFound, failed = sealed.failed;
  var missing = sealed.missing.slice();
  /** TCGplayer (via TCGCSV) for a single: same set, same card number, unique name match. '' when no clean match. */
  var backup = function (t) {
    var g = cat.group(t.q.set);
    // A named set must have its own group: never guess from Miscellaneous for it.
    if (!g || (t.q.set && g.name === MISC_GROUP)) return '';
    var hit = pickSingle_(t.q, cat.products(g));
    return hit ? cat.image(hit.imageUrl) : '';
  };
  var settle = function (t, url) {
    sheet.getRange(t.row, cStock).setValue(url || NOT_FOUND_ANY);
    if (url) filled++; else { notFound++; missing.push(t.sku); }
  };
  responses.forEach(function (res, i) {
    var t = batch[i];
    if (res.getResponseCode() !== 200) {
      // Pokémon TCG API down or rate limited: use TCGplayer if it matches cleanly, otherwise try again later.
      var url = cat.groups() ? backup(t) : '';
      if (url) { sheet.getRange(t.row, cStock).setValue(url); filled++; } else failed++;
      return;
    }
    var data = JSON.parse(res.getContentText()).data || [];
    var card = pickCard_(t.q, data);
    var first = card && card.images ? card.images.large || card.images.small : '';
    if (first) { sheet.getRange(t.row, cStock).setValue(first); filled++; return; }
    // No image from the first source: TCGplayer is the second source.
    if (!cat.groups()) { sheet.getRange(t.row, cStock).setValue(NOT_FOUND); failed++; return; }
    settle(t, backup(t));
  });
  // Earlier "none" rows: second source only (no extra Pokémon TCG API calls).
  var rechecked = 0;
  if (cat.groups()) {
    recheck.slice(0, Math.max(0, limit * 2)).forEach(function (t) { settle(t, backup(t)); rechecked++; });
  }
  var singlesDone = batch.length - failed + sealed.failed;
  return {
    ok: true, filled: filled, notFound: notFound, failed: failed, missing: missing,
    remaining: todo.length - singlesDone + recheck.length - rechecked,
  };
}

/* ---------- sealed product images (TCGCSV) ---------- */

var TCGCSV = 'https://tcgcsv.com/tcgplayer/3'; // category 3 = Pokémon (English)
var TCGCSV_HEADERS = { 'User-Agent': 'GurkCollectibles/1.0 (+https://gurkcollectibles.com.au)' };
var MISC_GROUP = 'Miscellaneous Cards & Products';

/** "Surging Sparks Booster Box (Surging Sparks)" -> { name: 'Surging Sparks Booster Box', set: 'Surging Sparks' }. Null if not sealed or Japanese. */
function sealedQuery_(item, type) {
  if (String(type || '').toLowerCase().indexOf('sealed') < 0) return null;
  var s = String(item || '').trim();
  if (/\(JP\)|japanese/i.test(s)) return null;
  var m = s.match(/^(.*\S)\s*\(([^()]*)\)$/);
  var name = (m ? m[1] : s).trim();
  var set = m ? m[2].trim() : '';
  return name ? { name: name, set: set } : null;
}

/** Lowercase words for matching ("&" -> "and", "Pokémon"/"Pokemon" dropped, punctuation ignored). */
function words_(s) {
  return String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/pok[eé]mon/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(function (w) { return w; });
}

/** Set name without TCGplayer's code prefix: "SV08: Surging Sparks" -> "surging sparks". */
function groupKey_(name) {
  return words_(String(name || '').replace(/^[A-Za-z]{1,4}\d{0,3}[a-z]?:\s*/, '')).join(' ');
}

/** The TCGCSV group for a Collectr set name ("Surging Sparks", "SV: 151"); blank or unknown sets use Miscellaneous. */
function pickGroup_(set, groups) {
  var misc = groups.filter(function (g) { return g.name === MISC_GROUP; })[0] || null;
  if (!set || set === MISC_GROUP) return misc;
  var key = groupKey_(set);
  var exact = groups.filter(function (g) { return groupKey_(g.name) === key; });
  if (exact.length) return exact[0];
  var ends = groups.filter(function (g) { var k = groupKey_(g.name); return k.slice(-key.length - 1) === ' ' + key; });
  return ends.length === 1 ? ends[0] : misc;
}

/** Sealed product, not a single card: TCGplayer gives cards a Number or Rarity. */
function isSealedProduct_(p) {
  return !(p.extendedData || []).some(function (d) { return d.name === 'Number' || d.name === 'Rarity'; });
}

/**
 * Best sealed product for a name: same store-exclusive markers, shares the most words with it (Jaccard), at least 60%
 * alike and a clear winner.
 * Collectr uses TCGplayer's names, so most are near-exact ("Temporal Forces Elite Trainer Box [Walking" still matches).
 */
/**
 * Store-exclusive markers. A Pokémon Center (or Costco, Target, ...) box looks different from the regular one, so a
 * name with a marker only matches a product with the same markers, and a regular name never matches an exclusive.
 */
var EXCLUSIVE_WORDS = ['center', 'costco', 'target', 'walmart', 'gamestop', 'bestbuy', 'exclusive'];
function exclusiveKey_(words) {
  return EXCLUSIVE_WORDS.filter(function (w) { return words.indexOf(w) >= 0; }).join(' ');
}

function pickSealed_(name, products) {
  var want = words_(name);
  var wantKey = exclusiveKey_(want);
  var best = null, bestScore = 0, tie = false;
  products.filter(isSealedProduct_).forEach(function (p) {
    var have = words_(p.name);
    if (exclusiveKey_(have) !== wantKey) return;
    var inter = want.filter(function (w) { return have.indexOf(w) >= 0; }).length;
    var union = want.length + have.filter(function (w) { return want.indexOf(w) < 0; }).length;
    var score = union ? inter / union : 0;
    if (score > bestScore + 1e-9) { best = p; bestScore = score; tie = false; }
    else if (Math.abs(score - bestScore) < 1e-9) tie = true;
  });
  return best && bestScore >= 0.6 && !tie ? best : null;
}

/** TCGplayer's bigger product image (TCGCSV docs: swap _200w for _in_1000x1000). */
function largeImage_(url) {
  return String(url || '').replace(/_200w\.(jpg|png)$/, '_in_1000x1000.$1');
}

function tcgcsv_(path) {
  Utilities.sleep(150); // TCGCSV asks for a short pause between requests
  var res = UrlFetchApp.fetch(TCGCSV + path, { headers: TCGCSV_HEADERS, muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) return null;
  var body = JSON.parse(res.getContentText());
  return body && body.success !== false ? body.results || [] : null;
}

/** TCGCSV groups and products, fetched once per run and shared by sealed and fallback single lookups. */
function tcgcsvCatalog_() {
  var groups, products = {}, sized = {};
  var cat = {
    groups: function () { if (groups === undefined) groups = tcgcsv_('/groups'); return groups; },
    group: function (set) { var gs = cat.groups(); return gs ? pickGroup_(set, gs) : null; },
    products: function (g) {
      if (!g) return null;
      if (!(g.groupId in products)) products[g.groupId] = tcgcsv_('/' + g.groupId + '/products');
      return products[g.groupId];
    },
    /** The large image when TCGplayer has it, else the 200px one. */
    image: function (url) {
      if (!url) return '';
      if (!(url in sized)) {
        var big = largeImage_(url), ok = false;
        try {
          var res = UrlFetchApp.fetch(big, { muteHttpExceptions: true });
          ok = res.getResponseCode() === 200 && String(res.getHeaders()['Content-Type'] || '').indexOf('image/') === 0;
        } catch (err) { /* keep the small one */ }
        sized[url] = ok ? big : url;
      }
      return sized[url];
    },
  };
  return cat;
}

/**
 * Fallback for singles when the Pokémon TCG API is down: the TCGplayer card with the same number in the same set
 * (or Miscellaneous for promos), whose name contains the card's name.
 */
function pickSingle_(q, products) {
  var num = function (v) { return String(v || '').split('/')[0].trim().toUpperCase().replace(/^0+(?=\w)/, ''); };
  var want = words_(q.name);
  var hits = (products || []).filter(function (p) {
    var n = (p.extendedData || []).filter(function (d) { return d.name === 'Number'; })[0];
    if (!n || num(n.value) !== String(q.number).toUpperCase()) return false;
    var have = words_(p.name);
    return want.every(function (w) { return have.indexOf(w) >= 0; });
  });
  return hits.length === 1 ? hits[0] : null;
}

/** Fills Stock image for sealed rows with no photo. One request per set, so a run covers every sealed row. */
function sealedImages_(sheet, grid, cols, cat) {
  var cSku = colFor_(cols, 'sku'), cItem = colFor_(cols, 'item'), cType = colFor_(cols, 'type');
  var cPhoto = colFor_(cols, 'photo'), cStock = colFor_(cols, 'stock image');
  var todo = [];
  grid.forEach(function (r, i) {
    if (!String(r[cSku - 1]).trim() || String(r[cPhoto - 1]).trim() || String(r[cStock - 1]).trim()) return;
    var q = sealedQuery_(r[cItem - 1], r[cType - 1]);
    if (q) todo.push({ row: FIRST_DATA_ROW + i, sku: String(r[cSku - 1]).trim(), q: q });
  });
  var out = { filled: 0, notFound: 0, failed: 0, missing: [] };
  if (!todo.length) return out;
  if (!cat.groups()) { out.failed = todo.length; return out; }
  todo.forEach(function (t) {
    var g = cat.group(t.q.set);
    var list = cat.products(g);
    if (g && !list) { out.failed++; return; }
    var p = list ? pickSealed_(t.q.name, list) : null;
    // Not in its set's group: some boxes are filed under Miscellaneous instead.
    if (!p && g && g.name !== MISC_GROUP) {
      var misc = cat.products(cat.group(''));
      if (misc) p = pickSealed_(t.q.name, misc);
    }
    var url = p ? cat.image(p.imageUrl) : '';
    sheet.getRange(t.row, cStock).setValue(url || NOT_FOUND);
    if (url) out.filled++; else { out.notFound++; out.missing.push(t.sku); }
  });
  return out;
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

function setValueNotFormula_(sheet, row, cols, prefix, value) {
  var c = colFor_(cols, prefix);
  if (!c) return;
  var cell = sheet.getRange(row, c);
  if (cell.getFormula()) throw new Error('The ' + prefix + ' cell in row ' + row + ' is a formula, so it was left as it is');
  cell.setValue(value === null || value === undefined ? '' : value);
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

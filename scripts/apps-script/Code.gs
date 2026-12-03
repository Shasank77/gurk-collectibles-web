/**
 * Gurk Collectibles: read-only JSON feed of the Inventory tab for the website dashboard.
 *
 * Setup (once, in the Inventory Google Sheet):
 * 1. Extensions > Apps Script, paste this file, save.
 * 2. Project Settings > Script Properties > add TOKEN = a long random string.
 * 3. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone.
 *    (The token is what keeps it private: without it the feed returns an error.)
 * 4. Put the web app URL in INVENTORY_SOURCE_URL and the token in INVENTORY_TOKEN
 *    (Cloudflare: Settings > Variables and Secrets, as secrets).
 *
 * Updating this script: Deploy > Manage deployments > edit (pencil) > Version: New version,
 * so the web app URL stays the same. Script properties take effect without redeploying.
 *
 * It only reads. Nothing on the website can change the Sheet through this feed.
 */
function doGet(e) {
  var expected = String(PropertiesService.getScriptProperties().getProperty('TOKEN') || '').trim();
  if (!expected) {
    return json_({ error: 'TOKEN script property is not set (Project Settings > Script Properties)' });
  }
  var supplied = String((e && e.parameter && e.parameter.token) || '').trim();
  if (supplied !== expected) {
    return json_({ error: 'unauthorized: token does not match the TOKEN script property' });
  }
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Inventory');
  if (!sheet) return json_({ error: 'Inventory tab not found' });

  var HEADER_ROW = 7; // SKU, Item, Type, ... (rows 1-5 are summary formulas)
  var lastRow = sheet.getLastRow();
  var values = sheet.getRange(HEADER_ROW, 1, Math.max(lastRow - HEADER_ROW + 1, 1), 16).getValues();
  var tz = Session.getScriptTimeZone();
  var rows = values
    .filter(function (r, i) { return i === 0 || String(r[0]).trim() !== ''; })
    .map(function (r) {
      return r.map(function (v) {
        return v instanceof Date ? Utilities.formatDate(v, tz, 'yyyy-MM-dd') : v;
      });
    });
  return json_({ updatedAt: new Date().toISOString(), values: rows });
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

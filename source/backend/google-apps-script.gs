// Saves each registration as a row in the Google Sheet this script is attached to.
const COLUMNS = ['id', 'name', 'phone', 'email', 'plan', 'goal', 'level', 'time', 'note'];

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const data = JSON.parse(e.postData.contents);
    if (data.website) return reply({ ok: false, error: 'Rejected' }); // bots fill the hidden field
    if (!data.consent || !String(data.name || '').trim() || !/^01[3-9]\d{8}$/.test(data.phone)) {
      return reply({ ok: false, error: 'Missing or invalid details' });
    }
    const book = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = book.getSheetByName('Registrations') || book.insertSheet('Registrations');
    if (sheet.getLastRow() === 0) sheet.appendRow(['Received', ...COLUMNS]);
    // the leading apostrophe keeps values as text: no formulas, and the first 0 of a mobile number stays
    sheet.appendRow([new Date(), ...COLUMNS.map((k) => "'" + String(data[k] || '').slice(0, 500))]);
    return reply({ ok: true });
  } catch (err) {
    return reply({ ok: false, error: 'Could not save' });
  } finally {
    lock.releaseLock();
  }
}

function reply(body) {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}

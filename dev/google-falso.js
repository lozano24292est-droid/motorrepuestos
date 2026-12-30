/* Imitación mínima de los servicios de Google para probar backend/Code.gs en la computadora. */
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');

module.exports = function crear() {
  const hojas = {}, props = {}, cache = {}, archivos = {}, registro = [];
  const hoja = filas => ({
    getDataRange: () => ({ getValues: () => filas.map(f => f.slice()) }),
    getRange: r => ({ setValues: v => v.forEach((f, i) => { filas[r - 1 + i] = f.slice(); }), setNumberFormats() {} }),
    getLastRow: () => filas.length, getMaxRows: () => 1e9, insertRowsAfter() {}, setFrozenRows() {}
  });
  const archivo = id => ({ getId: () => id, setSharing() {}, setTrashed() { delete archivos[id]; } });
  const ctx = {
    console, Date, JSON,
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: n => hojas[n] ? hoja(hojas[n]) : null, insertSheet: n => hoja(hojas[n] = []) }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = v; }, deleteProperty: k => { delete props[k]; } }) },
    CacheService: { getScriptCache: () => ({ get: k => cache[k] ?? null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; } }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Logger: { log: m => registro.push(m) },
    Utilities: {
      getUuid: () => crypto.randomUUID(), DigestAlgorithm: {}, Charset: {},
      computeDigest: (_, s) => crypto.createHash('sha256').update(s).digest(),
      base64Encode: b => Buffer.from(b).toString('base64'), base64Decode: s => Buffer.from(s, 'base64'),
      newBlob: (datos, tipo) => ({ datos, tipo })
    },
    DriveApp: {
      Access: {}, Permission: {},
      getFoldersByName: () => ({ hasNext: () => false }),
      createFolder: () => ({ createFile: blob => { const id = crypto.randomUUID(); archivos[id] = blob; return archivo(id); } }),
      getFileById: archivo
    },
    ContentService: { MimeType: {}, createTextOutput: t => ({ texto: t, setMimeType() { return this; } }) }
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'backend', 'Code.gs'), 'utf8'), ctx);
  ctx.instalar();
  return {
    ctx, registro, hojas, props, archivos,
    clave: () => props.claveInicial,
    pedir: cuerpo => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(cuerpo) } }).texto)
  };
};

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const { normalizeText } = require('../src/utils/text');
const { todayInSaoPaulo, dateInSaoPaulo } = require('../src/utils/time');
const { createBackup, pruneBackups } = require('../src/services/backup.service');
const { applyPackage, isProtected } = require('../src/services/update.service');

test('busca ignora acento e maiúsculas', () => {
  assert.equal(normalizeText('AÇÚCAR Mascavo'), 'acucar mascavo');
  assert.ok(normalizeText('Feijão Carioca').includes(normalizeText('feijao')));
});

test('fuso America/Sao_Paulo: 22h não vira dia seguinte', () => {
  // 2026-12-15T01:00Z = 2026-12-14 22:00 em São Paulo
  assert.equal(todayInSaoPaulo(new Date('2026-12-15T01:00:00Z')), '2026-12-14');
  assert.equal(dateInSaoPaulo('created_at'), "DATE(created_at, '-3 hours')");
});

test('backup datado com retenção, sem sobrescrever', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mercadinho-backup-'));
  const dbPath = path.join(dir, 'mercado.db');
  fs.writeFileSync(dbPath, 'dados');
  const backup = createBackup({ dbPath, backupDir: path.join(dir, 'backups'), retention: 2 });
  assert.ok(fs.existsSync(backup));
  assert.match(path.basename(backup), /^mercado-\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}/);
  for (let i = 0; i < 3; i++) {
    const old = path.join(dir, 'backups', `mercado-2020-01-0${i + 1}_00-00-00.db`);
    fs.writeFileSync(old, 'velho');
    const past = new Date(Date.now() - (10 - i) * 86400000);
    fs.utimesSync(old, past, past);
  }
  pruneBackups(path.join(dir, 'backups'), 2);
  assert.equal(fs.readdirSync(path.join(dir, 'backups')).length, 2);
  assert.equal(fs.readFileSync(dbPath, 'utf8'), 'dados');
});

test('caminhos protegidos nunca são sobrescritos', () => {
  assert.ok(isProtected('database/mercado.db'));
  assert.ok(isProtected('database/backups/mercado-x.db'));
  assert.ok(isProtected('backend/.env'));
  assert.ok(!isProtected('backend/src/server.js'));
});

function makeZip(files) {
  const chunks = [], central = [];
  let offset = 0;
  for (const [name, content] of Object.entries(files)) {
    const data = Buffer.from(content);
    const compressed = zlib.deflateRawSync(data);
    const nameBuf = Buffer.from(name);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4);
    local.writeUInt16LE(8, 8); local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(data.length, 22); local.writeUInt16LE(nameBuf.length, 26);
    chunks.push(local, nameBuf, compressed);
    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(20, 4); cen.writeUInt16LE(20, 6);
    cen.writeUInt16LE(8, 10); cen.writeUInt32LE(compressed.length, 20);
    cen.writeUInt32LE(data.length, 24); cen.writeUInt16LE(nameBuf.length, 28);
    cen.writeUInt32LE(offset, 42);
    central.push(cen, nameBuf);
    offset += local.length + nameBuf.length + compressed.length;
  }
  const centralBuf = Buffer.concat(central);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(Object.keys(files).length, 8);
  eocd.writeUInt16LE(Object.keys(files).length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...chunks, centralBuf, eocd]);
}

test('atualização válida preserva database e .env', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mercadinho-update-'));
  fs.mkdirSync(path.join(root, 'database'), { recursive: true });
  fs.mkdirSync(path.join(root, 'backend'), { recursive: true });
  fs.writeFileSync(path.join(root, 'database/mercado.db'), 'DADOS REAIS');
  fs.writeFileSync(path.join(root, 'backend/.env'), 'SEGREDO LOCAL');
  const zip = makeZip({
    'repo-main/backend/src/server.js': 'novo servidor',
    'repo-main/frontend/dist/index.html': '<html>novo</html>',
    'repo-main/INICIAR.bat': '@echo off',
    'repo-main/database/mercado.db': 'NAO PODE ENTRAR',
    'repo-main/backend/.env': 'NAO PODE ENTRAR'
  });
  let backupCalled = false;
  const result = applyPackage(zip, { root, backup: () => { backupCalled = true; return 'backup.db'; } });
  assert.ok(backupCalled);
  assert.ok(result.copied >= 3);
  assert.equal(fs.readFileSync(path.join(root, 'database/mercado.db'), 'utf8'), 'DADOS REAIS');
  assert.equal(fs.readFileSync(path.join(root, 'backend/.env'), 'utf8'), 'SEGREDO LOCAL');
  assert.equal(fs.readFileSync(path.join(root, 'backend/src/server.js'), 'utf8'), 'novo servidor');
});

test('ZIP inválido não aplica nada e backup que falha cancela', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mercadinho-update-'));
  assert.throws(() => applyPackage(Buffer.from('não é zip'), { root, backup: () => 'x' }), /ZIP inválido/);
  const zip = makeZip({
    'repo-main/backend/src/server.js': 'x',
    'repo-main/frontend/dist/index.html': 'x',
    'repo-main/INICIAR.bat': 'x'
  });
  assert.throws(
    () => applyPackage(zip, { root, backup: () => { throw new Error('sem espaço'); } }),
    /sem espaço/
  );
  assert.ok(!fs.existsSync(path.join(root, 'backend/src/server.js')));
});

const fs = require('fs');
const path = require('path');
const { timestampForFile } = require('../utils/time');

const DEFAULT_RETENTION = 30;

function pruneBackups(backupDir, retention = DEFAULT_RETENTION) {
  if (!fs.existsSync(backupDir)) return [];
  const files = fs.readdirSync(backupDir)
    .filter(name => /^mercado-\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}.*\.db$/.test(name))
    .map(name => ({ name, full: path.join(backupDir, name), mtime: fs.statSync(path.join(backupDir, name)).mtimeMs }))
    .sort((a, b) => b.mtime - a.mtime);
  const removed = [];
  for (const file of files.slice(retention)) {
    fs.unlinkSync(file.full);
    removed.push(file.full);
  }
  return removed;
}

function createBackup({ dbPath, backupDir, retention = DEFAULT_RETENTION, label = '' } = {}) {
  if (!dbPath || !fs.existsSync(dbPath)) {
    throw new Error('Banco de dados não encontrado para backup');
  }
  const dir = backupDir || path.join(path.dirname(dbPath), 'backups');
  fs.mkdirSync(dir, { recursive: true });
  const suffix = label ? `-${String(label).replace(/[^a-z0-9_-]/gi, '')}` : '';
  let target = path.join(dir, `mercado-${timestampForFile()}${suffix}.db`);
  let counter = 1;
  while (fs.existsSync(target)) {
    target = path.join(dir, `mercado-${timestampForFile()}${suffix}-${counter++}.db`);
  }
  const tmp = `${target}.tmp-${process.pid}`;
  fs.copyFileSync(dbPath, tmp);
  fs.renameSync(tmp, target);
  pruneBackups(dir, retention);
  return target;
}

module.exports = { createBackup, pruneBackups, DEFAULT_RETENTION };

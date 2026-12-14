const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.join(__dirname, '../../..');
const UPDATE_URL = process.env.UPDATE_ZIP_URL ||
  'https://codeload.github.com/CaahRocha/mercadinho-dois-irmaos/zip/refs/heads/main';
const REQUIRED_FILES = ['backend/src/server.js', 'frontend/dist/index.html', 'INICIAR.bat'];
const PROTECTED_PREFIXES = ['database/', '.git/', 'node_modules/', 'backend/node_modules/', 'frontend/node_modules/', 'logs/'];
const PROTECTED_FILES = new Set(['backend/.env', '.env', 'atualizacao.log']);

function logUpdate(message) {
  const line = `[${new Date().toISOString()}] ${message}\n`;
  try { fs.appendFileSync(path.join(ROOT, 'atualizacao.log'), line); } catch (_) {}
  console.log(message);
}

function isProtected(relativePath) {
  const rel = relativePath.replace(/\\/g, '/').replace(/^\.\//, '');
  return PROTECTED_FILES.has(rel) || PROTECTED_PREFIXES.some(prefix => rel.startsWith(prefix));
}

function safeJoin(base, relativePath) {
  const target = path.resolve(base, relativePath);
  if (target !== base && !target.startsWith(base + path.sep)) {
    throw new Error(`Caminho inválido no pacote: ${relativePath}`);
  }
  return target;
}

// Leitor ZIP mínimo (central directory), sem dependência nova.
function readZipEntries(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 22) throw new Error('ZIP inválido');
  let eocd = -1;
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65557); i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('ZIP inválido: fim do arquivo não encontrado');
  const count = buffer.readUInt16LE(eocd + 10);
  let offset = buffer.readUInt32LE(eocd + 16);
  const entries = [];
  for (let n = 0; n < count; n++) {
    if (buffer.readUInt32LE(offset) !== 0x02014b50) throw new Error('ZIP inválido: diretório corrompido');
    const method = buffer.readUInt16LE(offset + 10);
    const compressedSize = buffer.readUInt32LE(offset + 20);
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const localOffset = buffer.readUInt32LE(offset + 42);
    const name = buffer.toString('utf8', offset + 46, offset + 46 + nameLength);
    entries.push({ name, method, compressedSize, localOffset });
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

function extractEntry(buffer, entry) {
  const offset = entry.localOffset;
  if (buffer.readUInt32LE(offset) !== 0x04034b50) throw new Error('ZIP inválido: entrada corrompida');
  const nameLength = buffer.readUInt16LE(offset + 26);
  const extraLength = buffer.readUInt16LE(offset + 28);
  const start = offset + 30 + nameLength + extraLength;
  const compressed = buffer.subarray(start, start + entry.compressedSize);
  if (entry.method === 0) return Buffer.from(compressed);
  if (entry.method === 8) return zlib.inflateRawSync(compressed);
  throw new Error(`ZIP com método não suportado: ${entry.method}`);
}

function stripRootFolder(entries) {
  const names = entries.map(e => e.name.replace(/\\/g, '/'));
  const first = names.find(name => name.includes('/'));
  if (!first) return entries.map(e => ({ ...e, relative: e.name }));
  const root = first.split('/')[0] + '/';
  if (!names.every(name => name.startsWith(root))) {
    return entries.map(e => ({ ...e, relative: e.name.replace(/\\/g, '/') }));
  }
  return entries.map(e => ({ ...e, relative: e.name.replace(/\\/g, '/').slice(root.length) }));
}

function validatePackage(entries) {
  const files = entries.filter(e => e.relative && !e.relative.endsWith('/'));
  for (const required of REQUIRED_FILES) {
    if (!files.some(e => e.relative === required)) {
      throw new Error(`Pacote inválido: falta ${required}. Nada foi aplicado.`);
    }
  }
  for (const entry of files) safeJoin(ROOT, entry.relative);
  return files;
}

function applyPackage(buffer, { root = ROOT, backup } = {}) {
  const entries = stripRootFolder(readZipEntries(buffer));
  const files = validatePackage(entries);

  // Backup obrigatório: se falhar, não atualiza nada.
  if (typeof backup !== 'function') throw new Error('Backup obrigatório não configurado');
  const backupPath = backup();
  logUpdate(`Backup pré-atualização criado: ${backupPath}`);

  const staging = fs.mkdtempSync(path.join(root, '.atualizacao-'));
  try {
    for (const entry of files) {
      if (isProtected(entry.relative)) continue;
      const target = safeJoin(staging, entry.relative);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, extractEntry(buffer, entry));
    }
    let copied = 0;
    const copyTree = (dir) => {
      for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
        const source = path.join(dir, item.name);
        const relative = path.relative(staging, source).replace(/\\/g, '/');
        if (isProtected(relative)) continue;
        const target = safeJoin(root, relative);
        if (item.isDirectory()) {
          fs.mkdirSync(target, { recursive: true });
          copyTree(source);
        } else {
          fs.mkdirSync(path.dirname(target), { recursive: true });
          fs.copyFileSync(source, target);
          copied++;
        }
      }
    };
    copyTree(staging);
    logUpdate(`Atualização aplicada: ${copied} arquivos. Dados locais preservados.`);
    return { copied, backupPath };
  } finally {
    fs.rmSync(staging, { recursive: true, force: true });
  }
}

async function downloadPackage(url = UPDATE_URL) {
  const response = await fetch(url, { headers: { 'User-Agent': 'MercadinhoDoisIrmaos' } });
  if (!response.ok) throw new Error(`Falha ao baixar atualização (${response.status})`);
  return Buffer.from(await response.arrayBuffer());
}

async function updateSystem({ backup } = {}) {
  logUpdate('Iniciando atualização do sistema...');
  const buffer = await downloadPackage();
  const result = applyPackage(buffer, { backup });
  return { ...result, restartRequired: true };
}

module.exports = {
  updateSystem, applyPackage, readZipEntries, stripRootFolder,
  validatePackage, isProtected, logUpdate, UPDATE_URL
};

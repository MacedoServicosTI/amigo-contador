import Database from 'better-sqlite3'
import { app } from 'electron'
import path from 'path'

const dbPath = path.join(app.getPath('userData'), 'nfse_manager.sqlite')
const db = new Database(dbPath)

// Otimiza concorrência e performance no SQLite
db.pragma('journal_mode = WAL')

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS empresas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cnpj TEXT UNIQUE NOT NULL,
      razao_social TEXT NOT NULL,
      certificado_path TEXT NOT NULL,
      certificado_senha TEXT NOT NULL,
      ultimo_nsu INTEGER DEFAULT 0,
      pasta_destino TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notas_servico (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      empresa_id INTEGER NOT NULL,
      nsu INTEGER NOT NULL,
      chave_acesso TEXT UNIQUE NOT NULL,
      numero_nfse TEXT,
      data_emissao TEXT,
      cnpj_prestador TEXT,
      nome_prestador TEXT,
      cnpj_tomador TEXT,
      valor_servico REAL,
      xml_path TEXT NOT NULL,
      baixado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (empresa_id) REFERENCES empresas(id)
    );
  `)
}

export default db
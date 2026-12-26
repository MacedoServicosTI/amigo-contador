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
      competencia TEXT, -- Ex: '2026-11'
      tipo TEXT,        -- Ex: 'Prestados' ou 'Tomados'
      cnpj_prestador TEXT,
      nome_prestador TEXT,
      cnpj_tomador TEXT,
      nome_tomador TEXT,
      valor_servico REAL,
      xml_path TEXT,
      baixado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
      status TEXT DEFAULT 'Ativa',
  FOREIGN KEY (empresa_id) REFERENCES empresas(id)
);

CREATE TABLE IF NOT EXISTS eventos_nfse (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  empresa_id INTEGER NOT NULL,
  nota_id INTEGER,
  nsu INTEGER NOT NULL,
  chave_acesso_nfse TEXT NOT NULL,
  codigo_evento TEXT NOT NULL,      -- Ex: 'e101101', 'e105102', 'e101103'
  descricao_evento TEXT NOT NULL,   -- Ex: 'Cancelamento de NFS-e'
  status_aplicado TEXT,             -- Ex: 'Cancelada', 'Substituída'
  data_evento TEXT,                 -- Data/hora do evento no XML (dhEvento / dhProc)
  protocolo TEXT,                   -- Número do protocolo/registro se houver
  motivo TEXT,                      -- Justificativa/motivo do cancelamento/substituição
  chave_substituta TEXT,            -- Chave da nova NFS-e quando for substituição
  xml_path TEXT,                    -- Caminho do XML do evento salvo em disco
  registrado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (empresa_id) REFERENCES empresas(id),
  FOREIGN KEY (nota_id) REFERENCES notas_servico(id)
);

CREATE INDEX IF NOT EXISTS idx_eventos_chave_nfse ON eventos_nfse(chave_acesso_nfse);
CREATE INDEX IF NOT EXISTS idx_eventos_empresa ON eventos_nfse(empresa_id);
  `)
}

export default db

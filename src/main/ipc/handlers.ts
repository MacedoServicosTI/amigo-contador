import { ipcMain, dialog } from 'electron'
import db from '../database/db'
import { sincronizarNotasEmpresa } from '../services/nfseAdnService'

export function registerIpcHandlers(): void {
  // Abrir seletor de arquivo para o Certificado .pfx ou pasta
  ipcMain.handle('dialog:selecionarArquivo', async (_event, extensoes: string[]) => {
    const res = await dialog.showOpenDialog({
      properties: ['openFile'],
      filters: [{ name: 'Certificado Digital', extensions: extensoes }]
    })
    return res.canceled ? null : res.filePaths[0]
  })

  ipcMain.handle('dialog:selecionarPasta', async () => {
    const res = await dialog.showOpenDialog({ properties: ['openDirectory'] })
    return res.canceled ? null : res.filePaths[0]
  })

  // Listar notas salvas no SQLite
  ipcMain.handle('notas:listar', (_event, empresaId: number) => {
    return db
      .prepare('SELECT * FROM notas_servico WHERE empresa_id = ? ORDER BY nsu DESC')
      .all(empresaId)
  })

  // Disparar sincronização com a API do Governo
  ipcMain.handle('notas:sincronizar', async (_event, empresaId: number) => {
    return await sincronizarNotasEmpresa(empresaId)
  })

  // Em src/main/ipc/handlers.ts, adicione:
ipcMain.handle('empresa:salvar', (_event, dados) => {
  const stmt = db.prepare(`
    INSERT INTO empresas (cnpj, razao_social, certificado_path, certificado_senha, pasta_destino)
    VALUES (@cnpj, @razao_social, @certificado_path, @certificado_senha, @pasta_destino)
    ON CONFLICT(cnpj) DO UPDATE SET
      razao_social = @razao_social,
      certificado_path = @certificado_path,
      certificado_senha = @certificado_senha,
      pasta_destino = @pasta_destino
  `);
  return stmt.run(dados);
});

 ipcMain.handle('empresa:listar', () => {
  return db.prepare('SELECT id, cnpj, razao_social, pasta_destino FROM empresas').all();
});
}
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
}
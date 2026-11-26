import { contextBridge, ipcRenderer } from 'electron'

const api = {
  selecionarCertificado: () => ipcRenderer.invoke('dialog:selecionarArquivo', ['pfx', 'p12']),
  selecionarPasta: () => ipcRenderer.invoke('dialog:selecionarPasta'),
  listarNotas: (empresaId: number) => ipcRenderer.invoke('notas:listar', empresaId),
  sincronizarNotas: (empresaId: number) => ipcRenderer.invoke('notas:sincronizar', empresaId)
}

contextBridge.exposeInMainWorld('api', api)
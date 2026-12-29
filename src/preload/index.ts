import { contextBridge, ipcRenderer } from 'electron'

const api = {
  selecionarCertificado: () => ipcRenderer.invoke('dialog:selecionarArquivo', ['pfx', 'p12']),
  selecionarPasta: () => ipcRenderer.invoke('dialog:selecionarPasta'),
  listarNotas: (empresaId: number) => ipcRenderer.invoke('notas:listar', empresaId),
  sincronizarNotas: (empresaId: number) => ipcRenderer.invoke('notas:sincronizar', empresaId),
  salvarEmpresa: (dados: any) => ipcRenderer.invoke('empresa:salvar', dados),
  listarEmpresas: () => ipcRenderer.invoke('empresa:listar'),
  selecionarArquivo: (extensoes: string[]) => ipcRenderer.invoke('dialog:selecionarArquivo', extensoes),
  buscarRelatorioNotas: (filtros: any) => ipcRenderer.invoke('relatorio:buscar-notas', filtros),
  exportarRelatorioExcel: (filtros: any) => ipcRenderer.invoke('relatorio:exportar-excel', filtros),
  exportarRelatorioPdf: (filtros: any) => ipcRenderer.invoke('relatorio:exportar-pdf', filtros),
  obterMetricasDashboard: (filtros?: { empresaId?: number | null; competencia?: string | null }) => ipcRenderer.invoke('dashboard:obter-metricas', filtros)
}

contextBridge.exposeInMainWorld('api', api)
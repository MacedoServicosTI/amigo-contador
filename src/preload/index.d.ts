import { ElectronAPI } from '@electron-toolkit/preload'

declare global {
  interface Window {
    electron: ElectronAPI
    api: {
      buscarRelatorioNotas: (filtros: {
      empresaId?: number | ''
      tipo?: 'Prestados' | 'Tomados' | ''
      competencia?: string
    }) => Promise<{
      notas: any[]
      resumo: { quantidade: number; valorTotal: number }
    }>
    }
  }
}

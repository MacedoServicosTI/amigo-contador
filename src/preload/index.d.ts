import { ElectronAPI } from '@electron-toolkit/preload'

declare global {
  interface Window {
    electron: ElectronAPI

    api: {
      selecionarCertificado: () => Promise<string | null>
      selecionarPasta: () => Promise<string | null>

      listarNotas: (empresaId: number) => Promise<any[]>
      sincronizarNotas: (empresaId: number) => Promise<any>

      salvarEmpresa: (dados: any) => Promise<any>
      listarEmpresas: () => Promise<any[]>

      selecionarArquivo: (extensoes: string[]) => Promise<string | null>

      buscarRelatorioNotas: (filtros: any) => Promise<any>

      exportarRelatorioExcel: (filtros: any) => Promise<any>
      exportarRelatorioPdf: (filtros: any) => Promise<any>

      obterMetricasDashboard: (filtros?: {
        empresaId?: number | null
        competencia?: string | null
      }) => Promise<any>
    }
  }
}
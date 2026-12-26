import { ipcMain, dialog, BrowserWindow, shell, app } from 'electron'
import path from 'path'
import db from '../database/db'
import ExcelJS from 'exceljs'
import fs from 'fs'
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

  interface FiltrosRelatorio {
    empresaId?: number | ''
    tipo?: 'Prestados' | 'Tomados' | ''
    competencia?: string // Formato 'YYYY-MM'
  }

  function consultarNotasFiltradas(filtros: FiltrosRelatorio) {
  const condicoes: string[] = []
  const parametros: any[] = []

  if (filtros.empresaId) {
    condicoes.push('n.empresa_id = ?')
    parametros.push(filtros.empresaId)
  }
  if (filtros.tipo) {
    condicoes.push('n.tipo = ?')
    parametros.push(filtros.tipo)
  }
  if (filtros.competencia) {
    condicoes.push('n.competencia = ?')
    parametros.push(filtros.competencia)
  }

  const whereClause = condicoes.length > 0 ? `WHERE ${condicoes.join(' AND ')}` : ''

  const notas = db.prepare(`
    SELECT 
      n.*,
      e.razao_social AS empresa_nome,
      e.cnpj AS empresa_cnpj
    FROM notas_servico n
    INNER JOIN empresas e ON e.id = n.empresa_id
    ${whereClause}
    ORDER BY n.data_emissao DESC, n.numero_nfse DESC
  `).all(...parametros) as any[]

  const notasValidas = notas.filter(
    item => item.status !== 'Cancelada' && item.status !== 'Substituída'
  )

  const valorPrestados = notasValidas
    .filter(item => item.tipo === 'Prestados')
    .reduce((acc, item) => acc + (Number(item.valor_servico) || 0), 0)
  
  const valorTomados = notasValidas
    .filter(item => item.tipo === 'Tomados')
    .reduce((acc, item) => acc + (Number(item.valor_servico) || 0), 0)

  const valorTotal = valorPrestados + valorTomados
  return {
    notas,
    resumo: {
      quantidade: notas.length,
      valorPrestados,
      valorTomados,
      valorTotal
    }
  }
}

ipcMain.handle('relatorio:buscar-notas', (_event, filtros) => {
  return consultarNotasFiltradas(filtros)
})

ipcMain.handle('notas:listar-eventos', (_event, chaveAcesso: string) => {
  return db.prepare(`
    SELECT *
    FROM eventos_nfse
    WHERE chave_acesso_nfse = ?
    ORDER BY data_evento DESC, id DESC
  `).all(chaveAcesso)
})

// 2. HANDLER PARA EXPORTAR EXCEL (.xlsx)
ipcMain.handle('relatorio:exportar-excel', async (_event, filtros) => {
  const { notas, resumo } = consultarNotasFiltradas(filtros)
  if (!notas.length) return { sucesso: false, mensagem: 'Nenhum dado para exportar.' }

  const { filePath, canceled } = await dialog.showSaveDialog({
    title: 'Salvar Relatório em Excel',
    defaultPath: `Relatorio_NFSe_${filtros.competencia || 'Geral'}.xlsx`,
    filters: [{ name: 'Planilha Excel', extensions: ['xlsx'] }]
  })

  if (canceled || !filePath) return { sucesso: false }

  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('Notas de Serviço')

  sheet.columns = [
    { header: 'Competência', key: 'competencia', width: 14 },
    { header: 'Tipo', key: 'tipo', width: 14 },
    { header: 'Nº NFS-e', key: 'numero_nfse', width: 15 },
    { header: 'Data Emissão', key: 'data_emissao', width: 18 },
    { header: 'Empresa', key: 'empresa_nome', width: 32 },
    { header: 'CNPJ Prestador', key: 'cnpj_prestador', width: 18 },
    { header: 'Prestador', key: 'nome_prestador', width: 32 },
    { header: 'CNPJ Tomador', key: 'cnpj_tomador', width: 18 },
    { header: 'Tomador', key: 'nome_tomador', width: 32 },
    { header: 'Valor Serviço (R$)', key: 'valor_servico', width: 20 }
  ]

  // Estilo do cabeçalho
  sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } }
  sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } }

  // Adiciona as linhas
  notas.forEach((n) => {
    sheet.addRow({
      competencia: n.competencia || '-',
      tipo: n.tipo || 'Outros',
      numero_nfse: n.numero_nfse || '-',
      data_emissao: n.data_emissao ? n.data_emissao.slice(0, 10) : '-',
      empresa_nome: n.empresa_nome,
      cnpj_prestador: n.cnpj_prestador || '-',
      nome_prestador: n.nome_prestador || '-',
      cnpj_tomador: n.cnpj_tomador || '-',
      nome_tomador: n.nome_tomador || '-',
      valor_servico: Number(n.valor_servico || 0)
    })
  })

  // Formata coluna de moeda
  sheet.getColumn('valor_servico').numFmt = 'R$ #,##0.00'

  // Linha de Total no final
  const totalRow = sheet.addRow({
    competencia: 'TOTAL',
    tipo: `${resumo.quantidade} nota(s)`,
    valor_servico: resumo.valorTotal
  })
  totalRow.font = { bold: true }

  await workbook.xlsx.writeFile(filePath)
  shell.openPath(filePath) // Abre o arquivo automaticamente após salvar
  return { sucesso: true, caminho: filePath }
})

// 3. HANDLER PARA EXPORTAR PDF (.pdf)
ipcMain.handle('relatorio:exportar-pdf', async (_event, filtros) => {
  const { notas, resumo } = consultarNotasFiltradas(filtros)
  if (!notas.length) return { sucesso: false, mensagem: 'Nenhum dado para exportar.' }

  const { filePath, canceled } = await dialog.showSaveDialog({
    title: 'Salvar Relatório em PDF',
    defaultPath: `Relatorio_NFSe_${filtros.competencia || 'Geral'}.pdf`,
    filters: [{ name: 'Documento PDF', extensions: ['pdf'] }]
  })

  if (canceled || !filePath) return { sucesso: false }

  const linhasHtml = notas.map(n => `
    <tr>
      <td>${n.competencia || '-'}</td>
      <td>${n.tipo || '-'}</td>
      <td>${n.numero_nfse || '-'}</td>
      <td>${n.empresa_nome || '-'}</td>
      <td>${n.nome_prestador || '-'}</td>
      <td>${n.nome_tomador || '-'}</td>
      <td style="text-align: right;">${Number(n.valor_servico || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
    </tr>
  `).join('')

  const htmlContent = `
    <html>
    <head>
      <meta charset="UTF-8">
      <style>
        body { font-family: Arial, sans-serif; font-size: 10px; color: #1e293b; margin: 20px; }
        h1 { font-size: 16px; margin-bottom: 4px; color: #0f172a; }
        .sub { font-size: 11px; color: #64748b; margin-bottom: 16px; }
        table { width: 100%; border-collapse: collapse; margin-top: 10px; }
        th { background-color: #1e293b; color: white; text-align: left; padding: 6px; font-size: 10px; }
        td { border-bottom: 1px solid #e2e8f0; padding: 6px; }
        tr:nth-child(even) { background-color: #f8fafc; }
        .resumo { margin-top: 16px; text-align: right; font-size: 12px; font-weight: bold; }
      </style>
    </head>
    <body>
      <h1>Relatório de Notas Fiscais de Serviço (NFS-e)</h1>
      <div class="sub">
        Competência: <strong>${filtros.competencia || 'Todas'}</strong> | 
        Tipo: <strong>${filtros.tipo || 'Todos'}</strong> | 
        Gerado em: ${new Date().toLocaleDateString('pt-BR')}
      </div>
      <table>
        <thead>
          <tr>
            <th>Comp.</th>
            <th>Tipo</th>
            <th>Nº NFS-e</th>
            <th>Empresa</th>
            <th>Prestador</th>
            <th>Tomador</th>
            <th style="text-align: right;">Valor</th>
          </tr>
        </thead>
        <tbody>${linhasHtml}</tbody>
      </table>
      <div class="resumo">
        Total de Notas: ${resumo.quantidade} &nbsp;|&nbsp; 
        Valor Total: ${resumo.valorTotal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
      </div>
    </body>
    </html>
  `

  // 1. Cria um arquivo HTML temporário na pasta do sistema
  const tempHtmlPath = path.join(app.getPath('temp'), `relatorio_temp_${Date.now()}.html`)
  fs.writeFileSync(tempHtmlPath, htmlContent, 'utf-8')

  // 2. Abre a janela oculta carregando o arquivo físico local (evita o problema da URI data:text)
  const pdfWindow = new BrowserWindow({ show: false })
  await pdfWindow.loadFile(tempHtmlPath)
  
  const pdfBuffer = await pdfWindow.webContents.printToPDF({
    landscape: true,
    printBackground: true,
    pageSize: 'A4'
  })

  fs.writeFileSync(filePath, pdfBuffer)
  pdfWindow.close()

  // Remove o arquivo HTML temporário criado
  try { fs.unlinkSync(tempHtmlPath) } catch {}

  shell.openPath(filePath)

  return { sucesso: true, caminho: filePath }
})
}
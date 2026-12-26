import https from 'node:https'
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import axios from 'axios'
import { XMLParser } from 'fast-xml-parser'
import db from '../database/db'

interface Empresa {
  id: number
  cnpj: string
  certificado_path: string
  certificado_senha: string
  ultimo_nsu: number
  pasta_destino: string
}

const parser = new XMLParser({
  ignoreAttributes: false,
  parseTagValue: false,
  trimValues: true,
  removeNSPrefix: true // Essencial para ler tags sem falhas de namespace
})

export async function sincronizarNotasEmpresa(empresaId: number) {
  
  const empresa = db
    .prepare('SELECT * FROM empresas WHERE id = ?')
    .get(empresaId) as Empresa | undefined

  if (!empresa) throw new Error('Empresa não encontrada.')
  let maiorNsu = empresa.ultimo_nsu  
  try {
  // Configuração do mTLS com o Certificado A1 (.pfx)
  const httpsAgent = new https.Agent({
    pfx: fs.readFileSync(empresa.certificado_path),
    passphrase: empresa.certificado_senha,
    minVersion: 'TLSv1.2',
    rejectUnauthorized: false
  })

  // Garante que o CNPJ esteja limpo (sem máscara) caso seja enviado na query
  const cnpjLimpoEmpresa = empresa.cnpj.replace(/\D/g, '')
  const url = `https://adn.nfse.gov.br/contribuintes/DFe/${empresa.ultimo_nsu}?cnpjConsulta=${cnpjLimpoEmpresa}`

  const response = await axios.get(url, {
    httpsAgent,
    headers: { 'Accept': 'application/json' }
  })
  console.log(response)
  const { StatusProcessamento, LoteDFe } = response.data

  if (StatusProcessamento !== 'DOCUMENTOS_LOCALIZADOS' || !LoteDFe?.length) {
    return { baixadas: 0, ultimoNsu: empresa.ultimo_nsu }
  }
  
  let contador = 0

  const insertNota = db.prepare(`
    INSERT OR IGNORE INTO notas_servico 
    (empresa_id, nsu, chave_acesso, numero_nfse, data_emissao, competencia, tipo, cnpj_prestador, nome_prestador, cnpj_tomador, nome_tomador, valor_servico, xml_path)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)

  const buscarNotaPorChave = db.prepare(`
  SELECT id FROM notas_servico WHERE chave_acesso = ?
  `)

  const insertEvento = db.prepare(`
  INSERT INTO eventos_nfse (
    empresa_id, nota_id, nsu, chave_acesso_nfse, codigo_evento,
    descricao_evento, status_aplicado, data_evento, protocolo,
    motivo, chave_substituta, xml_path
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)

  const updateStatusNota = db.prepare(`
    UPDATE notas_servico
       SET status = ?
     WHERE chave_acesso = ?
  `)

  const notasDocs = LoteDFe.filter((doc: any) =>
  doc.TipoDocumento === 'NFSE' || doc.TipoDocumento === 'DFE'
  )

const eventosDocs = LoteDFe.filter((doc: any) =>
  doc.TipoDocumento === 'EVENTO'
)

const outrosDocs = LoteDFe.filter((doc: any) =>
  doc.TipoDocumento !== 'NFSE' &&
  doc.TipoDocumento !== 'DFE' &&
  doc.TipoDocumento !== 'EVENTO'
)

const loteOrdenado = [...notasDocs, ...eventosDocs, ...outrosDocs]

  for (const doc of loteOrdenado) {
  const nsuAtual = Number(doc.NSU)
  if (nsuAtual > maiorNsu) maiorNsu = nsuAtual

  const xmlBuffer = zlib.gunzipSync(Buffer.from(doc.ArquivoXml, 'base64'))
  const xmlString = xmlBuffer.toString('utf-8')
  const parsed = parser.parse(xmlString)
  console.log(doc.TipoDocumento, doc);
  switch (doc.TipoDocumento) {
    case 'NFSE':
    case 'DFE': {
      const infNFSe = parsed?.NFSe?.infNFSe || {}
      const dps = infNFSe?.DPS?.infDPS || {}

      // 1. Competência (YYYY-MM)
      const dataCompetenciaRaw = dps?.dCompet || infNFSe?.dhProc || ''
      const competencia = dataCompetenciaRaw.length >= 7
        ? dataCompetenciaRaw.substring(0, 7)
        : 'Sem-Competencia'

      // 2. Extração de Prestador e Tomador
      const cnpjPrestador = String(infNFSe?.emit?.CNPJ || dps?.prest?.CNPJ || '').replace(/\D/g, '')
      const nomePrestador = String(infNFSe?.emit?.xNome || dps?.prest?.xNome || '')

      const cnpjTomador = String(dps?.toma?.CNPJ || infNFSe?.toma?.CNPJ || '').replace(/\D/g, '')
      const nomeTomador = String(dps?.toma?.xNome || infNFSe?.toma?.xNome || '')

      // 3. Classificação Prestados vs Tomados
      const cnpjLimpoEmpresa = empresa.cnpj.replace(/\D/g, '')
      let subpastaTipo = 'Outros'
      if (cnpjPrestador === cnpjLimpoEmpresa) {
        subpastaTipo = 'Prestados'
      } else if (cnpjTomador === cnpjLimpoEmpresa) {
        subpastaTipo = 'Tomados'
      }

      // 4. Salvamento do XML em disco
      const diretorioFinal = path.join(empresa.pasta_destino, competencia, subpastaTipo)
      fs.mkdirSync(diretorioFinal, { recursive: true })

      const numeroNota = infNFSe?.nNFSe || doc.NSU
      const nomeArquivo = `NFSe_${numeroNota}_${doc.ChaveAcesso}.xml`
      const arquivoDestino = path.join(diretorioFinal, nomeArquivo)
      fs.writeFileSync(arquivoDestino, xmlString, 'utf-8')

      // 5. Execução do INSERT no SQLite
      insertNota.run(
        empresa.id,
        nsuAtual,
        doc.ChaveAcesso,
        String(numeroNota),
        String(infNFSe.dhProc || dps.dCompet || ''),
        competencia,
        subpastaTipo,
        cnpjPrestador,
        nomePrestador,
        cnpjTomador,
        nomeTomador,
        Number(infNFSe.valores?.vLiq || infNFSe.valores?.vServ || 0),
        arquivoDestino
      )
      contador++
      break
    }

    case 'EVENTO': {
      const infEvento = parsed?.evento?.infEvento || parsed?.pedRegEvento?.infPedReg || {}
      const pedReg = infEvento?.pedRegEvento?.infPedReg || infEvento

      const chaveNotaAlvo = String(
        infEvento?.chNFSe || pedReg?.chNFSe || doc.ChaveAcesso || ''
      ).trim()

      let codigoEvento = 'OUTRO'
      let descricaoEvento = 'Evento NFS-e'
      let novoStatus: string | null = null
      let detalheBloco: any = {}

      if (pedReg?.e101101) {
        codigoEvento = 'e101101'
        descricaoEvento = 'Cancelamento de NFS-e'
        novoStatus = 'Cancelada'
        detalheBloco = pedReg.e101101
      } else if (pedReg?.e105102) {
        codigoEvento = 'e105102'
        descricaoEvento = 'Cancelamento por Substituição'
        novoStatus = 'Substituída'
        detalheBloco = pedReg.e105102
      } else if (pedReg?.e101103) {
        codigoEvento = 'e101103'
        descricaoEvento = 'Cancelamento por Ofício'
        novoStatus = 'Cancelada por Ofício'
        detalheBloco = pedReg.e101103
      } else if (pedReg?.e202201) {
        codigoEvento = 'e202201'
        descricaoEvento = 'Confirmação do Prestador/Tomador'
        detalheBloco = pedReg.e202201
      } else if (pedReg?.e203202) {
        codigoEvento = 'e203202'
        descricaoEvento = 'Rejeição do Prestador/Tomador'
        detalheBloco = pedReg.e203202
      }

      const dataEvento = String(
        infEvento?.dhEvento || pedReg?.dhEvento || infEvento?.dhProc || ''
      )
      const protocolo = String(
        parsed?.evento?.infEvento?.nProt || detalheBloco?.nProt || ''
      )
      const motivo = String(
        detalheBloco?.xMotivo || detalheBloco?.xJust || detalheBloco?.motivo || ''
      )
      const chaveSubstituta = String(
        detalheBloco?.chSubstituta || detalheBloco?.chNFSeSubst || ''
      )

      const competenciaEvento = dataEvento.length >= 7 ? dataEvento.substring(0, 7) : 'Sem-Competencia'
      const dirEventos = path.join(empresa.pasta_destino, competenciaEvento, 'Eventos')
      fs.mkdirSync(dirEventos, { recursive: true })

      const nomeArquivoEvento = `Evento_${codigoEvento}_${chaveNotaAlvo || 'sem_chave'}_${nsuAtual}.xml`
      const caminhoXmlEvento = path.join(dirEventos, nomeArquivoEvento)
      fs.writeFileSync(caminhoXmlEvento, xmlString, 'utf-8')

      const notaExistente = chaveNotaAlvo
        ? (buscarNotaPorChave.get(chaveNotaAlvo) as { id: number } | undefined)
        : undefined

      insertEvento.run(
        empresa.id,
        notaExistente?.id ?? null,
        nsuAtual,
        chaveNotaAlvo,
        codigoEvento,
        descricaoEvento,
        novoStatus,
        dataEvento || null,
        protocolo || null,
        motivo || null,
        chaveSubstituta || null,
        caminhoXmlEvento
      )

      if (novoStatus && chaveNotaAlvo) {
        updateStatusNota.run(novoStatus, chaveNotaAlvo)
      }
      break
    }

    default:
      console.log(`TipoDocumento não tratado (${doc.TipoDocumento}) no NSU ${nsuAtual}`)
      break
  }
  
  }
  // Atualiza o último NSU processado com sucesso no SQLite
  db.prepare('UPDATE empresas SET ultimo_nsu = ? WHERE id = ?').run(maiorNsu, empresa.id)

  return { baixadas: contador, ultimoNsu: maiorNsu }
  } catch (error: any) {
      // TRATAMENTO ESPECÍFICO PARA O 404
      if (error.response && error.response.status === 404) {
        console.log(`NSU ${empresa.ultimo_nsu} não encontrado (404). A sincronização atingiu o final da fila.`)
      }

      // Se for outro tipo de erro (ex: 500, falha de rede, certificado inválido)
      console.error(`Erro ao buscar NSU ${empresa.ultimo_nsu}:`, error.message)
      throw new Error(`Falha na comunicação com o ADN no NSU ${maiorNsu}: ${error.message}`)
    }
  
}
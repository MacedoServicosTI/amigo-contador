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

export async function sincronizarNotasEmpresa(empresaId: number) {
  const empresa = db
    .prepare('SELECT * FROM empresas WHERE id = ?')
    .get(empresaId) as Empresa | undefined

  if (!empresa) throw new Error('Empresa não encontrada.')

  const httpsAgent = new https.Agent({
    pfx: fs.readFileSync(empresa.certificado_path),
    passphrase: empresa.certificado_senha,
    minVersion: 'TLSv1.2', // Garante compatibilidade com o protocolo da SEFIN
    rejectUnauthorized: false
  })

  const url = `https://adn.nfse.gov.br/contribuintes/DFe/${empresa.ultimo_nsu}?cnpjConsulta=${empresa.cnpj}`
  const response = await axios.get(url, { httpsAgent })
  console.log(response)
  const { StatusProcessamento, LoteDFe } = response.data

  if (StatusProcessamento !== 'DOCUMENTOS_LOCALIZADOS' || !LoteDFe?.length) {
    return { baixadas: 0, ultimoNsu: empresa.ultimo_nsu }
  }

  const parser = new XMLParser({ ignoreAttributes: false })
  let maiorNsu = empresa.ultimo_nsu
  let contador = 0

  const insertNota = db.prepare(`
    INSERT OR IGNORE INTO notas_servico 
    (empresa_id, nsu, chave_acesso, numero_nfse, data_emissao, cnpj_prestador, nome_prestador, valor_servico, xml_path)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)

  for (const doc of LoteDFe) {
    const nsuAtual = Number(doc.NSU)
    if (nsuAtual > maiorNsu) maiorNsu = nsuAtual

    // Descompacta Base64 -> GZip -> XML UTF-8
    const xmlBuffer = zlib.gunzipSync(Buffer.from(doc.ArquivoXml, 'base64'))
    const xmlString = xmlBuffer.toString('utf-8')

    // Salva o arquivo XML em disco
    fs.mkdirSync(empresa.pasta_destino, { recursive: true })
    const arquivoDestino = path.join(empresa.pasta_destino, `${doc.ChaveAcesso}.xml`)
    fs.writeFileSync(arquivoDestino, xmlString, 'utf-8')

    // Faz o parse básico para exibir na tabela do Vue
    const parsed = parser.parse(xmlString)
    const infNFSe = parsed?.NFSe?.infNFSe || {}

    insertNota.run(
      empresa.id,
      nsuAtual,
      doc.ChaveAcesso,
      infNFSe.nNFSe || '',
      infNFSe.dhProc || '',
      infNFSe.emit?.CNPJ || '',
      infNFSe.emit?.xNome || '',
      Number(infNFSe.valores?.vLiq || 0),
      arquivoDestino
    )
    contador++
  }

  // Atualiza o último NSU da empresa no SQLite
  db.prepare('UPDATE empresas SET ultimo_nsu = ? WHERE id = ?').run(maiorNsu, empresa.id)

  return { baixadas: contador, ultimoNsu: maiorNsu }
}
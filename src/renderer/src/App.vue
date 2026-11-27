<script setup lang="ts">
import { ref, onMounted } from 'vue'

const abaAtiva = ref<'sincronizar' | 'empresas'>('sincronizar')

// --- ESTADO: EMPRESAS ---
const empresas = ref<any[]>([])
const empresaSelecionadaId = ref<number | null>(null)
const formEmpresa = ref({
  cnpj: '',
  razao_social: '',
  certificado_path: '',
  certificado_senha: '',
  pasta_destino: ''
})
const mensagemEmpresa = ref('')

// --- ESTADO: NOTAS / SINCRONIZAÇÃO ---
const notas = ref<any[]>([])
const carregando = ref(false)
const mensagemSync = ref('')

async function carregarEmpresas() {
  empresas.value = await window.api.listarEmpresas()
  if (empresas.value.length > 0 && !empresaSelecionadaId.value) {
    empresaSelecionadaId.value = empresas.value[0].id
    carregarNotas()
  }
}

async function selecionarCertificado() {
  const caminho = await window.api.selecionarCertificado(['pfx', 'p12'])
  if (caminho) formEmpresa.value.certificado_path = caminho
}

async function selecionarPastaDestino() {
  const caminho = await window.api.selecionarPasta()
  if (caminho) formEmpresa.value.pasta_destino = caminho
}

async function salvarEmpresa() {
  try {
    const dadosLimpos = JSON.parse(JSON.stringify(formEmpresa.value))

    await window.api.salvarEmpresa(dadosLimpos)
    
    mensagemEmpresa.value = 'Empresa salva com sucesso!'
    formEmpresa.value = { cnpj: '', razao_social: '', certificado_path: '', certificado_senha: '', pasta_destino: '' }
    await carregarEmpresas()
  } catch (err: any) {
    mensagemEmpresa.value = `Erro ao salvar: ${err.message}`
  }
}

async function carregarNotas() {
  if (!empresaSelecionadaId.value) return
  notas.value = await window.api.listarNotas(empresaSelecionadaId.value)
}

async function sincronizar() {
  if (!empresaSelecionadaId.value) return
  carregando.value = true
  mensagemSync.value = 'Conectando ao Ambiente Nacional (ADN)...'
  try {
    const res = await window.api.sincronizarNotas(empresaSelecionadaId.value)
    mensagemSync.value = `Sincronização concluída! ${res.baixadas} nova(s) nota(s) baixada(s).`
    await carregarNotas()
  } catch (err: any) {
    mensagemSync.value = `Erro na sincronização: ${err.message}`
  } finally {
    carregando.value = false
  }
}

onMounted(() => {
  carregarEmpresas()
})
</script>

<template>
  <div class="flex h-screen w-screen bg-slate-100 text-slate-800 font-sans">
    <!-- Menu Lateral -->
    <aside class="w-64 bg-slate-900 text-slate-300 flex flex-col justify-between">
      <div>
        <div class="p-6 border-b border-slate-800">
          <h2 class="text-lg font-bold text-white tracking-wide">NFS-e Desktop</h2>
          <p class="text-xs text-slate-400 mt-1">Baixa Automática Nacional</p>
        </div>
        <nav class="p-4 space-y-1">
          <button
            @click="abaAtiva = 'sincronizar'"
            class="w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium transition-colors"
            :class="abaAtiva === 'sincronizar' ? 'bg-blue-600 text-white' : 'hover:bg-slate-800 hover:text-white'"
          >
            📥 Sincronizar Notas
          </button>
          <button
            @click="abaAtiva = 'empresas'"
            class="w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium transition-colors"
            :class="abaAtiva === 'empresas' ? 'bg-blue-600 text-white' : 'hover:bg-slate-800 hover:text-white'"
          >
            🏢 Cadastrar Empresa
          </button>
        </nav>
      </div>
      <div class="p-4 border-t border-slate-800 text-xs text-slate-500 text-center">
        v1.0.0 • Electron + Vite
      </div>
    </aside>

    <!-- Conteúdo Principal -->
    <main class="flex-1 overflow-y-auto p-8">
      
      <!-- TELA 1: SINCRONIZAR NOTAS -->
      <div v-if="abaAtiva === 'sincronizar'">
        <div class="flex items-center justify-between mb-6">
          <div>
            <h1 class="text-2xl font-bold text-slate-900">Sincronização de Notas</h1>
            <p class="text-sm text-slate-500">Baixe os XMLs de serviços tomados e emitidos</p>
          </div>
          
          <div class="flex items-center gap-3">
            <select
              v-model="empresaSelecionadaId"
              @change="carregarNotas"
              class="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm focus:ring-2 focus:ring-blue-500 outline-none"
            >
              <option v-for="emp in empresas" :value="emp.id" :key="emp.id">
                {{ emp.razao_social }} ({{ emp.cnpj }})
              </option>
            </select>

            <button
              @click="sincronizar"
              :disabled="carregando || !empresaSelecionadaId"
              class="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 transition-colors shadow-sm"
            >
              {{ carregando ? 'Baixando...' : 'Sincronizar Agora' }}
            </button>
          </div>
        </div>

        <div v-if="mensagemSync" class="mb-4 rounded-lg bg-blue-50 border border-blue-200 p-3 text-sm text-blue-800">
          {{ mensagemSync }}
        </div>

        <div class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <table class="w-full text-left text-sm">
            <thead class="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
              <tr>
                <th class="px-4 py-3">NSU</th>
                <th class="px-4 py-3">Número</th>
                <th class="px-4 py-3">Prestador</th>
                <th class="px-4 py-3">Data</th>
                <th class="px-4 py-3 text-right">Valor</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              <tr v-for="nota in notas" :key="nota.id" class="hover:bg-slate-50/50">
                <td class="px-4 py-3 font-mono text-xs text-slate-500">{{ nota.nsu }}</td>
                <td class="px-4 py-3 font-medium">{{ nota.numero_nfse || '-' }}</td>
                <td class="px-4 py-3">{{ nota.nome_prestador }}</td>
                <td class="px-4 py-3">{{ nota.data_emissao }}</td>
                <td class="px-4 py-3 text-right font-medium text-slate-900">
                  {{ nota.valor_servico?.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) }}
                </td>
              </tr>
              <tr v-if="notas.length === 0">
                <td colspan="5" class="px-4 py-12 text-center text-slate-400">
                  Nenhuma nota encontrada ou sincronizada para esta empresa.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- TELA 2: CADASTRO DE EMPRESA -->
      <div v-if="abaAtiva === 'empresas'" class="max-w-2xl">
        <div class="mb-6">
          <h1 class="text-2xl font-bold text-slate-900">Cadastro de Empresa</h1>
          <p class="text-sm text-slate-500">Configure o CNPJ e o Certificado Digital A1 (.pfx)</p>
        </div>

        <div v-if="mensagemEmpresa" class="mb-4 rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-sm text-emerald-800">
          {{ mensagemEmpresa }}
        </div>

        <form @submit.prevent="salvarEmpresa" class="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div>
            <label class="block text-sm font-medium text-slate-700 mb-1">CNPJ</label>
            <input
              v-model="formEmpresa.cnpj"
              type="text"
              placeholder="00000000000100"
              required
              class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm shadow-sm focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>

          <div>
            <label class="block text-sm font-medium text-slate-700 mb-1">Razão Social</label>
            <input
              v-model="formEmpresa.razao_social"
              type="text"
              placeholder="Nome da Empresa LTDA"
              required
              class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm shadow-sm focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>

          <div>
            <label class="block text-sm font-medium text-slate-700 mb-1">Arquivo do Certificado Digital (.pfx)</label>
            <div class="flex gap-2">
              <input
                v-model="formEmpresa.certificado_path"
                type="text"
                readonly
                placeholder="Selecione o arquivo .pfx..."
                required
                class="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-600 outline-none"
              />
              <button
                type="button"
                @click="selecionarCertificado"
                class="rounded-lg bg-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-300 transition-colors"
              >
                Procurar...
              </button>
            </div>
          </div>

          <div>
            <label class="block text-sm font-medium text-slate-700 mb-1">Senha do Certificado</label>
            <input
              v-model="formEmpresa.certificado_senha"
              type="password"
              placeholder="••••••••"
              required
              class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm shadow-sm focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>

          <div>
            <label class="block text-sm font-medium text-slate-700 mb-1">Pasta de Destino dos XMLs</label>
            <div class="flex gap-2">
              <input
                v-model="formEmpresa.pasta_destino"
                type="text"
                readonly
                placeholder="Selecione a pasta onde os XMLs serão salvos..."
                required
                class="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-600 outline-none"
              />
              <button
                type="button"
                @click="selecionarPastaDestino"
                class="rounded-lg bg-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-300 transition-colors"
              >
                Selecionar...
              </button>
            </div>
          </div>

          <div class="pt-4 flex justify-end">
            <button
              type="submit"
              class="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 transition-colors shadow-sm"
            >
              Salvar Empresa
            </button>
          </div>
        </form>
      </div>

    </main>
  </div>
</template>
<script setup lang="ts">
import { ref, onMounted } from 'vue'

const empresas = ref<any[]>([])
const relatorioNotas = ref<any[]>([])
const resumoRelatorio = ref({ quantidade: 0, valorTotal: 0, valorPrestados: 0, valorTomados: 0 })
const carregandoRelatorio = ref(false)

const filtrosRelatorio = ref({
  empresaId: '' as number | '',
  tipo: '' as 'Prestados' | 'Tomados' | '',
  competencia: new Date().toISOString().slice(0, 7)
})

async function carregarEmpresas() {
  empresas.value = await window.api.listarEmpresas()
  await gerarRelatorio()
}

async function gerarRelatorio() {
  carregandoRelatorio.value = true
  try {
    const filtrosLimpos = JSON.parse(JSON.stringify(filtrosRelatorio.value))
    const resultado = await window.api.buscarRelatorioNotas(filtrosLimpos)
    relatorioNotas.value = resultado.notas
    resumoRelatorio.value = resultado.resumo
  } finally {
    carregandoRelatorio.value = false
  }
}

function limparFiltrosRelatorio() {
  filtrosRelatorio.value = {
    empresaId: '',
    tipo: '',
    competencia: ''
  }
  gerarRelatorio()
}

function formatarCompetencia(comp: string | null | undefined): string {
  if (!comp || !comp.includes('-')) return comp || '-'
  const [ano, mes] = comp.split('-')
  return `${mes}/${ano}`
}

const exportando = ref(false)

async function exportarExcel() {
  exportando.value = true
  try {
    const filtrosLimpos = JSON.parse(JSON.stringify(filtrosRelatorio.value))
    await window.api.exportarRelatorioExcel(filtrosLimpos)
  } finally {
    exportando.value = false
  }
}

async function exportarPdf() {
  exportando.value = true
  try {
    const filtrosLimpos = JSON.parse(JSON.stringify(filtrosRelatorio.value))
    await window.api.exportarRelatorioPdf(filtrosLimpos)
  } finally {
    exportando.value = false
  }
}

onMounted(() => {
  carregarEmpresas()
})
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <div>
        <h1 class="text-2xl font-bold text-slate-900">Relatório de NFS-e</h1>
        <p class="text-sm text-slate-500">Filtre notas por empresa, tipo de serviço e competência</p>
      </div>
    </div>
    <div class="flex gap-2">
      <button @click="exportarExcel" :disabled="relatorioNotas.length === 0 || exportando"
        class="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-medium py-2 px-4 rounded-lg text-sm transition shadow-sm flex items-center gap-1.5">
        📗 Exportar Excel
      </button>

      <button @click="exportarPdf" :disabled="relatorioNotas.length === 0 || exportando"
        class="bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-medium py-2 px-4 rounded-lg text-sm transition shadow-sm flex items-center gap-1.5">
        📕 Exportar PDF
      </button>
    </div>
    <!-- Barra de Filtros -->
    <div
      class="bg-white p-4 rounded-xl shadow-sm border border-slate-200 grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
      <div>
        <label class="block text-xs font-medium text-slate-600 mb-1">Empresa</label>
        <select v-model="filtrosRelatorio.empresaId"
          class="w-full rounded-lg border-slate-300 text-sm p-2 border outline-none focus:ring-2 focus:ring-blue-500">
          <option value="">Todas as empresas</option>
          <option v-for="emp in empresas" :key="emp.id" :value="emp.id">
            {{ emp.razao_social }} ({{ emp.cnpj }})
          </option>
        </select>
      </div>

      <div>
        <label class="block text-xs font-medium text-slate-600 mb-1">Tipo de Serviço</label>
        <select v-model="filtrosRelatorio.tipo"
          class="w-full rounded-lg border-slate-300 text-sm p-2 border outline-none focus:ring-2 focus:ring-blue-500">
          <option value="">Todos (Prestados e Tomados)</option>
          <option value="Prestados">Serviços Prestados</option>
          <option value="Tomados">Serviços Tomados</option>
        </select>
      </div>

      <div>
        <label class="block text-xs font-medium text-slate-600 mb-1">Competência (Ano-Mês)</label>
        <input type="month" v-model="filtrosRelatorio.competencia"
          class="w-full rounded-lg border-slate-300 text-sm p-2 border outline-none focus:ring-2 focus:ring-blue-500" />
      </div>

      <div class="flex gap-2">
        <button @click="gerarRelatorio"
          class="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-lg text-sm transition">
          Filtrar
        </button>
        <button @click="limparFiltrosRelatorio"
          class="bg-slate-200 hover:bg-slate-300 text-slate-700 font-medium py-2 px-3 rounded-lg text-sm transition">
          Limpar
        </button>
      </div>
    </div>

    <!-- Cards de Resumo -->
    <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
      <div class="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <span class="text-xs font-medium text-slate-500 uppercase">Total de Notas Filtradas</span>
        <p class="text-2xl font-bold text-slate-800 mt-1">{{ resumoRelatorio.quantidade }}</p>
      </div>
      <div class="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <span class="text-xs font-medium text-slate-500 uppercase">Valor Serviços Prestados</span>
        <p class="text-2xl font-bold text-emerald-600 mt-1">
          {{ resumoRelatorio.valorPrestados.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) }}
        </p>
      </div>
      <div class="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <span class="text-xs font-medium text-slate-500 uppercase">Valor Serviços Tomados</span>
        <p class="text-2xl font-bold text-emerald-600 mt-1">
          {{ resumoRelatorio.valorTomados.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) }}
        </p>
      </div>
      <div class="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <span class="text-xs font-medium text-slate-500 uppercase">Valor Total dos Serviços</span>
        <p class="text-2xl font-bold text-emerald-600 mt-1">
          {{ resumoRelatorio.valorTotal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) }}
        </p>
      </div>
    </div>

    <!-- Tabela do Relatório -->
    <div class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <table class="w-full text-left text-sm">
        <thead class="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
          <tr>
            <th class="px-4 py-3">Competência</th>
            <th class="px-4 py-3">Tipo</th>
            <th class="px-4 py-3">Nº NFS-e</th>
            <th class="px-4 py-3">Empresa</th>
            <th class="px-4 py-3">Prestador</th>
            <th class="px-4 py-3 text-right">Valor</th>
            <th class="px-4 py-3 text-right">Status</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          <tr v-if="carregandoRelatorio">
            <td colspan="6" class="px-4 py-12 text-center text-slate-500">Carregando relatório...</td>
          </tr>
          <tr v-else-if="relatorioNotas.length === 0">
            <td colspan="6" class="px-4 py-12 text-center text-slate-400">
              Nenhuma nota encontrada para os filtros selecionados.
            </td>
          </tr>
          <tr v-for="nota in relatorioNotas" :key="nota.id" class="hover:bg-slate-50/50">
            <td class="px-4 py-3 font-medium text-slate-700">{{ formatarCompetencia(nota.competencia) }}</td>
            <td class="px-4 py-3">
              <span :class="nota.tipo === 'Prestados' ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-800'"
                class="px-2 py-0.5 rounded-full text-xs font-medium">
                {{ nota.tipo || 'Outros' }}
              </span>
            </td>
            <td class="px-4 py-3 text-slate-700">{{ nota.numero_nfse || '-' }}</td>
            <td class="px-4 py-3 text-slate-600">{{ nota.empresa_nome }}</td>
            <td class="px-4 py-3 text-slate-600">{{ nota.nome_prestador || '-' }}</td>
            <td class="px-4 py-3 text-right font-medium text-slate-900">
              {{ nota.valor_servico?.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) }}
            </td>
            <td>
              <span :class="{
                'bg-emerald-100 text-emerald-800': nota.status === 'Ativa' || !nota.status,
                'bg-rose-100 text-rose-800': nota.status === 'Cancelada',
                'bg-amber-100 text-amber-800': nota.status === 'Substituída'
              }" class="px-2 py-0.5 rounded-full text-xs font-medium">
                {{ nota.status || 'Ativa' }}
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
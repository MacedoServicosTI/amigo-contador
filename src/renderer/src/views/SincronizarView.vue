<script setup lang="ts">
import { ref, onMounted } from 'vue'

const empresas = ref<any[]>([])
const empresaSelecionadaId = ref<number | null>(null)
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

function formatarData(dataStr: string | null | undefined): string {
  if (!dataStr) return '-'
  if (/^\d{4}-\d{2}-\d{2}$/.test(dataStr)) {
    const [ano, mes, dia] = dataStr.split('-')
    return `${dia}/${mes}/${ano}`
  }
  const data = new Date(dataStr)
  if (isNaN(data.getTime())) return dataStr
  return data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

onMounted(() => {
  carregarEmpresas()
})
</script>

<template>
  <div class="space-y-6">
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

    <Transition name="fade">
      <div v-if="mensagemSync" class="mb-4 rounded-lg bg-blue-50 border border-blue-200 p-3 text-sm text-blue-800">
        {{ mensagemSync }}
      </div>
    </Transition>

    <div class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <table class="w-full text-left text-sm">
        <thead class="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
          <tr>
            <th class="px-4 py-3">NSU</th>
            <th class="px-4 py-3">Número</th>
            <th class="px-4 py-3">Prestador</th>
            <th class="px-4 py-3">Data</th>
            <th class="px-4 py-3 text-right">Valor</th>
            <th class="px-4 py-3 text-right">Status</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          <tr v-for="nota in notas" :key="nota.id" class="hover:bg-slate-50/50">
            <td class="px-4 py-3 font-mono text-xs text-slate-500">{{ nota.nsu }}</td>
            <td class="px-4 py-3 font-medium">{{ nota.numero_nfse || '-' }}</td>
            <td class="px-4 py-3">{{ nota.nome_prestador }}</td>
            <td class="px-4 py-3">{{ formatarData(nota.data_emissao) }}</td>
            <td class="px-4 py-3 text-right font-medium text-slate-900">
              {{ nota.valor_servico?.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) }}
            </td>
            <td>
              <span 
                :class="{
                  'bg-emerald-100 text-emerald-800': nota.status === 'Ativa' || !nota.status,
                  'bg-rose-100 text-rose-800': nota.status === 'Cancelada',
                  'bg-amber-100 text-amber-800': nota.status === 'Substituída'
                }"
                class="px-2 py-0.5 rounded-full text-xs font-medium"
              >
                {{ nota.status || 'Ativa' }}
               </span>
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
</template>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity 0.3s ease; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>
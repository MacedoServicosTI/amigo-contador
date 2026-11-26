<script setup lang="ts">
import { ref, onMounted } from 'vue'

interface NotaServico {
  id: number
  nsu: number
  chave_acesso: string
  numero_nfse: string
  data_emissao: string
  nome_prestador: string
  valor_servico: number
}

const notas = ref<NotaServico[]>([])
const carregando = ref(false)
const mensagem = ref('')
const empresaIdAtual = ref(1)

async function carregarNotas() {
  notas.value = await window.api.listarNotas(empresaIdAtual.value)
}

async function sincronizar() {
  carregando.value = true
  mensagem.value = 'Consultando Ambiente Nacional NFS-e...'
  try {
    const res = await window.api.sincronizarNotas(empresaIdAtual.value)
    mensagem.value = `${res.baixadas} nota(s) nova(s) baixada(s). Último NSU: ${res.ultimoNsu}`
    await carregarNotas()
  } catch (err: any) {
    mensagem.value = `Erro: ${err.message}`
  } finally {
    carregando.value = false
  }
}

onMounted(carregarNotas)
</script>

<template>
  <div class="min-h-screen min-w-screen bg-slate-50 p-6 text-slate-800">
    <header class="mb-6 flex items-center justify-between">
      <div>
        <h1 class="text-2xl font-bold text-slate-300">Gestor NFS-e Nacional</h1>
        <p class="text-sm text-slate-500">Sincronização automática via ADN</p>
      </div>

      <button
        @click="sincronizar"
        :disabled="carregando"
        class="rounded-lg bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
      >
        {{ carregando ? 'Sincronizando...' : 'Baixar Notas Agora' }}
      </button>
    </header>

    <div v-if="mensagem" class="mb-4 rounded-md bg-blue-50 p-3 text-sm text-blue-800">
      {{ mensagem }}
    </div>

    <div class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <table class="w-full text-left text-sm">
        <thead class="border-b border-slate-200 bg-slate-100 text-slate-600">
          <tr>
            <th class="px-4 py-3">NSU</th>
            <th class="px-4 py-3">Número</th>
            <th class="px-4 py-3">Prestador</th>
            <th class="px-4 py-3">Data</th>
            <th class="px-4 py-3 text-right">Valor</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          <tr v-for="nota in notas" :key="nota.id" class="hover:bg-slate-50">
            <td class="px-4 py-3 font-mono text-xs">{{ nota.nsu }}</td>
            <td class="px-4 py-3 font-medium">{{ nota.numero_nfse }}</td>
            <td class="px-4 py-3">{{ nota.nome_prestador }}</td>
            <td class="px-4 py-3">{{ nota.data_emissao }}</td>
            <td class="px-4 py-3 text-right font-medium">
              {{ nota.valor_servico.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) }}
            </td>
          </tr>
          <tr v-if="notas.length === 0">
            <td colspan="5" class="px-4 py-8 text-center text-slate-400">
              Nenhuma nota baixada ainda.
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
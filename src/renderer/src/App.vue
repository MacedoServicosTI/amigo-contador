<script setup lang="ts">
import { ref } from 'vue'
import DashboardView from './views/DashboardView.vue'
import SincronizarView from './views/SincronizarView.vue'
import RelatorioView from './views/RelatorioView.vue'
import EmpresasView from './views/EmpresasView.vue'

const abaAtiva = ref<'dashboard' | 'sincronizar' | 'relatorio' | 'empresas'>('dashboard')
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
            @click="abaAtiva = 'dashboard'"
            class="w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium transition-colors"
            :class="abaAtiva === 'dashboard' ? 'bg-blue-600 text-white' : 'hover:bg-slate-800 hover:text-white'"
          >
            📥 DashBoard
          </button>
          <button
            @click="abaAtiva = 'sincronizar'"
            class="w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium transition-colors"
            :class="abaAtiva === 'sincronizar' ? 'bg-blue-600 text-white' : 'hover:bg-slate-800 hover:text-white'"
          >
            📥 Sincronizar Notas
          </button>
          <button
            @click="abaAtiva = 'relatorio'"
            class="w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium transition-colors"
            :class="abaAtiva === 'relatorio' ? 'bg-blue-600 text-white' : 'hover:bg-slate-800 hover:text-white'"
          >
            📊 Relatório de Notas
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
        v1.0.0 <p>&copy; 2026 Macedo Servicos TI. Todos os direitos reservados.</p>
      </div>
    </aside>

    <!-- Conteúdo Principal Dinâmico -->
    <main class="flex-1 overflow-y-auto p-8">
      <DashboardView v-if="abaAtiva === 'dashboard'" />
      <SincronizarView v-if="abaAtiva === 'sincronizar'" />
      <RelatorioView v-if="abaAtiva === 'relatorio'" />
      <EmpresasView v-if="abaAtiva === 'empresas'" />
    </main>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import {
  Chart as ChartJS,
  Title,
  Tooltip,
  Legend,
  BarElement,
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
  type ChartOptions
} from 'chart.js'
import { Bar, Line } from 'vue-chartjs'

ChartJS.register(
  Title,
  Tooltip,
  Legend,
  BarElement,
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale
)

interface Empresa {
  id: number
  razao_social: string
}

interface SerieItem {
  competencia: string
  prestados: number
  tomados: number
}

interface TopEmpresa {
  id: number
  razao_social: string
  valor_prestados: number
  total_notas: number
}

interface EventoRecente {
  id: number
  codigo_evento: string
  descricao_evento: string
  status_aplicado: string | null
  chave_acesso_nfse: string
  data_evento: string | null
  empresa_nome: string
}

const empresas = ref<Empresa[]>([])
const filtroEmpresaId = ref<string>('')
const filtroCompetencia = ref<string>('')
const tipoGrafico = ref<'bar' | 'line'>('bar')
const carregando = ref(false)
const erroCarga = ref<string | null>(null)

const barChartRef = ref<any>(null)
const lineChartRef = ref<any>(null)

const dados = ref({
  kpis: {
    total_notas: 0,
    valor_prestados: 0,
    valor_tomados: 0,
    saldo_liquido: 0,
    qtd_canceladas: 0,
    qtd_substituidas: 0
  },
  serieCompetencia: [] as SerieItem[],
  topEmpresas: [] as TopEmpresa[],
  eventosRecentes: [] as EventoRecente[]
})

function formatarMoeda(valor: number) {
  return Number(valor || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  })
}

function resumirChave(chave: string) {
  if (!chave) return '-'
  return chave.length > 18 ? `${chave.slice(0, 8)}...${chave.slice(-8)}` : chave
}

function badgeEventoClasse(status: string | null) {
  switch (status) {
    case 'Cancelada':
    case 'Cancelada por Ofício':
      return 'bg-rose-100 text-rose-800'
    case 'Substituída':
      return 'bg-amber-100 text-amber-800'
    default:
      return 'bg-slate-100 text-slate-700'
  }
}

const chartData = computed(() => ({
  labels: dados.value.serieCompetencia.map((item) => item.competencia),
  datasets: [
    {
      label: 'Prestados',
      data: dados.value.serieCompetencia.map((item) => Number(item.prestados) || 0),
      backgroundColor: '#2563eb',
      borderColor: '#2563eb',
      borderRadius: tipoGrafico.value === 'bar' ? 6 : 0,
      maxBarThickness: 36,
      tension: 0.3,
      pointRadius: 3
    },
    {
      label: 'Tomados',
      data: dados.value.serieCompetencia.map((item) => Number(item.tomados) || 0),
      backgroundColor: '#f59e0b',
      borderColor: '#f59e0b',
      borderRadius: tipoGrafico.value === 'bar' ? 6 : 0,
      maxBarThickness: 36,
      tension: 0.3,
      pointRadius: 3
    }
  ]
}))

const chartOptions = computed<ChartOptions<'bar' | 'line'>>(() => ({
  responsive: true,
  maintainAspectRatio: false,
  interaction: {
    mode: 'index',
    intersect: false
  },
  plugins: {
    legend: {
      position: 'top',
      labels: {
        usePointStyle: true,
        boxWidth: 8,
        color: '#475569',
        font: { size: 12 }
      }
    },
    tooltip: {
      callbacks: {
        label: (ctx) => {
          const valor = Number(ctx.parsed.y ?? 0)
          return ` ${ctx.dataset.label}: ${formatarMoeda(valor)}`
        }
      }
    }
  },
  scales: {
    x: {
      grid: { display: false },
      ticks: { color: '#475569', font: { size: 11 } }
    },
    y: {
      beginAtZero: true,
      border: { display: false },
      grid: { color: '#e2e8f0' },
      ticks: {
        color: '#64748b',
        font: { size: 11 },
        callback: (value) =>
          Number(value).toLocaleString('pt-BR', {
            style: 'currency',
            currency: 'BRL',
            maximumFractionDigits: 0
          })
      }
    }
  }
}))

function exportarGraficoPng() {
  const chartInstance =
    tipoGrafico.value === 'bar'
      ? barChartRef.value?.chart
      : lineChartRef.value?.chart

  const url = chartInstance?.toBase64Image?.('image/png', 1)
  if (!url) return

  const link = document.createElement('a')
  link.href = url
  link.download = `Dashboard_NFSe_${filtroCompetencia.value || 'Geral'}.png`
  link.click()
}

async function carregarDashboard() {
  carregando.value = true
  erroCarga.value = null
  try {
    dados.value = await window.api.obterMetricasDashboard({
      empresaId: filtroEmpresaId.value?Number(filtroEmpresaId.value): null,
      competencia: filtroCompetencia.value || null
    })
  } catch (err: any) {
    erroCarga.value = err?.message || 'Não foi possível carregar os indicadores.'
  } finally {
    carregando.value = false
  }
}

watch([filtroEmpresaId, filtroCompetencia], () => {
  carregarDashboard()
})

onMounted(async () => {
  if (window.api.listarEmpresas) {
    empresas.value = await window.api.listarEmpresas()
  }
  await carregarDashboard()
})
</script>

<template>
  <div class="space-y-6">
    <!-- Cabeçalho e Filtros -->
    <div class="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold text-slate-900">Dashboard Fiscal</h1>
        <p class="text-sm text-slate-500">
          Visão consolidada de NFS-e ativas, prestados, tomados e eventos do ADN
        </p>
      </div>

      <div class="flex flex-wrap gap-2">
        <select
          v-model="filtroEmpresaId"
          class="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
        >
          <option value="">Todas as empresas</option>
          <option v-for="emp in empresas" :key="emp.id" :value="emp.id">
            {{ emp.razao_social }}
          </option>
        </select>

        <input
          v-model="filtroCompetencia"
          type="month"
          class="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
        />

        <button
          @click="carregarDashboard"
          :disabled="carregando"
          class="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {{ carregando ? 'Atualizando...' : 'Atualizar' }}
        </button>
      </div>
    </div>

    <!-- Alerta de erro -->
    <div
      v-if="erroCarga"
      class="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
    >
      {{ erroCarga }}
    </div>

    <!-- KPIs -->
    <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <span class="text-xs font-semibold uppercase text-blue-600">Serviços Prestados</span>
        <p class="mt-1 text-2xl font-bold text-slate-900">
          {{ formatarMoeda(dados.kpis.valor_prestados) }}
        </p>
        <span class="text-xs text-slate-500">Total de notas: {{ dados.kpis.total_notas }}</span>
      </div>

      <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <span class="text-xs font-semibold uppercase text-amber-600">Serviços Tomados</span>
        <p class="mt-1 text-2xl font-bold text-slate-900">
          {{ formatarMoeda(dados.kpis.valor_tomados) }}
        </p>
        <span class="text-xs text-slate-500">Exclui canceladas/substituídas</span>
      </div>

      <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <span class="text-xs font-semibold uppercase text-emerald-600">Diferença (Prest. - Tom.)</span>
        <p class="mt-1 text-2xl font-bold text-slate-900">
          {{ formatarMoeda(dados.kpis.saldo_liquido) }}
        </p>
        <span class="text-xs text-slate-500">Indicador gerencial</span>
      </div>

      <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <span class="text-xs font-semibold uppercase text-rose-600">Canceladas / Substituídas</span>
        <p class="mt-1 text-2xl font-bold text-slate-900">
          {{ dados.kpis.qtd_canceladas }} / {{ dados.kpis.qtd_substituidas }}
        </p>
        <span class="text-xs text-slate-500">Monitoramento de eventos</span>
      </div>
    </div>

    <!-- Gráfico + Top Empresas -->
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div class="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div class="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 class="text-base font-semibold text-slate-900">
            Prestados vs. Tomados por Competência
          </h2>

          <div class="flex items-center gap-2">
            <div class="inline-flex rounded-lg border border-slate-200 p-0.5 text-xs">
              <button
                type="button"
                @click="tipoGrafico = 'bar'"
                :class="
                  tipoGrafico === 'bar'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-50'
                "
                class="rounded-md px-2.5 py-1 font-medium"
              >
                Barras
              </button>
              <button
                type="button"
                @click="tipoGrafico = 'line'"
                :class="
                  tipoGrafico === 'line'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-50'
                "
                class="rounded-md px-2.5 py-1 font-medium"
              >
                Linha
              </button>
            </div>

            <button
              type="button"
              @click="exportarGraficoPng"
              :disabled="dados.serieCompetencia.length === 0"
              class="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              Baixar PNG
            </button>
          </div>
        </div>

        <div
          v-if="dados.serieCompetencia.length === 0"
          class="py-12 text-center text-sm text-slate-400"
        >
          Sem dados para o filtro selecionado.
        </div>

        <div v-else class="relative h-72 w-full">
          <Bar
            v-if="tipoGrafico === 'bar'"
            ref="barChartRef"
            :data="(chartData as any)"
            :options="(chartOptions as ChartOptions<'bar'>)"
          />
          <Line
            v-else
            ref="lineChartRef"
            :data="(chartData as any)"
            :options="(chartOptions as ChartOptions<'line'>)"
          />
        </div>
      </div>

      <div class="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 class="text-base font-semibold text-slate-900 mb-4">Top Empresas (Prestados)</h2>
        <ul class="divide-y divide-slate-100">
          <li
            v-for="emp in dados.topEmpresas"
            :key="emp.id"
            class="py-2.5 flex items-center justify-between gap-2"
          >
            <div class="min-w-0">
              <p class="truncate text-sm font-medium text-slate-800">{{ emp.razao_social }}</p>
              <p class="text-xs text-slate-400">{{ emp.total_notas }} notas</p>
            </div>
            <span class="text-sm font-semibold text-slate-900 whitespace-nowrap">
              {{ formatarMoeda(emp.valor_prestados) }}
            </span>
          </li>
          <li v-if="dados.topEmpresas.length === 0" class="py-6 text-center text-sm text-slate-400">
            Nenhuma empresa encontrada.
          </li>
        </ul>
      </div>
    </div>

    <!-- Eventos Recentes -->
    <div class="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 class="text-base font-semibold text-slate-900 mb-3">Eventos Fiscais Recentes</h2>
      <div class="overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th class="py-2 pr-3">Empresa</th>
              <th class="py-2 pr-3">Evento</th>
              <th class="py-2 pr-3">Chave NFS-e</th>
              <th class="py-2 pr-3">Status</th>
              <th class="py-2">Data</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <tr v-for="ev in dados.eventosRecentes" :key="ev.id">
              <td class="py-2.5 pr-3 font-medium text-slate-800">{{ ev.empresa_nome }}</td>
              <td class="py-2.5 pr-3 text-slate-600">
                {{ ev.codigo_evento }} · {{ ev.descricao_evento }}
              </td>
              <td
                class="py-2.5 pr-3 font-mono text-xs text-slate-500"
                :title="ev.chave_acesso_nfse"
              >
                {{ resumirChave(ev.chave_acesso_nfse) }}
              </td>
              <td class="py-2.5 pr-3">
                <span
                  :class="badgeEventoClasse(ev.status_aplicado)"
                  class="rounded-full px-2 py-0.5 text-xs font-medium"
                >
                  {{ ev.status_aplicado || 'Registrado' }}
                </span>
              </td>
              <td class="py-2.5 text-xs text-slate-500">
                {{ ev.data_evento ? ev.data_evento.slice(0, 10) : '-' }}
              </td>
            </tr>
            <tr v-if="dados.eventosRecentes.length === 0">
              <td colspan="5" class="py-6 text-center text-slate-400">Nenhum evento registrado.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>
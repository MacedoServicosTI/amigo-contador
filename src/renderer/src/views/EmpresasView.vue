<script setup lang="ts">
import { ref } from 'vue'

const formEmpresa = ref({
  cnpj: '',
  razao_social: '',
  certificado_path: '',
  certificado_senha: '',
  pasta_destino: ''
})
const mensagemEmpresa = ref('')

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
    
    setTimeout(() => {
      mensagemEmpresa.value = ''
    }, 4000)
  } catch (err: any) {
    mensagemEmpresa.value = `Erro ao salvar: ${err.message}`
  }
}
</script>

<template>
  <div class="max-w-2xl">
    <div class="mb-6">
      <h1 class="text-2xl font-bold text-slate-900">Cadastro de Empresa</h1>
      <p class="text-sm text-slate-500">Configure o CNPJ e o Certificado Digital A1 (.pfx)</p>
    </div>

    <Transition name="fade">
      <div v-if="mensagemEmpresa" class="mb-4 p-3 rounded-lg bg-emerald-100 border border-emerald-200 text-emerald-800 text-sm">
        {{ mensagemEmpresa }}
      </div>
    </Transition>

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
</template>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity 0.3s ease; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>
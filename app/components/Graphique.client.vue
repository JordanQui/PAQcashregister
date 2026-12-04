<script setup lang="ts">
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement, LineElement, PointElement,
  Tooltip, Legend, Filler, type ChartData, type ChartOptions,
} from 'chart.js'
import { Bar, Line } from 'vue-chartjs'

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, Tooltip, Legend, Filler)

export interface Serie {
  label: string
  data: (number | null)[]
  /** index de couleur catégorielle : 1, 2, 3 */
  couleur?: 1 | 2 | 3
  /** couleurs par barre (ex : écarts positifs / négatifs) */
  couleurs?: string[]
  type?: 'bar' | 'line'
  pointilles?: boolean
}

const props = withDefaults(defineProps<{
  type: 'bar' | 'line'
  labels: string[]
  series: Serie[]
  hauteur?: number
  /** format des valeurs : euros ou nombre */
  format?: 'euros' | 'nombre'
}>(), { hauteur: 260, format: 'euros' })

const emit = defineEmits<{ (e: 'clic', index: number): void }>()

// Lecture des couleurs dans les variables CSS (suit le mode clair / sombre)
const theme = ref<Record<string, string>>({})
function lireTheme() {
  const cs = getComputedStyle(document.documentElement)
  const v = (n: string) => cs.getPropertyValue(n).trim()
  theme.value = {
    s1: v('--series-1'), s2: v('--series-2'), s3: v('--series-3'),
    grid: v('--grid'), text: v('--text-2'), surface: v('--surface'), textMain: v('--text'),
  }
}
let mq: MediaQueryList | null = null
onMounted(() => {
  lireTheme()
  mq = window.matchMedia('(prefers-color-scheme: dark)')
  mq.addEventListener('change', lireTheme)
})
onBeforeUnmount(() => mq?.removeEventListener('change', lireTheme))

const fmt = (n: number) => (props.format === 'euros' ? euros(n, 0) : n.toLocaleString('fr-FR'))

const data = computed(() => {
  const t = theme.value
  return {
    labels: props.labels,
    datasets: props.series.map((s) => {
      const c = t[`s${s.couleur ?? 1}`] || '#257de0'
      const kind = s.type ?? props.type
      return {
        type: kind,
        label: s.label,
        data: s.data,
        backgroundColor: s.couleurs ?? c,
        borderColor: kind === 'line' ? c : t.surface,
        borderWidth: kind === 'line' ? 2 : 0,
        borderRadius: kind === 'bar' ? 4 : 0,
        borderSkipped: 'start',
        borderDash: s.pointilles ? [5, 4] : undefined,
        pointRadius: kind === 'line' ? (props.labels.length > 40 ? 0 : 3) : undefined,
        pointHoverRadius: 5,
        pointBackgroundColor: c,
        pointBorderColor: t.surface,
        pointBorderWidth: 2,
        tension: 0.25,
        maxBarThickness: 36,
        categoryPercentage: 0.8,
        barPercentage: 0.9,
      }
    }),
  } as ChartData<any>
})

const options = computed<ChartOptions<any>>(() => {
  const t = theme.value
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 250 },
    interaction: { mode: 'index', intersect: false },
    onClick: (_e: any, els: any[]) => { if (els.length) emit('clic', els[0].index) },
    plugins: {
      legend: {
        display: props.series.length > 1,
        position: 'top',
        align: 'end',
        labels: { color: t.text, boxWidth: 10, boxHeight: 10, usePointStyle: true, pointStyle: 'rectRounded', font: { size: 12 } },
      },
      tooltip: {
        backgroundColor: t.surface,
        titleColor: t.textMain,
        bodyColor: t.textMain,
        borderColor: t.grid,
        borderWidth: 1,
        padding: 10,
        boxPadding: 4,
        usePointStyle: true,
        callbacks: {
          label: (ctx: any) => ` ${ctx.dataset.label} : ${ctx.parsed.y == null ? '–' : fmt(ctx.parsed.y)}`,
        },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        border: { color: t.grid },
        ticks: { color: t.text, maxRotation: 0, autoSkip: true, autoSkipPadding: 12, font: { size: 11 } },
      },
      y: {
        beginAtZero: true,
        grid: { color: t.grid },
        border: { display: false },
        ticks: { color: t.text, font: { size: 11 }, callback: (v: any) => fmt(Number(v)), maxTicksLimit: 6 },
      },
    },
  }
})
</script>

<template>
  <div :style="{ height: hauteur + 'px', position: 'relative' }">
    <Bar v-if="type === 'bar' && theme.s1" :data="data" :options="options" />
    <Line v-else-if="theme.s1" :data="data" :options="options" />
  </div>
</template>

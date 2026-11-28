<script setup lang="ts">
import {
  LayoutDashboard,
  Library,
  Clapperboard,
  CalendarDays,
  ChartNoAxesCombined,
  Sparkles,
  Workflow,
  Wallet,
  Settings,
  Globe2,
  Menu,
  X,
  Sun,
  Moon,
  ChevronDown,
  Plus,
  Check,
  Radio,
  Download,
  RefreshCw,
  CircleHelp,
  Leaf,
  Mountain,
  Waves,
  MoreHorizontal,
} from '@lucide/vue'
import { computed } from 'vue'
const props = defineProps<{ name: string; size?: number }>()
const icons = {
  overview: LayoutDashboard,
  library: Library,
  studio: Clapperboard,
  publishing: CalendarDays,
  analytics: ChartNoAxesCombined,
  strategist: Sparkles,
  automation: Workflow,
  economy: Wallet,
  settings: Settings,
  globe: Globe2,
  menu: Menu,
  close: X,
  sun: Sun,
  moon: Moon,
  chevron: ChevronDown,
  plus: Plus,
  check: Check,
  radio: Radio,
  download: Download,
  refresh: RefreshCw,
  help: CircleHelp,
  leaf: Leaf,
  mountain: Mountain,
  waves: Waves,
  more: MoreHorizontal,
}
const icon = computed(() => icons[props.name as keyof typeof icons] ?? CircleHelp)
</script>
<template>
  <component :is="icon" :size="size ?? 20" :stroke-width="1.7" aria-hidden="true" />
</template>

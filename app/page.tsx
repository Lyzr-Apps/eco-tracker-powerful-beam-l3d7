'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import type { AIAgentResponse } from '@/lib/aiAgent'
import { listSchedules, getSchedule, getScheduleLogs, pauseSchedule, resumeSchedule, cronToHuman, triggerScheduleNow } from '@/lib/scheduler'
import type { Schedule, ExecutionLog } from '@/lib/scheduler'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog'
import { LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer, Area, AreaChart } from 'recharts'
import { HiOutlineLightningBolt, HiOutlineTruck, HiOutlineTrash, HiOutlineChartBar, HiOutlineCog, HiOutlineDocumentReport, HiOutlineHome, HiOutlineChevronLeft, HiOutlineChevronRight, HiOutlineTrendingUp, HiOutlineTrendingDown, HiOutlineRefresh, HiOutlineDownload, HiOutlinePencil, HiOutlineX, HiOutlineCheck, HiOutlineExclamation, HiOutlineInformationCircle, HiOutlinePlus, HiOutlineCalendar, HiOutlineClock, HiOutlinePlay, HiOutlinePause, HiOutlineEye, HiOutlineMenu } from 'react-icons/hi'
import { FiTarget, FiAward, FiAlertTriangle, FiCheckCircle, FiLoader, FiUser, FiChevronDown, FiChevronUp, FiExternalLink, FiFileText } from 'react-icons/fi'

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const CARBON_ADVISOR_ID = '699ba9ef0e4b867d387118c3'
const REPORT_GENERATOR_ID = '699ba9f0f6cebbdb6482c187'
const REPORT_SCHEDULE_ID = '699ba9f6399dfadeac386761'

const CHART_COLORS = [
  'hsl(142, 76%, 26%)',
  'hsl(160, 60%, 30%)',
  'hsl(100, 50%, 40%)',
  'hsl(180, 55%, 35%)',
  'hsl(80, 60%, 45%)',
]

const EMISSION_FACTORS = {
  electricity_kwh: 0.42,
  gas_therms: 2.0,
  diesel_mile: 0.27,
  gasoline_mile: 0.23,
  electric_mile: 0.05,
  hybrid_mile: 0.15,
  organic_kg: 0.58,
  recyclable_kg: 0.02,
  landfill_kg: 0.58,
}

const VEHICLE_FACTORS: Record<string, number> = {
  Diesel: EMISSION_FACTORS.diesel_mile,
  Gasoline: EMISSION_FACTORS.gasoline_mile,
  Electric: EMISSION_FACTORS.electric_mile,
  Hybrid: EMISSION_FACTORS.hybrid_mile,
}

// ---------------------------------------------------------------------------
// Interfaces
// ---------------------------------------------------------------------------

interface EmissionEntry {
  id: string
  category: 'Energy' | 'Transport' | 'Waste'
  details: string
  co2e_kg: number
  date: string
  rawData: Record<string, number | string>
}

interface EnergyForm {
  electricity_kwh: string
  gas_therms: string
  equipment_hours: string
  date: string
}

interface TransportForm {
  delivery_miles: string
  vehicle_type: string
  trips_count: string
  date: string
}

interface WasteForm {
  organic_kg: string
  recyclable_kg: string
  landfill_kg: string
  date: string
}

interface CarbonAdvisorResponse {
  total_co2e_kg: number
  energy_co2e_kg: number
  transport_co2e_kg: number
  waste_co2e_kg: number
  sustainability_score: number
  top_emission_sources: Array<{ source: string; category: string; co2e_kg: number; percentage: number }>
  recommendations: Array<{ priority: string; category: string; title: string; description: string; estimated_co2e_savings_kg: number; estimated_cost_savings: string; difficulty: string }>
  summary: string
}

interface ReportGeneratorResponse {
  report_title: string
  report_type: string
  executive_summary: string
  total_emissions_tonnes: number
  emissions_breakdown: Array<{ category: string; co2e_tonnes: number; percentage: number; key_sources: string }>
  trend_analysis: string
  reduction_progress: string
  recommendations_summary: string
  compliance_notes: string
  generated_date: string
  period_covered: string
}

interface SavedReport {
  id: string
  title: string
  type: string
  date: string
  data: ReportGeneratorResponse | null
  pdfUrl: string | null
}

interface RecommendationStatus {
  [key: string]: 'planned' | 'completed' | 'none'
}

interface BusinessSettings {
  name: string
  type: string
  location: string
  size: string
}

interface EmissionFactorOverrides {
  electricity_kwh: string
  gas_therms: string
  diesel_mile: string
  gasoline_mile: string
  electric_mile: string
  hybrid_mile: string
  organic_kg: string
  recyclable_kg: string
  landfill_kg: string
}

interface NotificationState {
  type: 'success' | 'error' | 'info'
  message: string
}

// ---------------------------------------------------------------------------
// Sample Data
// ---------------------------------------------------------------------------

const sampleMonthlyData = [
  { month: 'Mar', energy: 420, transport: 280, waste: 150 },
  { month: 'Apr', energy: 380, transport: 310, waste: 140 },
  { month: 'May', energy: 350, transport: 290, waste: 160 },
  { month: 'Jun', energy: 400, transport: 260, waste: 130 },
  { month: 'Jul', energy: 440, transport: 300, waste: 170 },
  { month: 'Aug', energy: 460, transport: 320, waste: 155 },
  { month: 'Sep', energy: 410, transport: 275, waste: 145 },
  { month: 'Oct', energy: 370, transport: 290, waste: 135 },
  { month: 'Nov', energy: 390, transport: 310, waste: 150 },
  { month: 'Dec', energy: 430, transport: 330, waste: 165 },
  { month: 'Jan', energy: 450, transport: 340, waste: 175 },
  { month: 'Feb', energy: 420, transport: 300, waste: 160 },
]

const sampleEntries: EmissionEntry[] = [
  { id: 's1', category: 'Energy', details: 'Electricity: 850 kWh', co2e_kg: 357, date: '2026-02-20', rawData: { electricity_kwh: 850 } },
  { id: 's2', category: 'Transport', details: 'Diesel: 120 miles, 3 trips', co2e_kg: 32.4, date: '2026-02-19', rawData: { delivery_miles: 120, vehicle_type: 'Diesel' } },
  { id: 's3', category: 'Waste', details: 'Organic: 45 kg, Landfill: 20 kg', co2e_kg: 37.7, date: '2026-02-18', rawData: { organic_kg: 45, landfill_kg: 20 } },
  { id: 's4', category: 'Energy', details: 'Gas: 30 therms', co2e_kg: 60, date: '2026-02-17', rawData: { gas_therms: 30 } },
  { id: 's5', category: 'Transport', details: 'Electric: 80 miles, 2 trips', co2e_kg: 4, date: '2026-02-16', rawData: { delivery_miles: 80, vehicle_type: 'Electric' } },
]

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function generateId(): string {
  return Math.random().toString(36).substring(2, 10) + Date.now().toString(36)
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part
  )
}

function getEffectiveFactor(key: keyof typeof EMISSION_FACTORS, overrides: EmissionFactorOverrides): number {
  const overrideVal = parseFloat(overrides[key])
  if (!isNaN(overrideVal) && overrideVal > 0) return overrideVal
  return EMISSION_FACTORS[key]
}

// ---------------------------------------------------------------------------
// ErrorBoundary
// ---------------------------------------------------------------------------

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm">Try again</button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ---------------------------------------------------------------------------
// Sub-Components
// ---------------------------------------------------------------------------

function InlineNotification({ notification, onDismiss }: { notification: NotificationState | null; onDismiss: () => void }) {
  if (!notification) return null
  return (
    <div className={cn("p-4 rounded-[0.875rem] mb-4 flex items-center justify-between", notification.type === 'success' && "bg-primary/10 text-primary border border-primary/20", notification.type === 'error' && "bg-destructive/10 text-destructive border border-destructive/20", notification.type === 'info' && "bg-accent/10 text-accent border border-accent/20")}>
      <div className="flex items-center gap-2">
        {notification.type === 'success' && <FiCheckCircle className="w-4 h-4" />}
        {notification.type === 'error' && <FiAlertTriangle className="w-4 h-4" />}
        {notification.type === 'info' && <HiOutlineInformationCircle className="w-4 h-4" />}
        <span className="text-sm">{notification.message}</span>
      </div>
      <button onClick={onDismiss} className="ml-4 hover:opacity-70"><HiOutlineX className="w-4 h-4" /></button>
    </div>
  )
}

function KPICard({ title, value, unit, icon, change, changeLabel }: { title: string; value: string; unit: string; icon: React.ReactNode; change?: number; changeLabel?: string }) {
  const isPositive = (change ?? 0) > 0
  return (
    <Card className="backdrop-blur-[16px] bg-white/75 border border-white/20 shadow-md">
      <CardContent className="p-5">
        <div className="flex items-start justify-between mb-3">
          <div className="p-2 rounded-[0.875rem] bg-primary/10 text-primary">{icon}</div>
          {change !== undefined && (
            <div className={cn("flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-full", isPositive ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary")}>
              {isPositive ? <HiOutlineTrendingUp className="w-3 h-3" /> : <HiOutlineTrendingDown className="w-3 h-3" />}
              {Math.abs(change).toFixed(1)}%
            </div>
          )}
        </div>
        <div className="text-2xl font-semibold text-foreground">{value} <span className="text-sm font-normal text-muted-foreground">{unit}</span></div>
        <p className="text-xs text-muted-foreground mt-1">{title}</p>
        {changeLabel && <p className="text-xs text-muted-foreground mt-0.5">{changeLabel}</p>}
      </CardContent>
    </Card>
  )
}

function LoadingSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-8 w-3/4" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-5/6" />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
        <Skeleton className="h-32 w-full rounded-[0.875rem]" />
        <Skeleton className="h-32 w-full rounded-[0.875rem]" />
        <Skeleton className="h-32 w-full rounded-[0.875rem]" />
      </div>
    </div>
  )
}

function AgentStatusPanel({ activeAgentId }: { activeAgentId: string | null }) {
  const agents = [
    { id: CARBON_ADVISOR_ID, name: 'Carbon Advisor', purpose: 'Analyzes emissions data and provides sustainability recommendations' },
    { id: REPORT_GENERATOR_ID, name: 'Report Generator', purpose: 'Creates compliance and sustainability reports with PDF output' },
  ]
  return (
    <Card className="backdrop-blur-[16px] bg-white/75 border border-white/20 shadow-md">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium">AI Agents</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {agents.map((agent) => (
          <div key={agent.id} className="flex items-center gap-2 text-xs">
            <div className={cn("w-2 h-2 rounded-full flex-shrink-0", activeAgentId === agent.id ? "bg-primary animate-pulse" : "bg-muted-foreground/30")} />
            <div className="min-w-0">
              <span className="font-medium">{agent.name}</span>
              <span className="text-muted-foreground ml-1">-- {agent.purpose}</span>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// Dashboard Page
// ---------------------------------------------------------------------------

function DashboardPage({ entries, showSample, onAddEntry, onDeleteEntry, notification, setNotification, emissionFactorOverrides }: {
  entries: EmissionEntry[]
  showSample: boolean
  onAddEntry: (entry: EmissionEntry) => void
  onDeleteEntry: (id: string) => void
  notification: NotificationState | null
  setNotification: (n: NotificationState | null) => void
  emissionFactorOverrides: EmissionFactorOverrides
}) {
  const [entryTab, setEntryTab] = useState('energy')
  const [energyForm, setEnergyForm] = useState<EnergyForm>({ electricity_kwh: '', gas_therms: '', equipment_hours: '', date: '' })
  const [transportForm, setTransportForm] = useState<TransportForm>({ delivery_miles: '', vehicle_type: 'Diesel', trips_count: '', date: '' })
  const [wasteForm, setWasteForm] = useState<WasteForm>({ organic_kg: '', recyclable_kg: '', landfill_kg: '', date: '' })
  const [chartFilter, setChartFilter] = useState({ energy: true, transport: true, waste: true })

  const displayEntries = showSample ? [...sampleEntries, ...entries] : entries

  const totalCO2e = displayEntries.reduce((sum, e) => sum + e.co2e_kg, 0)
  const energyCO2e = displayEntries.filter(e => e.category === 'Energy').reduce((sum, e) => sum + e.co2e_kg, 0)
  const transportCO2e = displayEntries.filter(e => e.category === 'Transport').reduce((sum, e) => sum + e.co2e_kg, 0)
  const wasteCO2e = displayEntries.filter(e => e.category === 'Waste').reduce((sum, e) => sum + e.co2e_kg, 0)

  const energyPct = totalCO2e > 0 ? (energyCO2e / totalCO2e * 100) : 0
  const transportPct = totalCO2e > 0 ? (transportCO2e / totalCO2e * 100) : 0
  const wastePct = totalCO2e > 0 ? (wasteCO2e / totalCO2e * 100) : 0

  const chartData = showSample ? sampleMonthlyData.map(m => ({
    month: m.month,
    ...(chartFilter.energy ? { energy: m.energy } : {}),
    ...(chartFilter.transport ? { transport: m.transport } : {}),
    ...(chartFilter.waste ? { waste: m.waste } : {}),
    total: (chartFilter.energy ? m.energy : 0) + (chartFilter.transport ? m.transport : 0) + (chartFilter.waste ? m.waste : 0),
  })) : []

  const pieData = [
    { name: 'Energy', value: energyCO2e || (showSample ? 420 : 0), fill: CHART_COLORS[0] },
    { name: 'Transport', value: transportCO2e || (showSample ? 300 : 0), fill: CHART_COLORS[1] },
    { name: 'Waste', value: wasteCO2e || (showSample ? 160 : 0), fill: CHART_COLORS[2] },
  ].filter(d => d.value > 0)

  const handleSaveEnergy = () => {
    const kwh = parseFloat(energyForm.electricity_kwh) || 0
    const therms = parseFloat(energyForm.gas_therms) || 0
    const eqHrs = parseFloat(energyForm.equipment_hours) || 0
    if (kwh === 0 && therms === 0 && eqHrs === 0) {
      setNotification({ type: 'error', message: 'Please fill in at least one energy field.' })
      return
    }
    const co2e = kwh * getEffectiveFactor('electricity_kwh', emissionFactorOverrides) + therms * getEffectiveFactor('gas_therms', emissionFactorOverrides)
    const parts: string[] = []
    if (kwh > 0) parts.push(`Electricity: ${kwh} kWh`)
    if (therms > 0) parts.push(`Gas: ${therms} therms`)
    if (eqHrs > 0) parts.push(`Equipment: ${eqHrs} hrs`)
    const entry: EmissionEntry = {
      id: generateId(),
      category: 'Energy',
      details: parts.join(', '),
      co2e_kg: Math.round(co2e * 100) / 100,
      date: energyForm.date || new Date().toISOString().split('T')[0],
      rawData: { electricity_kwh: kwh, gas_therms: therms, equipment_hours: eqHrs },
    }
    onAddEntry(entry)
    setEnergyForm({ electricity_kwh: '', gas_therms: '', equipment_hours: '', date: '' })
    setNotification({ type: 'success', message: `Energy entry saved: ${co2e.toFixed(1)} kg CO2e` })
  }

  const handleSaveTransport = () => {
    const miles = parseFloat(transportForm.delivery_miles) || 0
    const trips = parseFloat(transportForm.trips_count) || 0
    if (miles === 0) {
      setNotification({ type: 'error', message: 'Please fill in delivery miles.' })
      return
    }
    const vType = transportForm.vehicle_type || 'Diesel'
    const factorKey = `${vType.toLowerCase()}_mile` as keyof typeof EMISSION_FACTORS
    const factor = VEHICLE_FACTORS[vType] ?? 0.27
    const co2e = miles * factor
    const entry: EmissionEntry = {
      id: generateId(),
      category: 'Transport',
      details: `${vType}: ${miles} miles${trips > 0 ? `, ${trips} trips` : ''}`,
      co2e_kg: Math.round(co2e * 100) / 100,
      date: transportForm.date || new Date().toISOString().split('T')[0],
      rawData: { delivery_miles: miles, vehicle_type: vType, trips_count: trips },
    }
    onAddEntry(entry)
    setTransportForm({ delivery_miles: '', vehicle_type: 'Diesel', trips_count: '', date: '' })
    setNotification({ type: 'success', message: `Transport entry saved: ${co2e.toFixed(1)} kg CO2e` })
  }

  const handleSaveWaste = () => {
    const organic = parseFloat(wasteForm.organic_kg) || 0
    const recyclable = parseFloat(wasteForm.recyclable_kg) || 0
    const landfill = parseFloat(wasteForm.landfill_kg) || 0
    if (organic === 0 && recyclable === 0 && landfill === 0) {
      setNotification({ type: 'error', message: 'Please fill in at least one waste field.' })
      return
    }
    const co2e = organic * getEffectiveFactor('organic_kg', emissionFactorOverrides) + recyclable * getEffectiveFactor('recyclable_kg', emissionFactorOverrides) + landfill * getEffectiveFactor('landfill_kg', emissionFactorOverrides)
    const parts: string[] = []
    if (organic > 0) parts.push(`Organic: ${organic} kg`)
    if (recyclable > 0) parts.push(`Recyclable: ${recyclable} kg`)
    if (landfill > 0) parts.push(`Landfill: ${landfill} kg`)
    const entry: EmissionEntry = {
      id: generateId(),
      category: 'Waste',
      details: parts.join(', '),
      co2e_kg: Math.round(co2e * 100) / 100,
      date: wasteForm.date || new Date().toISOString().split('T')[0],
      rawData: { organic_kg: organic, recyclable_kg: recyclable, landfill_kg: landfill },
    }
    onAddEntry(entry)
    setWasteForm({ organic_kg: '', recyclable_kg: '', landfill_kg: '', date: '' })
    setNotification({ type: 'success', message: `Waste entry saved: ${co2e.toFixed(1)} kg CO2e` })
  }

  const last10 = displayEntries.slice(-10).reverse()

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard title="Total CO2e" value={totalCO2e.toFixed(1)} unit="kg" icon={<HiOutlineChartBar className="w-5 h-5" />} change={-3.2} changeLabel="vs last month" />
        <KPICard title="Energy Emissions" value={energyPct.toFixed(1)} unit="%" icon={<HiOutlineLightningBolt className="w-5 h-5" />} change={2.1} changeLabel="of total" />
        <KPICard title="Transport Emissions" value={transportPct.toFixed(1)} unit="%" icon={<HiOutlineTruck className="w-5 h-5" />} change={-1.5} changeLabel="of total" />
        <KPICard title="Waste Emissions" value={wastePct.toFixed(1)} unit="%" icon={<HiOutlineTrash className="w-5 h-5" />} change={-0.8} changeLabel="of total" />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="backdrop-blur-[16px] bg-white/75 border border-white/20 shadow-md">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">Monthly Emissions Trend</CardTitle>
            <div className="flex gap-3 mt-2">
              {(['energy', 'transport', 'waste'] as const).map(cat => (
                <label key={cat} className="flex items-center gap-1.5 text-xs cursor-pointer">
                  <input type="checkbox" checked={chartFilter[cat]} onChange={() => setChartFilter(prev => ({ ...prev, [cat]: !prev[cat] }))} className="rounded border-border accent-primary w-3 h-3" />
                  <span className="capitalize">{cat}</span>
                </label>
              ))}
            </div>
          </CardHeader>
          <CardContent>
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(120, 15%, 88%)" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} stroke="hsl(150, 20%, 45%)" />
                  <YAxis tick={{ fontSize: 11 }} stroke="hsl(150, 20%, 45%)" />
                  <RechartsTooltip contentStyle={{ borderRadius: '0.875rem', border: '1px solid hsl(120, 15%, 88%)', background: 'rgba(255,255,255,0.9)', fontSize: 12 }} />
                  {chartFilter.energy && <Area type="monotone" dataKey="energy" stroke={CHART_COLORS[0]} fill={CHART_COLORS[0]} fillOpacity={0.15} strokeWidth={2} name="Energy" />}
                  {chartFilter.transport && <Area type="monotone" dataKey="transport" stroke={CHART_COLORS[1]} fill={CHART_COLORS[1]} fillOpacity={0.15} strokeWidth={2} name="Transport" />}
                  {chartFilter.waste && <Area type="monotone" dataKey="waste" stroke={CHART_COLORS[2]} fill={CHART_COLORS[2]} fillOpacity={0.15} strokeWidth={2} name="Waste" />}
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-[260px] text-muted-foreground text-sm">
                <p>Enable sample data to see the monthly trend chart</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="backdrop-blur-[16px] bg-white/75 border border-white/20 shadow-md">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">Category Breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            {pieData.length > 0 ? (
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie data={pieData} cx="50%" cy="50%" innerRadius={60} outerRadius={100} dataKey="value" paddingAngle={3} label={({ name, percentage }) => `${name}`}>
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.fill} />
                    ))}
                  </Pie>
                  <RechartsTooltip contentStyle={{ borderRadius: '0.875rem', border: '1px solid hsl(120, 15%, 88%)', background: 'rgba(255,255,255,0.9)', fontSize: 12 }} formatter={(value: number) => [`${value.toFixed(1)} kg CO2e`, '']} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-[260px] text-muted-foreground text-sm">
                <p>No emissions data to display yet</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Quick Entry */}
      <Card className="backdrop-blur-[16px] bg-white/75 border border-white/20 shadow-md">
        <CardHeader>
          <CardTitle className="text-base font-semibold">Quick Entry</CardTitle>
          <CardDescription>Record your emissions data by category</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs value={entryTab} onValueChange={setEntryTab}>
            <TabsList className="mb-4">
              <TabsTrigger value="energy" className="gap-1.5"><HiOutlineLightningBolt className="w-3.5 h-3.5" /> Energy</TabsTrigger>
              <TabsTrigger value="transport" className="gap-1.5"><HiOutlineTruck className="w-3.5 h-3.5" /> Transport</TabsTrigger>
              <TabsTrigger value="waste" className="gap-1.5"><HiOutlineTrash className="w-3.5 h-3.5" /> Waste</TabsTrigger>
            </TabsList>

            <TabsContent value="energy">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <Label htmlFor="elec">Electricity (kWh)</Label>
                  <Input id="elec" type="number" placeholder="0" value={energyForm.electricity_kwh} onChange={(e) => setEnergyForm(prev => ({ ...prev, electricity_kwh: e.target.value }))} />
                </div>
                <div>
                  <Label htmlFor="gas">Gas (therms)</Label>
                  <Input id="gas" type="number" placeholder="0" value={energyForm.gas_therms} onChange={(e) => setEnergyForm(prev => ({ ...prev, gas_therms: e.target.value }))} />
                </div>
                <div>
                  <Label htmlFor="eqhrs">Equipment Hours</Label>
                  <Input id="eqhrs" type="number" placeholder="0" value={energyForm.equipment_hours} onChange={(e) => setEnergyForm(prev => ({ ...prev, equipment_hours: e.target.value }))} />
                </div>
                <div>
                  <Label htmlFor="edate">Date</Label>
                  <Input id="edate" type="date" value={energyForm.date} onChange={(e) => setEnergyForm(prev => ({ ...prev, date: e.target.value }))} />
                </div>
              </div>
              <Button className="mt-4" onClick={handleSaveEnergy}><HiOutlinePlus className="w-4 h-4 mr-1.5" /> Save Entry</Button>
            </TabsContent>

            <TabsContent value="transport">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <Label htmlFor="miles">Delivery Miles</Label>
                  <Input id="miles" type="number" placeholder="0" value={transportForm.delivery_miles} onChange={(e) => setTransportForm(prev => ({ ...prev, delivery_miles: e.target.value }))} />
                </div>
                <div>
                  <Label htmlFor="vtype">Vehicle Type</Label>
                  <Select value={transportForm.vehicle_type} onValueChange={(val) => setTransportForm(prev => ({ ...prev, vehicle_type: val }))}>
                    <SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Diesel">Diesel</SelectItem>
                      <SelectItem value="Gasoline">Gasoline</SelectItem>
                      <SelectItem value="Electric">Electric</SelectItem>
                      <SelectItem value="Hybrid">Hybrid</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="trips">Trips Count</Label>
                  <Input id="trips" type="number" placeholder="0" value={transportForm.trips_count} onChange={(e) => setTransportForm(prev => ({ ...prev, trips_count: e.target.value }))} />
                </div>
                <div>
                  <Label htmlFor="tdate">Date</Label>
                  <Input id="tdate" type="date" value={transportForm.date} onChange={(e) => setTransportForm(prev => ({ ...prev, date: e.target.value }))} />
                </div>
              </div>
              <Button className="mt-4" onClick={handleSaveTransport}><HiOutlinePlus className="w-4 h-4 mr-1.5" /> Save Entry</Button>
            </TabsContent>

            <TabsContent value="waste">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <Label htmlFor="organic">Organic (kg)</Label>
                  <Input id="organic" type="number" placeholder="0" value={wasteForm.organic_kg} onChange={(e) => setWasteForm(prev => ({ ...prev, organic_kg: e.target.value }))} />
                </div>
                <div>
                  <Label htmlFor="recyclable">Recyclable (kg)</Label>
                  <Input id="recyclable" type="number" placeholder="0" value={wasteForm.recyclable_kg} onChange={(e) => setWasteForm(prev => ({ ...prev, recyclable_kg: e.target.value }))} />
                </div>
                <div>
                  <Label htmlFor="landfill">Landfill (kg)</Label>
                  <Input id="landfill" type="number" placeholder="0" value={wasteForm.landfill_kg} onChange={(e) => setWasteForm(prev => ({ ...prev, landfill_kg: e.target.value }))} />
                </div>
                <div>
                  <Label htmlFor="wdate">Date</Label>
                  <Input id="wdate" type="date" value={wasteForm.date} onChange={(e) => setWasteForm(prev => ({ ...prev, date: e.target.value }))} />
                </div>
              </div>
              <Button className="mt-4" onClick={handleSaveWaste}><HiOutlinePlus className="w-4 h-4 mr-1.5" /> Save Entry</Button>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Recent Entries Table */}
      <Card className="backdrop-blur-[16px] bg-white/75 border border-white/20 shadow-md">
        <CardHeader>
          <CardTitle className="text-base font-semibold">Recent Entries</CardTitle>
          <CardDescription>Last 10 recorded emissions entries</CardDescription>
        </CardHeader>
        <CardContent>
          {last10.length > 0 ? (
            <ScrollArea className="w-full">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Category</TableHead>
                    <TableHead>Details</TableHead>
                    <TableHead className="text-right">CO2e (kg)</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {last10.map(entry => (
                    <TableRow key={entry.id}>
                      <TableCell>
                        <Badge variant={entry.category === 'Energy' ? 'default' : entry.category === 'Transport' ? 'secondary' : 'outline'} className="text-xs">
                          {entry.category === 'Energy' && <HiOutlineLightningBolt className="w-3 h-3 mr-1" />}
                          {entry.category === 'Transport' && <HiOutlineTruck className="w-3 h-3 mr-1" />}
                          {entry.category === 'Waste' && <HiOutlineTrash className="w-3 h-3 mr-1" />}
                          {entry.category}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm">{entry.details}</TableCell>
                      <TableCell className="text-right font-medium">{entry.co2e_kg.toFixed(1)}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{entry.date}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" onClick={() => onDeleteEntry(entry.id)} className="text-destructive hover:text-destructive/80 h-7 w-7 p-0">
                          <HiOutlineX className="w-4 h-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <HiOutlineChartBar className="w-10 h-10 mx-auto mb-3 opacity-40" />
              <p className="text-sm font-medium">No entries recorded yet</p>
              <p className="text-xs mt-1">Use the Quick Entry form above to start tracking your emissions</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Insights Page
// ---------------------------------------------------------------------------

function InsightsPage({ entries, showSample, setActiveAgentId, notification, setNotification }: {
  entries: EmissionEntry[]
  showSample: boolean
  setActiveAgentId: (id: string | null) => void
  notification: NotificationState | null
  setNotification: (n: NotificationState | null) => void
}) {
  const [loading, setLoading] = useState(false)
  const [advisorData, setAdvisorData] = useState<CarbonAdvisorResponse | null>(null)
  const [recStatuses, setRecStatuses] = useState<RecommendationStatus>({})
  const [reductionGoal, setReductionGoal] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    try {
      const saved = localStorage.getItem('gt_rec_statuses')
      if (saved) setRecStatuses(JSON.parse(saved))
      const savedGoal = localStorage.getItem('gt_reduction_goal')
      if (savedGoal) setReductionGoal(savedGoal)
    } catch {}
  }, [])

  useEffect(() => {
    try { localStorage.setItem('gt_rec_statuses', JSON.stringify(recStatuses)) } catch {}
  }, [recStatuses])

  const displayEntries = showSample ? [...sampleEntries, ...entries] : entries
  const totalCO2e = displayEntries.reduce((sum, e) => sum + e.co2e_kg, 0)
  const energyCO2e = displayEntries.filter(e => e.category === 'Energy').reduce((sum, e) => sum + e.co2e_kg, 0)
  const transportCO2e = displayEntries.filter(e => e.category === 'Transport').reduce((sum, e) => sum + e.co2e_kg, 0)
  const wasteCO2e = displayEntries.filter(e => e.category === 'Waste').reduce((sum, e) => sum + e.co2e_kg, 0)

  const handleAnalyze = async () => {
    setLoading(true)
    setError(null)
    setActiveAgentId(CARBON_ADVISOR_ID)
    try {
      const entrySummary = displayEntries.map(e => `${e.category}: ${e.details} (${e.co2e_kg} kg CO2e on ${e.date})`).join('; ')
      const message = `Analyze emissions data for a food service business. Total entries: ${displayEntries.length}. Total CO2e: ${totalCO2e.toFixed(1)} kg. Breakdown - Energy: ${energyCO2e.toFixed(1)} kg, Transport: ${transportCO2e.toFixed(1)} kg, Waste: ${wasteCO2e.toFixed(1)} kg. Details: ${entrySummary}. Provide sustainability score, top emission sources, and actionable recommendations with cost savings estimates.`
      const result = await callAIAgent(message, CARBON_ADVISOR_ID)
      if (result.success) {
        const data = result?.response?.result as unknown as CarbonAdvisorResponse
        setAdvisorData(data ?? null)
        setNotification({ type: 'success', message: 'Analysis complete! Review your sustainability insights below.' })
      } else {
        setError(result?.error ?? 'Failed to analyze emissions data.')
        setNotification({ type: 'error', message: result?.error ?? 'Analysis failed. Please try again.' })
      }
    } catch (err) {
      setError('An unexpected error occurred during analysis.')
      setNotification({ type: 'error', message: 'An unexpected error occurred.' })
    } finally {
      setLoading(false)
      setActiveAgentId(null)
    }
  }

  const recommendations = Array.isArray(advisorData?.recommendations) ? advisorData.recommendations : []
  const topSources = Array.isArray(advisorData?.top_emission_sources) ? advisorData.top_emission_sources : []

  const plannedOrCompleted = recommendations.filter((_, i) => {
    const key = `rec_${i}`
    return recStatuses[key] === 'planned' || recStatuses[key] === 'completed'
  }).length
  const progressPct = recommendations.length > 0 ? (plannedOrCompleted / recommendations.length) * 100 : 0

  const goalKg = parseFloat(reductionGoal) || 0
  const totalSavings = recommendations.filter((_, i) => recStatuses[`rec_${i}`] === 'completed').reduce((sum, r) => sum + (r?.estimated_co2e_savings_kg ?? 0), 0)
  const goalProgressPct = goalKg > 0 ? Math.min((totalSavings / goalKg) * 100, 100) : 0

  const sustainabilityScore = advisorData?.sustainability_score ?? 0

  return (
    <div className="space-y-6">
      {/* Summary Banner */}
      <Card className="backdrop-blur-[16px] bg-white/75 border border-white/20 shadow-md bg-gradient-to-r from-primary/5 via-accent/5 to-transparent">
        <CardContent className="p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-semibold">Emissions Summary</h3>
              <p className="text-sm text-muted-foreground mt-1">Based on {displayEntries.length} recorded entries</p>
            </div>
            <div className="flex gap-6 text-center">
              <div>
                <div className="text-xl font-semibold">{totalCO2e.toFixed(0)}</div>
                <div className="text-xs text-muted-foreground">Total kg CO2e</div>
              </div>
              <Separator orientation="vertical" className="h-10" />
              <div>
                <div className="text-xl font-semibold text-primary">{energyCO2e.toFixed(0)}</div>
                <div className="text-xs text-muted-foreground">Energy</div>
              </div>
              <div>
                <div className="text-xl font-semibold" style={{ color: CHART_COLORS[1] }}>{transportCO2e.toFixed(0)}</div>
                <div className="text-xs text-muted-foreground">Transport</div>
              </div>
              <div>
                <div className="text-xl font-semibold" style={{ color: CHART_COLORS[2] }}>{wasteCO2e.toFixed(0)}</div>
                <div className="text-xs text-muted-foreground">Waste</div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* CTA */}
      <div className="flex flex-wrap items-center gap-4">
        <Button onClick={handleAnalyze} disabled={loading} size="lg" className="gap-2">
          {loading ? <FiLoader className="w-4 h-4 animate-spin" /> : <FiTarget className="w-4 h-4" />}
          {loading ? 'Analyzing...' : 'Analyze & Get Recommendations'}
        </Button>
        {displayEntries.length === 0 && (
          <p className="text-sm text-muted-foreground">Add some emissions entries first, or enable sample data.</p>
        )}
      </div>

      {error && !loading && (
        <Card className="border-destructive/30 bg-destructive/5">
          <CardContent className="p-4 flex items-center gap-3">
            <FiAlertTriangle className="w-5 h-5 text-destructive flex-shrink-0" />
            <div>
              <p className="text-sm font-medium text-destructive">Analysis Failed</p>
              <p className="text-xs text-muted-foreground mt-0.5">{error}</p>
            </div>
            <Button variant="outline" size="sm" className="ml-auto" onClick={handleAnalyze}>Retry</Button>
          </CardContent>
        </Card>
      )}

      {loading && <LoadingSkeleton />}

      {/* Results */}
      {advisorData && !loading && (
        <>
          {/* Sustainability Score and Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="backdrop-blur-[16px] bg-white/75 border border-white/20 shadow-md">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold">Sustainability Score</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col items-center py-4">
                <div className="relative w-32 h-32">
                  <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                    <circle cx="60" cy="60" r="50" fill="none" stroke="hsl(120, 12%, 90%)" strokeWidth="10" />
                    <circle cx="60" cy="60" r="50" fill="none" stroke="hsl(142, 76%, 26%)" strokeWidth="10" strokeDasharray={`${(sustainabilityScore / 100) * 314} 314`} strokeLinecap="round" />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-3xl font-semibold">{sustainabilityScore}</span>
                    <span className="text-xs text-muted-foreground">/100</span>
                  </div>
                </div>
                <Badge variant={sustainabilityScore >= 70 ? 'default' : sustainabilityScore >= 40 ? 'secondary' : 'destructive'} className="mt-3">
                  {sustainabilityScore >= 70 ? 'Good' : sustainabilityScore >= 40 ? 'Fair' : 'Needs Improvement'}
                </Badge>
              </CardContent>
            </Card>

            <Card className="backdrop-blur-[16px] bg-white/75 border border-white/20 shadow-md lg:col-span-2">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold">Analysis Summary</CardTitle>
              </CardHeader>
              <CardContent>
                <ScrollArea className="max-h-[200px]">
                  {renderMarkdown(advisorData?.summary ?? '')}
                </ScrollArea>
              </CardContent>
            </Card>
          </div>

          {/* Top Emission Sources */}
          {topSources.length > 0 && (
            <Card className="backdrop-blur-[16px] bg-white/75 border border-white/20 shadow-md">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold">Top Emission Sources</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {topSources.map((src, i) => (
                    <div key={i} className="flex items-center gap-3 p-3 rounded-[0.875rem] bg-secondary/50">
                      <div className="w-10 h-10 rounded-full flex items-center justify-center text-primary-foreground text-sm font-semibold" style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }}>
                        {(src?.percentage ?? 0).toFixed(0)}%
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{src?.source ?? 'Unknown'}</p>
                        <p className="text-xs text-muted-foreground">{src?.category ?? ''} -- {(src?.co2e_kg ?? 0).toFixed(1)} kg CO2e</p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Recommendations */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold">Recommendations</h3>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span>{plannedOrCompleted}/{recommendations.length} actioned</span>
                <div className="w-32">
                  <Progress value={progressPct} className="h-2" />
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {recommendations.map((rec, i) => {
                const key = `rec_${i}`
                const status = recStatuses[key] ?? 'none'
                return (
                  <Card key={i} className="backdrop-blur-[16px] bg-white/75 border border-white/20 shadow-md">
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <Badge variant={(rec?.priority ?? '').toLowerCase() === 'high' ? 'destructive' : (rec?.priority ?? '').toLowerCase() === 'medium' ? 'secondary' : 'default'} className="text-xs">
                          {rec?.priority ?? 'Medium'} Priority
                        </Badge>
                        <Badge variant="outline" className="text-xs">
                          {(rec?.difficulty ?? 'Medium')}
                        </Badge>
                      </div>
                      <CardTitle className="text-sm font-semibold mt-2 flex items-center gap-2">
                        {(rec?.category ?? '') === 'Energy' && <HiOutlineLightningBolt className="w-4 h-4 text-primary flex-shrink-0" />}
                        {(rec?.category ?? '') === 'Transport' && <HiOutlineTruck className="w-4 h-4 flex-shrink-0" style={{ color: CHART_COLORS[1] }} />}
                        {(rec?.category ?? '') === 'Waste' && <HiOutlineTrash className="w-4 h-4 flex-shrink-0" style={{ color: CHART_COLORS[2] }} />}
                        {rec?.title ?? 'Recommendation'}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="pb-3">
                      <p className="text-xs text-muted-foreground mb-3">{rec?.description ?? ''}</p>
                      <div className="flex flex-wrap gap-3 text-xs">
                        <div>
                          <span className="text-muted-foreground">CO2e Savings: </span>
                          <span className="font-medium text-primary">{(rec?.estimated_co2e_savings_kg ?? 0).toFixed(0)} kg</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Cost Savings: </span>
                          <span className="font-medium">{rec?.estimated_cost_savings ?? 'N/A'}</span>
                        </div>
                      </div>
                    </CardContent>
                    <CardFooter className="pt-0 pb-3 px-6">
                      <Select value={status} onValueChange={(val) => setRecStatuses(prev => ({ ...prev, [key]: val }))}>
                        <SelectTrigger className="h-8 text-xs">
                          <SelectValue placeholder="Set status" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">Not Started</SelectItem>
                          <SelectItem value="planned">Planned</SelectItem>
                          <SelectItem value="completed">Completed</SelectItem>
                        </SelectContent>
                      </Select>
                    </CardFooter>
                  </Card>
                )
              })}
            </div>
          </div>

          {/* Reduction Goal */}
          <Card className="backdrop-blur-[16px] bg-white/75 border border-white/20 shadow-md">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold">Reduction Goal</CardTitle>
              <CardDescription>Set your annual CO2e reduction target</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap items-end gap-4">
                <div className="flex-1 min-w-[180px]">
                  <Label htmlFor="goal">Annual Target (kg CO2e)</Label>
                  <Input id="goal" type="number" placeholder="e.g. 500" value={reductionGoal} onChange={(e) => { setReductionGoal(e.target.value); try { localStorage.setItem('gt_reduction_goal', e.target.value) } catch {} }} />
                </div>
                <div className="flex-1 min-w-[250px]">
                  <div className="flex justify-between text-xs text-muted-foreground mb-1">
                    <span>Progress: {totalSavings.toFixed(0)} / {goalKg > 0 ? goalKg : '?'} kg saved</span>
                    <span>{goalProgressPct.toFixed(0)}%</span>
                  </div>
                  <Progress value={goalProgressPct} className="h-3" />
                </div>
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {/* Empty state when no analysis has been done */}
      {!advisorData && !loading && !error && (
        <Card className="backdrop-blur-[16px] bg-white/75 border border-white/20 shadow-md">
          <CardContent className="py-16 text-center">
            <FiTarget className="w-12 h-12 mx-auto mb-4 text-muted-foreground/40" />
            <h3 className="text-lg font-medium mb-2">Ready to Analyze Your Carbon Footprint</h3>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">Click "Analyze & Get Recommendations" to send your emissions data to our AI advisor. You will receive a sustainability score, top emission sources, and actionable recommendations.</p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Reports Page
// ---------------------------------------------------------------------------

function ReportsPage({ entries, showSample, setActiveAgentId, notification, setNotification }: {
  entries: EmissionEntry[]
  showSample: boolean
  setActiveAgentId: (id: string | null) => void
  notification: NotificationState | null
  setNotification: (n: NotificationState | null) => void
}) {
  const [loading, setLoading] = useState(false)
  const [reportType, setReportType] = useState('Full')
  const [reports, setReports] = useState<SavedReport[]>([])
  const [selectedReport, setSelectedReport] = useState<SavedReport | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Schedule state
  const [schedule, setSchedule] = useState<Schedule | null>(null)
  const [scheduleLoading, setScheduleLoading] = useState(false)
  const [scheduleLogs, setScheduleLogs] = useState<ExecutionLog[]>([])
  const [logsLoading, setLogsLoading] = useState(false)
  const [scheduleError, setScheduleError] = useState<string | null>(null)

  useEffect(() => {
    try {
      const saved = localStorage.getItem('gt_reports')
      if (saved) setReports(JSON.parse(saved))
    } catch {}
    loadSchedule()
  }, [])

  useEffect(() => {
    try { localStorage.setItem('gt_reports', JSON.stringify(reports)) } catch {}
  }, [reports])

  const loadSchedule = async () => {
    setScheduleLoading(true)
    setScheduleError(null)
    try {
      const res = await getSchedule(REPORT_SCHEDULE_ID)
      if (res.success && res.schedule) {
        setSchedule(res.schedule)
      } else {
        setScheduleError(res.error ?? 'Could not load schedule info.')
      }
    } catch {
      setScheduleError('Failed to connect to scheduler.')
    }
    setScheduleLoading(false)
  }

  const loadLogs = async () => {
    setLogsLoading(true)
    try {
      const res = await getScheduleLogs(REPORT_SCHEDULE_ID, { limit: 10 })
      if (res.success) {
        setScheduleLogs(Array.isArray(res.executions) ? res.executions : [])
      }
    } catch {}
    setLogsLoading(false)
  }

  const handleToggleSchedule = async () => {
    if (!schedule) return
    setScheduleLoading(true)
    setScheduleError(null)
    try {
      if (schedule.is_active) {
        await pauseSchedule(REPORT_SCHEDULE_ID)
      } else {
        await resumeSchedule(REPORT_SCHEDULE_ID)
      }
      // Refresh schedule list to get updated state
      const res = await getSchedule(REPORT_SCHEDULE_ID)
      if (res.success && res.schedule) {
        setSchedule(res.schedule)
      }
      setNotification({ type: 'success', message: `Schedule ${schedule.is_active ? 'paused' : 'resumed'} successfully.` })
    } catch {
      setScheduleError('Failed to toggle schedule.')
    }
    setScheduleLoading(false)
  }

  const handleTriggerNow = async () => {
    setScheduleLoading(true)
    try {
      const res = await triggerScheduleNow(REPORT_SCHEDULE_ID)
      if (res.success) {
        setNotification({ type: 'success', message: 'Schedule triggered! Report will be generated shortly.' })
      } else {
        setScheduleError(res.error ?? 'Failed to trigger.')
      }
    } catch {
      setScheduleError('Failed to trigger schedule.')
    }
    setScheduleLoading(false)
  }

  const displayEntries = showSample ? [...sampleEntries, ...entries] : entries

  const handleGenerateReport = async () => {
    setLoading(true)
    setError(null)
    setActiveAgentId(REPORT_GENERATOR_ID)
    try {
      const totalCO2e = displayEntries.reduce((sum, e) => sum + e.co2e_kg, 0)
      const energyCO2e = displayEntries.filter(e => e.category === 'Energy').reduce((sum, e) => sum + e.co2e_kg, 0)
      const transportCO2e = displayEntries.filter(e => e.category === 'Transport').reduce((sum, e) => sum + e.co2e_kg, 0)
      const wasteCO2e = displayEntries.filter(e => e.category === 'Waste').reduce((sum, e) => sum + e.co2e_kg, 0)
      const entrySummary = displayEntries.map(e => `${e.category}: ${e.details} (${e.co2e_kg} kg CO2e)`).join('; ')

      const message = `Generate a ${reportType} carbon footprint report for a food service business. Total emissions: ${totalCO2e.toFixed(1)} kg CO2e. Energy: ${energyCO2e.toFixed(1)} kg, Transport: ${transportCO2e.toFixed(1)} kg, Waste: ${wasteCO2e.toFixed(1)} kg. Entry details: ${entrySummary}. Report type: ${reportType}. Include executive summary, emissions breakdown by category, trend analysis, reduction progress assessment, recommendations summary, and compliance notes. Format as a professional report.`

      const result = await callAIAgent(message, REPORT_GENERATOR_ID)
      if (result.success) {
        const data = result?.response?.result as unknown as ReportGeneratorResponse
        const files = Array.isArray(result?.module_outputs?.artifact_files) ? result.module_outputs!.artifact_files : []
        const pdfUrl = (files.length > 0 ? files[0]?.file_url : null) ?? null

        const newReport: SavedReport = {
          id: generateId(),
          title: data?.report_title ?? `${reportType} Report`,
          type: data?.report_type ?? reportType,
          date: data?.generated_date ?? new Date().toISOString().split('T')[0],
          data: data ?? null,
          pdfUrl,
        }
        setReports(prev => [newReport, ...prev])
        setNotification({ type: 'success', message: 'Report generated successfully!' })
      } else {
        setError(result?.error ?? 'Failed to generate report.')
        setNotification({ type: 'error', message: result?.error ?? 'Report generation failed.' })
      }
    } catch (err) {
      setError('An unexpected error occurred.')
      setNotification({ type: 'error', message: 'An unexpected error occurred.' })
    } finally {
      setLoading(false)
      setActiveAgentId(null)
    }
  }

  return (
    <div className="space-y-6">
      {/* Action Bar */}
      <Card className="backdrop-blur-[16px] bg-white/75 border border-white/20 shadow-md">
        <CardContent className="p-5">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex-1 min-w-[200px]">
              <Label>Report Type</Label>
              <Select value={reportType} onValueChange={setReportType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Full">Full Report</SelectItem>
                  <SelectItem value="Compliance">Compliance Report</SelectItem>
                  <SelectItem value="Marketing">Marketing / Sustainability Report</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button onClick={handleGenerateReport} disabled={loading} className="gap-2 mt-5">
              {loading ? <FiLoader className="w-4 h-4 animate-spin" /> : <HiOutlineDocumentReport className="w-4 h-4" />}
              {loading ? 'Generating...' : 'Generate Report'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {error && (
        <Card className="border-destructive/30 bg-destructive/5">
          <CardContent className="p-4 flex items-center gap-3">
            <FiAlertTriangle className="w-5 h-5 text-destructive flex-shrink-0" />
            <p className="text-sm text-destructive">{error}</p>
            <Button variant="outline" size="sm" className="ml-auto" onClick={handleGenerateReport}>Retry</Button>
          </CardContent>
        </Card>
      )}

      {loading && <LoadingSkeleton />}

      {/* Schedule Info */}
      <Card className="backdrop-blur-[16px] bg-white/75 border border-white/20 shadow-md">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <CardTitle className="text-base font-semibold">Scheduled Reports</CardTitle>
            <Badge variant={schedule?.is_active ? 'default' : 'secondary'} className="text-xs">
              {schedule?.is_active ? 'Active' : 'Paused'}
            </Badge>
          </div>
          <CardDescription>Auto-generated weekly reports via schedule</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <div className="flex items-center gap-2">
              <HiOutlineClock className="w-4 h-4 text-muted-foreground" />
              <span className="text-muted-foreground">Schedule:</span>
              <span className="font-medium">{cronToHuman('0 8 * * 1')}</span>
              <span className="text-xs text-muted-foreground">(America/New_York)</span>
            </div>
            {schedule?.next_run_time && (
              <div className="flex items-center gap-2">
                <HiOutlineCalendar className="w-4 h-4 text-muted-foreground" />
                <span className="text-muted-foreground">Next run:</span>
                <span className="font-medium">{schedule.next_run_time}</span>
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={handleToggleSchedule} disabled={scheduleLoading || !schedule} className="gap-1.5">
              {schedule?.is_active ? <HiOutlinePause className="w-3.5 h-3.5" /> : <HiOutlinePlay className="w-3.5 h-3.5" />}
              {schedule?.is_active ? 'Pause Schedule' : 'Resume Schedule'}
            </Button>
            <Button variant="outline" size="sm" onClick={handleTriggerNow} disabled={scheduleLoading} className="gap-1.5">
              <HiOutlinePlay className="w-3.5 h-3.5" />
              Run Now
            </Button>
            <Button variant="ghost" size="sm" onClick={loadLogs} disabled={logsLoading} className="gap-1.5">
              <HiOutlineRefresh className={cn("w-3.5 h-3.5", logsLoading && "animate-spin")} />
              View Logs
            </Button>
          </div>
          {scheduleError && <p className="text-xs text-destructive">{scheduleError}</p>}

          {/* Schedule Logs */}
          {scheduleLogs.length > 0 && (
            <ScrollArea className="max-h-[200px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs">Executed At</TableHead>
                    <TableHead className="text-xs">Status</TableHead>
                    <TableHead className="text-xs">Attempt</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {scheduleLogs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="text-xs">{log.executed_at ? new Date(log.executed_at).toLocaleString() : 'N/A'}</TableCell>
                      <TableCell>
                        <Badge variant={log.success ? 'default' : 'destructive'} className="text-xs">
                          {log.success ? 'Success' : 'Failed'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs">{log.attempt}/{log.max_attempts}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      {/* Report History */}
      <Card className="backdrop-blur-[16px] bg-white/75 border border-white/20 shadow-md">
        <CardHeader>
          <CardTitle className="text-base font-semibold">Report History</CardTitle>
          <CardDescription>Previously generated carbon footprint reports</CardDescription>
        </CardHeader>
        <CardContent>
          {reports.length > 0 ? (
            <ScrollArea className="w-full">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Report Name</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {reports.map(report => (
                    <TableRow key={report.id}>
                      <TableCell className="font-medium text-sm">{report.title}</TableCell>
                      <TableCell><Badge variant="outline" className="text-xs">{report.type}</Badge></TableCell>
                      <TableCell className="text-sm text-muted-foreground">{report.date}</TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button variant="ghost" size="sm" onClick={() => setSelectedReport(report)} className="h-7 gap-1 text-xs">
                            <HiOutlineEye className="w-3.5 h-3.5" /> View
                          </Button>
                          {report.pdfUrl && (
                            <a href={report.pdfUrl} target="_blank" rel="noopener noreferrer">
                              <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs">
                                <HiOutlineDownload className="w-3.5 h-3.5" /> PDF
                              </Button>
                            </a>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <FiFileText className="w-10 h-10 mx-auto mb-3 opacity-40" />
              <p className="text-sm font-medium">No reports generated yet</p>
              <p className="text-xs mt-1">Select a report type and click Generate Report to create your first report</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Report Preview Dialog */}
      <Dialog open={!!selectedReport} onOpenChange={(open) => { if (!open) setSelectedReport(null) }}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{selectedReport?.title ?? 'Report'}</DialogTitle>
            <DialogDescription>{selectedReport?.type ?? ''} -- {selectedReport?.date ?? ''}</DialogDescription>
          </DialogHeader>
          {selectedReport?.data && (
            <div className="space-y-4 text-sm">
              {selectedReport.data.period_covered && (
                <p className="text-xs text-muted-foreground">Period: {selectedReport.data.period_covered}</p>
              )}

              <div>
                <h4 className="font-semibold mb-1">Executive Summary</h4>
                {renderMarkdown(selectedReport.data.executive_summary ?? '')}
              </div>

              <Separator />

              <div>
                <h4 className="font-semibold mb-1">Total Emissions</h4>
                <p className="text-2xl font-semibold text-primary">{(selectedReport.data.total_emissions_tonnes ?? 0).toFixed(2)} <span className="text-sm font-normal text-muted-foreground">tonnes CO2e</span></p>
              </div>

              {Array.isArray(selectedReport.data.emissions_breakdown) && selectedReport.data.emissions_breakdown.length > 0 && (
                <div>
                  <h4 className="font-semibold mb-2">Emissions Breakdown</h4>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-xs">Category</TableHead>
                        <TableHead className="text-xs text-right">CO2e (tonnes)</TableHead>
                        <TableHead className="text-xs text-right">%</TableHead>
                        <TableHead className="text-xs">Key Sources</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {selectedReport.data.emissions_breakdown.map((item, i) => (
                        <TableRow key={i}>
                          <TableCell className="text-xs font-medium">{item?.category ?? ''}</TableCell>
                          <TableCell className="text-xs text-right">{(item?.co2e_tonnes ?? 0).toFixed(2)}</TableCell>
                          <TableCell className="text-xs text-right">{(item?.percentage ?? 0).toFixed(1)}%</TableCell>
                          <TableCell className="text-xs">{item?.key_sources ?? ''}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}

              {selectedReport.data.trend_analysis && (
                <div>
                  <h4 className="font-semibold mb-1">Trend Analysis</h4>
                  {renderMarkdown(selectedReport.data.trend_analysis)}
                </div>
              )}

              {selectedReport.data.reduction_progress && (
                <div>
                  <h4 className="font-semibold mb-1">Reduction Progress</h4>
                  {renderMarkdown(selectedReport.data.reduction_progress)}
                </div>
              )}

              {selectedReport.data.recommendations_summary && (
                <div>
                  <h4 className="font-semibold mb-1">Recommendations</h4>
                  {renderMarkdown(selectedReport.data.recommendations_summary)}
                </div>
              )}

              {selectedReport.data.compliance_notes && (
                <div>
                  <h4 className="font-semibold mb-1">Compliance Notes</h4>
                  {renderMarkdown(selectedReport.data.compliance_notes)}
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            {selectedReport?.pdfUrl && (
              <a href={selectedReport.pdfUrl} target="_blank" rel="noopener noreferrer">
                <Button variant="outline" className="gap-1.5">
                  <HiOutlineDownload className="w-4 h-4" /> Download PDF
                </Button>
              </a>
            )}
            <Button variant="secondary" onClick={() => setSelectedReport(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Settings Page
// ---------------------------------------------------------------------------

function SettingsPage({ notification, setNotification }: {
  notification: NotificationState | null
  setNotification: (n: NotificationState | null) => void
}) {
  const [business, setBusiness] = useState<BusinessSettings>({ name: 'My Restaurant', type: 'Restaurant', location: '', size: 'Small' })
  const [factors, setFactors] = useState<EmissionFactorOverrides>({
    electricity_kwh: '', gas_therms: '', diesel_mile: '', gasoline_mile: '', electric_mile: '', hybrid_mile: '', organic_kg: '', recyclable_kg: '', landfill_kg: '',
  })

  useEffect(() => {
    try {
      const savedBiz = localStorage.getItem('gt_business')
      if (savedBiz) setBusiness(JSON.parse(savedBiz))
      const savedFactors = localStorage.getItem('gt_factors')
      if (savedFactors) setFactors(JSON.parse(savedFactors))
    } catch {}
  }, [])

  const handleSaveBusiness = () => {
    try { localStorage.setItem('gt_business', JSON.stringify(business)) } catch {}
    setNotification({ type: 'success', message: 'Business profile saved.' })
  }

  const handleSaveFactors = () => {
    try { localStorage.setItem('gt_factors', JSON.stringify(factors)) } catch {}
    setNotification({ type: 'success', message: 'Emission factor overrides saved.' })
  }

  return (
    <div className="space-y-6 max-w-2xl">
      {/* Business Profile */}
      <Card className="backdrop-blur-[16px] bg-white/75 border border-white/20 shadow-md">
        <CardHeader>
          <CardTitle className="text-base font-semibold">Business Profile</CardTitle>
          <CardDescription>Your food service business details</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="bname">Business Name</Label>
            <Input id="bname" value={business.name} onChange={(e) => setBusiness(prev => ({ ...prev, name: e.target.value }))} />
          </div>
          <div>
            <Label htmlFor="btype">Business Type</Label>
            <Select value={business.type} onValueChange={(val) => setBusiness(prev => ({ ...prev, type: val }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Restaurant">Restaurant</SelectItem>
                <SelectItem value="Cafe">Cafe</SelectItem>
                <SelectItem value="Catering">Catering</SelectItem>
                <SelectItem value="Food Truck">Food Truck</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="bloc">Location</Label>
            <Input id="bloc" placeholder="City, State" value={business.location} onChange={(e) => setBusiness(prev => ({ ...prev, location: e.target.value }))} />
          </div>
          <div>
            <Label htmlFor="bsize">Business Size</Label>
            <Select value={business.size} onValueChange={(val) => setBusiness(prev => ({ ...prev, size: val }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Small">Small</SelectItem>
                <SelectItem value="Medium">Medium</SelectItem>
                <SelectItem value="Large">Large</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button onClick={handleSaveBusiness}><HiOutlineCheck className="w-4 h-4 mr-1.5" /> Save Profile</Button>
        </CardContent>
      </Card>

      {/* Emission Factors */}
      <Card className="backdrop-blur-[16px] bg-white/75 border border-white/20 shadow-md">
        <CardHeader>
          <CardTitle className="text-base font-semibold">Emission Factor Overrides</CardTitle>
          <CardDescription>Leave empty to use defaults. Values are in kg CO2e per unit.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {([
              { key: 'electricity_kwh' as const, label: 'Electricity (kg/kWh)', def: EMISSION_FACTORS.electricity_kwh },
              { key: 'gas_therms' as const, label: 'Gas (kg/therm)', def: EMISSION_FACTORS.gas_therms },
              { key: 'diesel_mile' as const, label: 'Diesel (kg/mile)', def: EMISSION_FACTORS.diesel_mile },
              { key: 'gasoline_mile' as const, label: 'Gasoline (kg/mile)', def: EMISSION_FACTORS.gasoline_mile },
              { key: 'electric_mile' as const, label: 'Electric (kg/mile)', def: EMISSION_FACTORS.electric_mile },
              { key: 'hybrid_mile' as const, label: 'Hybrid (kg/mile)', def: EMISSION_FACTORS.hybrid_mile },
              { key: 'organic_kg' as const, label: 'Organic Waste (kg/kg)', def: EMISSION_FACTORS.organic_kg },
              { key: 'recyclable_kg' as const, label: 'Recyclable (kg/kg)', def: EMISSION_FACTORS.recyclable_kg },
              { key: 'landfill_kg' as const, label: 'Landfill (kg/kg)', def: EMISSION_FACTORS.landfill_kg },
            ]).map(f => (
              <div key={f.key}>
                <Label className="text-xs">{f.label} <span className="text-muted-foreground">(default: {f.def})</span></Label>
                <Input type="number" step="0.01" placeholder={String(f.def)} value={factors[f.key]} onChange={(e) => setFactors(prev => ({ ...prev, [f.key]: e.target.value }))} />
              </div>
            ))}
          </div>
          <Button onClick={handleSaveFactors}><HiOutlineCheck className="w-4 h-4 mr-1.5" /> Save Factors</Button>
        </CardContent>
      </Card>

      {/* Report Schedule Info */}
      <Card className="backdrop-blur-[16px] bg-white/75 border border-white/20 shadow-md">
        <CardHeader>
          <CardTitle className="text-base font-semibold">Report Schedule</CardTitle>
          <CardDescription>Automated weekly report generation</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div className="flex items-center gap-2">
            <HiOutlineClock className="w-4 h-4 text-muted-foreground" />
            <span className="text-muted-foreground">Schedule:</span>
            <span className="font-medium">{cronToHuman('0 8 * * 1')}</span>
          </div>
          <div className="flex items-center gap-2">
            <HiOutlineCalendar className="w-4 h-4 text-muted-foreground" />
            <span className="text-muted-foreground">Timezone:</span>
            <span className="font-medium">America/New_York</span>
          </div>
          <p className="text-xs text-muted-foreground mt-2">Manage schedule controls from the Reports page.</p>
        </CardContent>
      </Card>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Main Page
// ---------------------------------------------------------------------------

export default function Page() {
  const [activePage, setActivePage] = useState<'dashboard' | 'insights' | 'reports' | 'settings'>('dashboard')
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [showSample, setShowSample] = useState(false)
  const [entries, setEntries] = useState<EmissionEntry[]>([])
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [notification, setNotification] = useState<NotificationState | null>(null)
  const [emissionFactorOverrides, setEmissionFactorOverrides] = useState<EmissionFactorOverrides>({
    electricity_kwh: '', gas_therms: '', diesel_mile: '', gasoline_mile: '', electric_mile: '', hybrid_mile: '', organic_kg: '', recyclable_kg: '', landfill_kg: '',
  })

  useEffect(() => {
    try {
      const savedEntries = localStorage.getItem('gt_entries')
      if (savedEntries) setEntries(JSON.parse(savedEntries))
      const savedFactors = localStorage.getItem('gt_factors')
      if (savedFactors) setEmissionFactorOverrides(JSON.parse(savedFactors))
    } catch {}
  }, [])

  useEffect(() => {
    try { localStorage.setItem('gt_entries', JSON.stringify(entries)) } catch {}
  }, [entries])

  const handleAddEntry = (entry: EmissionEntry) => {
    setEntries(prev => [...prev, entry])
  }

  const handleDeleteEntry = (id: string) => {
    setEntries(prev => prev.filter(e => e.id !== id))
    setNotification({ type: 'info', message: 'Entry deleted.' })
  }

  // Auto-dismiss notifications
  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => setNotification(null), 5000)
      return () => clearTimeout(timer)
    }
  }, [notification])

  const navItems = [
    { id: 'dashboard' as const, label: 'Dashboard', icon: <HiOutlineHome className="w-5 h-5" /> },
    { id: 'insights' as const, label: 'Insights', icon: <HiOutlineChartBar className="w-5 h-5" /> },
    { id: 'reports' as const, label: 'Reports', icon: <HiOutlineDocumentReport className="w-5 h-5" /> },
    { id: 'settings' as const, label: 'Settings', icon: <HiOutlineCog className="w-5 h-5" /> },
  ]

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background text-foreground" style={{ background: 'linear-gradient(135deg, hsl(120, 25%, 96%) 0%, hsl(140, 30%, 94%) 35%, hsl(160, 25%, 95%) 70%, hsl(100, 20%, 96%) 100%)' }}>
        <div className="flex min-h-screen">
          {/* Sidebar */}
          <aside className={cn("fixed inset-y-0 left-0 z-30 flex flex-col border-r border-border bg-white/80 backdrop-blur-[16px] transition-all duration-300", sidebarOpen ? "w-56" : "w-16")}>
            {/* Sidebar Header */}
            <div className="flex items-center justify-between p-4 border-b border-border">
              {sidebarOpen && (
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-[0.875rem] bg-primary flex items-center justify-center">
                    <HiOutlineChartBar className="w-4 h-4 text-primary-foreground" />
                  </div>
                  <span className="text-sm font-semibold">GreenTrace</span>
                </div>
              )}
              <button onClick={() => setSidebarOpen(!sidebarOpen)} className="p-1.5 rounded-lg hover:bg-secondary transition-colors">
                {sidebarOpen ? <HiOutlineChevronLeft className="w-4 h-4" /> : <HiOutlineChevronRight className="w-4 h-4" />}
              </button>
            </div>

            {/* Nav Items */}
            <nav className="flex-1 p-2 space-y-1">
              {navItems.map(item => (
                <button key={item.id} onClick={() => setActivePage(item.id)} className={cn("w-full flex items-center gap-3 px-3 py-2.5 rounded-[0.875rem] text-sm transition-all duration-200", activePage === item.id ? "bg-primary text-primary-foreground shadow-md" : "text-muted-foreground hover:bg-secondary hover:text-foreground")}>
                  {item.icon}
                  {sidebarOpen && <span>{item.label}</span>}
                </button>
              ))}
            </nav>

            {/* Agent Status at bottom */}
            {sidebarOpen && (
              <div className="p-3 border-t border-border">
                <div className="text-xs text-muted-foreground mb-2 font-medium">AI Agents</div>
                <div className="space-y-1.5">
                  {[
                    { id: CARBON_ADVISOR_ID, name: 'Carbon Advisor' },
                    { id: REPORT_GENERATOR_ID, name: 'Report Generator' },
                  ].map(agent => (
                    <div key={agent.id} className="flex items-center gap-2 text-xs">
                      <div className={cn("w-1.5 h-1.5 rounded-full flex-shrink-0", activeAgentId === agent.id ? "bg-primary animate-pulse" : "bg-muted-foreground/30")} />
                      <span className={cn(activeAgentId === agent.id ? "text-foreground font-medium" : "text-muted-foreground")}>{agent.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </aside>

          {/* Main Content */}
          <main className={cn("flex-1 transition-all duration-300", sidebarOpen ? "ml-56" : "ml-16")}>
            {/* Top Header */}
            <header className="sticky top-0 z-20 border-b border-border bg-white/70 backdrop-blur-[16px]">
              <div className="flex items-center justify-between px-6 py-3">
                <div className="flex items-center gap-3">
                  <button onClick={() => setSidebarOpen(!sidebarOpen)} className="lg:hidden p-1.5 rounded-lg hover:bg-secondary">
                    <HiOutlineMenu className="w-5 h-5" />
                  </button>
                  <div>
                    <h1 className="text-lg font-semibold">GreenTrace</h1>
                    <p className="text-xs text-muted-foreground">Carbon Footprint Intelligence</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2">
                    <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground cursor-pointer">Sample Data</Label>
                    <Switch id="sample-toggle" checked={showSample} onCheckedChange={setShowSample} />
                  </div>
                  <Badge variant="outline" className="text-xs">Pro Plan</Badge>
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                    <FiUser className="w-4 h-4 text-primary" />
                  </div>
                </div>
              </div>
            </header>

            {/* Page Content */}
            <div className="p-6">
              <InlineNotification notification={notification} onDismiss={() => setNotification(null)} />

              {activePage === 'dashboard' && (
                <DashboardPage entries={entries} showSample={showSample} onAddEntry={handleAddEntry} onDeleteEntry={handleDeleteEntry} notification={notification} setNotification={setNotification} emissionFactorOverrides={emissionFactorOverrides} />
              )}

              {activePage === 'insights' && (
                <InsightsPage entries={entries} showSample={showSample} setActiveAgentId={setActiveAgentId} notification={notification} setNotification={setNotification} />
              )}

              {activePage === 'reports' && (
                <ReportsPage entries={entries} showSample={showSample} setActiveAgentId={setActiveAgentId} notification={notification} setNotification={setNotification} />
              )}

              {activePage === 'settings' && (
                <SettingsPage notification={notification} setNotification={setNotification} />
              )}

              {/* Agent Status Panel - Bottom */}
              <div className="mt-8">
                <AgentStatusPanel activeAgentId={activeAgentId} />
              </div>
            </div>
          </main>
        </div>
      </div>
    </ErrorBoundary>
  )
}

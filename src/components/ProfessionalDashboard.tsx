'use client'

import {
  Activity,
  CalendarDays,
  ChevronRight,
  CircleAlert,
  Download,
  FilePenLine,
  LogIn,
  LogOut,
  Search,
  Stethoscope,
  TrendingUp,
  UserPlus,
  UsersRound,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useState, type FormEvent } from 'react'

type ClinicalAlert = {
  id: string
  severity: 'high' | 'medium'
  title: string
  detail: string
}

type PatientLog = {
  id: string
  dateKey: string
  weightKg: number | null
  waterMl: number
  proteinGrams: number
  supplements: string[]
  meals: Array<{
    type: string
    food: string
    volumeMl?: number | null
    proteinGrams?: number | null
  }>
  symptoms: {
    nausea?: boolean
    vomiting?: boolean
    diarrhea?: boolean
    postprandialTachycardia?: boolean
    heartRate?: number | null
    notes?: string | null
  }
}

type PatientSummary = {
  id: string
  initials: string
  fullName: string
  email: string
  surgeryDate: string | null
  surgeryTechnique: 'roux-en-y' | 'gastric-sleeve' | null
  initialWeightKg: number | null
  currentWeightKg: number | null
  daysSinceSurgery: number | null
  monthsSinceSurgery: number
  phaseTitle: string
  proteinAdherence: number
  alerts: ClinicalAlert[]
  hasAlert: boolean
  prescription: {
    id: string
    title: string
    effectiveFrom: string
    dailyProteinGrams: number
    dailyWaterMl: number
    maxMealVolumeMl: number
    instructions: string
  } | null
  recentLogs: PatientLog[]
}

type OverviewResponse = {
  professional: {
    id: string
    fullName: string
    email: string
    initials: string
  }
  kpis: {
    activePatients: number
    avgProteinAdherence: number
    alertsCount: number
    weeklyLogsCount: number
  }
  adherenceSeries: Array<{
    dateKey: string
    label: string
    value: number
    sampleCount: number
  }>
  priorityAlerts: Array<{
    patientId: string
    patientName: string
    initials: string
    dateKey: string
    alert: ClinicalAlert
  }>
  patients: PatientSummary[]
  unassignedPatients: Array<{
    id: string
    fullName: string
    email: string
    surgeryTechnique: string | null
    surgeryDate: string | null
  }>
}

function getTechniqueLabel(value: string | null): string {
  if (value === 'roux-en-y') return 'Bypass Y de Roux'
  if (value === 'gastric-sleeve') return 'Manga gástrica'
  return 'Técnica por asignar'
}

export default function ProfessionalDashboard() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [authStatus, setAuthStatus] = useState<'ok' | 'unauthenticated' | 'forbidden'>('ok')
  const [overview, setOverview] = useState<OverviewResponse | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [onlyAlerts, setOnlyAlerts] = useState(false)
  const [selectedPatient, setSelectedPatient] = useState<PatientSummary | null>(null)

  // Prescription modal state
  const [prescriptionModalOpen, setPrescriptionModalOpen] = useState(false)
  const [rxPatientId, setRxPatientId] = useState('')
  const [rxTitle, setRxTitle] = useState('')
  const [rxEffectiveFrom, setRxEffectiveFrom] = useState(() => new Date().toISOString().slice(0, 10))
  const [rxProtein, setRxProtein] = useState('60')
  const [rxWater, setRxWater] = useState('1800')
  const [rxVolume, setRxVolume] = useState('150')
  const [rxInstructions, setRxInstructions] = useState('')
  const [savingRx, setSavingRx] = useState(false)
  const [rxFeedback, setRxFeedback] = useState<string | null>(null)

  const [assigningId, setAssigningId] = useState<string | null>(null)
  const [exporting, setExporting] = useState(false)

  const loadOverview = useCallback(async () => {
    try {
      const response = await fetch('/api/professional/overview', { cache: 'no-store' })
      if (response.status === 401) {
        setAuthStatus('unauthenticated')
        return
      }
      if (response.status === 403) {
        setAuthStatus('forbidden')
        return
      }
      if (response.ok) {
        const data = (await response.json()) as OverviewResponse
        setAuthStatus('ok')
        setOverview(data)
        setSelectedPatient((prev) =>
          prev ? (data.patients.find((p) => p.id === prev.id) ?? null) : null,
        )
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadOverview()
  }, [loadOverview])

  const openPrescriptionModal = (patient?: PatientSummary) => {
    const target = patient ?? overview?.patients[0]
    setRxPatientId(target?.id ?? '')
    setRxTitle(target ? `Pauta nutricional · ${target.fullName}` : 'Pauta nutricional')
    setRxEffectiveFrom(new Date().toISOString().slice(0, 10))
    setRxProtein(String(target?.prescription?.dailyProteinGrams ?? 60))
    setRxWater(String(target?.prescription?.dailyWaterMl ?? 1800))
    setRxVolume(String(target?.prescription?.maxMealVolumeMl ?? 150))
    setRxInstructions(target?.prescription?.instructions ?? '')
    setRxFeedback(null)
    setPrescriptionModalOpen(true)
  }

  const handlePrescriptionSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSavingRx(true)
    setRxFeedback(null)
    try {
      const response = await fetch('/api/professional/prescriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientId: rxPatientId,
          title: rxTitle,
          effectiveFrom: rxEffectiveFrom,
          dailyProteinGrams: Number(rxProtein),
          dailyWaterMl: Number(rxWater),
          maxMealVolumeMl: Number(rxVolume),
          instructions: rxInstructions,
        }),
      })
      const data = (await response.json()) as { error?: string }
      if (!response.ok) {
        setRxFeedback(data.error ?? 'No se pudo guardar la prescripción.')
        return
      }
      await loadOverview()
      setPrescriptionModalOpen(false)
    } catch {
      setRxFeedback('Error de conexión al guardar la prescripción.')
    } finally {
      setSavingRx(false)
    }
  }

  const handleAssignPatient = async (patientId: string) => {
    setAssigningId(patientId)
    try {
      const res = await fetch('/api/professional/assign-patient', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ patientId }),
      })
      if (res.ok) {
        await loadOverview()
      }
    } finally {
      setAssigningId(null)
    }
  }

  const handleExportCsv = async () => {
    setExporting(true)
    try {
      const response = await fetch('/api/professional/export')
      if (!response.ok) return
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = 'resumen-clinico-recupera.csv'
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(url)
    } finally {
      setExporting(false)
    }
  }

  const handleLogout = async () => {
    await fetch('/api/app-logout', { method: 'POST' })
    router.push('/login')
  }

  if (loading) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#edf1ef] text-[#172926]">
        <p className="text-sm font-medium text-[#5f6e6a]">Cargando panel clínico…</p>
      </main>
    )
  }

  if (authStatus === 'unauthenticated') {
    return (
      <main className="grid min-h-screen place-items-center bg-[#edf1ef] px-4 text-[#172926]">
        <div className="w-full max-w-[420px] rounded-[28px] bg-white p-7 text-center shadow-xl">
          <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-[#173f39] text-[#d7f06c]">
            <Stethoscope size={22} />
          </div>
          <h1 className="mt-4 text-xl font-semibold">Acceso al Panel Profesional</h1>
          <p className="mt-2 text-xs leading-relaxed text-[#6b7a76]">
            Inicia sesión con tu cuenta de profesional de salud (por ejemplo,{' '}
            <span className="font-semibold">dra.campos@recupera.pe</span>) para revisar pacientes y
            prescripciones.
          </p>
          <div className="mt-5 flex flex-col gap-2">
            <Link
              href="/login"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#173f39] px-4 py-3 text-xs font-semibold text-white"
            >
              <LogIn size={15} />
              Ir a iniciar sesión
            </Link>
            <Link href="/" className="text-xs font-medium text-[#5c6b67] hover:underline">
              Volver al inicio
            </Link>
          </div>
        </div>
      </main>
    )
  }

  if (authStatus === 'forbidden' || !overview) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#edf1ef] px-4 text-[#172926]">
        <div className="w-full max-w-[420px] rounded-[28px] bg-white p-7 text-center shadow-xl">
          <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-[#fff0ed] text-[#a84638]">
            <CircleAlert size={22} />
          </div>
          <h1 className="mt-4 text-xl font-semibold">Acceso restringido</h1>
          <p className="mt-2 text-xs leading-relaxed text-[#6b7a76]">
            Esta sección es exclusiva para profesionales de salud. Tu sesión actual corresponde a
            una cuenta de paciente.
          </p>
          <div className="mt-5 flex flex-col gap-2">
            <Link
              href="/"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#173f39] px-4 py-3 text-xs font-semibold text-white"
            >
              Ir a mi bitácora de paciente
            </Link>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="text-xs font-medium text-[#5c6b67] hover:underline"
            >
              Cerrar sesión y entrar como profesional
            </button>
          </div>
        </div>
      </main>
    )
  }

  const todayFormatted = new Intl.DateTimeFormat('es-PE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date())

  const filteredPatients = overview.patients.filter((patient) => {
    if (onlyAlerts && !patient.hasAlert) return false
    const q = searchQuery.trim().toLowerCase()
    if (!q) return true
    return (
      patient.fullName.toLowerCase().includes(q) ||
      patient.email.toLowerCase().includes(q) ||
      getTechniqueLabel(patient.surgeryTechnique).toLowerCase().includes(q)
    )
  })

  return (
    <main className="min-h-screen bg-[#edf1ef] text-[#172926]">
      <div className="mx-auto min-h-screen w-full max-w-[1120px] bg-[#f8faf9] shadow-[0_0_70px_rgba(18,53,46,0.08)]">
        <header className="border-b border-[#dfe6e3] bg-white px-5 py-4 md:px-8">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="grid size-10 place-items-center rounded-xl bg-[#173f39] text-[#d7f06c]">
                <Stethoscope size={20} />
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#778580]">
                  Asclepius Pro
                </p>
                <h1 className="text-sm font-semibold">Panel clínico</h1>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleExportCsv()}
                disabled={exporting}
                className="flex items-center gap-2 rounded-xl border border-[#dce4e1] px-3 py-2.5 text-xs font-semibold transition hover:border-[#173f39] disabled:opacity-60"
              >
                <Download size={15} />
                <span className="hidden sm:inline">
                  {exporting ? 'Exportando…' : 'Exportar CSV'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => void handleLogout()}
                aria-label="Cerrar sesión"
                className="grid size-10 place-items-center rounded-xl border border-[#dce4e1] text-[#55635f] hover:border-[#a84638] hover:text-[#a84638]"
              >
                <LogOut size={16} />
              </button>
              <div className="grid size-10 place-items-center rounded-full bg-[#d7f06c] text-xs font-bold text-[#173f39]">
                {overview.professional.initials}
              </div>
            </div>
          </div>
        </header>

        <div className="px-5 py-7 md:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-sm capitalize text-[#6e7d79]">{todayFormatted}</p>
              <h2 className="mt-1 text-[28px] font-semibold tracking-[-0.04em]">
                {overview.professional.fullName}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => openPrescriptionModal()}
              disabled={overview.patients.length === 0}
              className="flex items-center justify-center gap-2 rounded-xl bg-[#173f39] px-4 py-3 text-xs font-semibold text-white disabled:opacity-50"
            >
              <FilePenLine size={16} />
              Nueva prescripción
            </button>
          </div>

          <section className="mt-7 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              {
                label: 'Pacientes asociados',
                value: String(overview.kpis.activePatients),
                note: 'En seguimiento activo',
                icon: UsersRound,
                color: 'text-[#236b5e]',
              },
              {
                label: 'Adherencia proteica',
                value: `${overview.kpis.avgProteinAdherence}%`,
                note: 'Promedio últimos 7 registros',
                icon: TrendingUp,
                color: 'text-[#287991]',
              },
              {
                label: 'Pacientes con alerta',
                value: String(overview.kpis.alertsCount),
                note:
                  overview.kpis.alertsCount > 0 ? 'Requieren revisión' : 'Sin alertas críticas',
                icon: CircleAlert,
                color: 'text-[#b95e34]',
              },
              {
                label: 'Registros (7 días)',
                value: String(overview.kpis.weeklyLogsCount),
                note: 'Bitácoras sincronizadas',
                icon: CalendarDays,
                color: 'text-[#7453a6]',
              },
            ].map(({ label, value, note, icon: Icon, color }) => (
              <div key={label} className="rounded-[20px] border border-[#e0e7e4] bg-white p-4">
                <div className={`grid size-9 place-items-center rounded-xl bg-[#f0f4f2] ${color}`}>
                  <Icon size={17} />
                </div>
                <p className="mt-4 text-2xl font-semibold tracking-[-0.03em]">{value}</p>
                <p className="mt-0.5 text-xs font-semibold">{label}</p>
                <p className="mt-2 text-[10px] text-[#7c8985]">{note}</p>
              </div>
            ))}
          </section>

          <section className="mt-6 grid gap-5 lg:grid-cols-[1.45fr_1fr]">
            <div className="rounded-[24px] border border-[#dfe6e3] bg-white p-5">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-semibold">Adherencia proteica diaria</h3>
                  <p className="mt-1 text-xs text-[#7b8884]">
                    Promedio de pacientes asociados (últimos 7 días)
                  </p>
                </div>
                <span className="rounded-lg bg-[#f0f4f2] px-2.5 py-1.5 text-[10px] font-semibold text-[#173f39]">
                  Últimos 7 días
                </span>
              </div>
              <div className="mt-7 flex h-52 items-end gap-3 border-b border-l border-[#dde5e2] px-3 pb-0 sm:gap-5">
                {overview.adherenceSeries.map((day) => (
                  <div
                    key={day.dateKey}
                    className="group relative flex h-full flex-1 flex-col items-center justify-end"
                  >
                    <span className="mb-1 text-[10px] font-semibold text-[#5e6e6a]">
                      {day.value}%
                    </span>
                    <div
                      className="w-full rounded-t-md bg-[#cfe4de] transition group-hover:bg-[#2c7467]"
                      style={{ height: `${Math.max(4, day.value)}%` }}
                      title={`${day.label}: ${day.value}% (${day.sampleCount} registros)`}
                    />
                  </div>
                ))}
              </div>
              <div className="mt-3 flex justify-between px-2 text-[10px] text-[#8a9692]">
                {overview.adherenceSeries.map((day) => (
                  <span key={day.dateKey}>{day.label}</span>
                ))}
              </div>
            </div>

            <div className="rounded-[24px] bg-[#173f39] p-5 text-white">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#b7cbc5]">
                Atención prioritaria
              </p>
              <h3 className="mt-2 text-xl font-semibold">
                {overview.priorityAlerts.length === 0
                  ? 'Sin alertas activas'
                  : `${overview.priorityAlerts.length} alerta${
                      overview.priorityAlerts.length > 1 ? 's' : ''
                    } registrada${overview.priorityAlerts.length > 1 ? 's' : ''}`}
              </h3>
              <div className="mt-4 space-y-2.5">
                {overview.priorityAlerts.length === 0 ? (
                  <p className="rounded-2xl bg-white/8 p-3.5 text-xs text-[#bfd0cb]">
                    Todos tus pacientes reportan buena tolerancia e hidratación adecuada.
                  </p>
                ) : (
                  overview.priorityAlerts.slice(0, 5).map((item, idx) => {
                    const patientObj = overview.patients.find((p) => p.id === item.patientId)
                    return (
                      <button
                        key={`${item.patientId}-${item.alert.id}-${idx}`}
                        type="button"
                        onClick={() => patientObj && setSelectedPatient(patientObj)}
                        className="flex w-full items-center gap-3 rounded-2xl bg-white/8 p-3 text-left transition hover:bg-white/15"
                      >
                        <div
                          className={`grid size-9 shrink-0 place-items-center rounded-full text-xs font-bold ${
                            item.alert.severity === 'high'
                              ? 'bg-[#f6a764] text-[#4a2913]'
                              : 'bg-[#d7f06c] text-[#173f39]'
                          }`}
                        >
                          {item.initials}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold">{item.patientName}</p>
                          <p className="mt-0.5 truncate text-[10px] text-[#bfd0cb]">
                            {item.alert.title} · {item.dateKey}
                          </p>
                        </div>
                        <ChevronRight size={15} />
                      </button>
                    )
                  })
                )}
              </div>
            </div>
          </section>

          <section className="mt-6 rounded-[24px] border border-[#dfe6e3] bg-white">
            <div className="flex flex-col gap-3 border-b border-[#e5ebe8] p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="font-semibold">Pacientes asociados ({filteredPatients.length})</h3>
                <p className="mt-1 text-xs text-[#7a8783]">
                  Haz clic en un paciente para revisar sus bitácoras y prescripción
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setOnlyAlerts((prev) => !prev)}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    onlyAlerts
                      ? 'border-[#b95e34] bg-[#fff4ee] text-[#9b4520]'
                      : 'border-[#dce4e1] bg-white text-[#5f6e6a]'
                  }`}
                >
                  Solo con alerta
                </button>
                <label className="flex items-center gap-2 rounded-xl bg-[#f1f5f3] px-3">
                  <Search size={15} className="text-[#85918e]" />
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-44 bg-transparent py-2.5 text-xs outline-none"
                    placeholder="Buscar paciente"
                  />
                </label>
              </div>
            </div>

            {filteredPatients.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#6f7e7a]">
                No hay pacientes que coincidan con el filtro actual.
              </div>
            ) : (
              <div>
                {filteredPatients.map((patient, index) => (
                  <button
                    type="button"
                    key={patient.id}
                    onClick={() => setSelectedPatient(patient)}
                    className={`flex w-full items-center gap-3 p-4 text-left transition hover:bg-[#f8fbf9] sm:px-5 ${
                      index !== filteredPatients.length - 1 ? 'border-b border-[#edf1ef]' : ''
                    }`}
                  >
                    <div className="grid size-10 shrink-0 place-items-center rounded-full bg-[#e5efeb] text-xs font-bold text-[#245f55]">
                      {patient.initials}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold">{patient.fullName}</p>
                        {patient.hasAlert && <span className="size-2 rounded-full bg-[#ef8a55]" />}
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-[#7a8783]">
                        {getTechniqueLabel(patient.surgeryTechnique)} ·{' '}
                        {patient.daysSinceSurgery !== null
                          ? `Día ${patient.daysSinceSurgery}`
                          : 'Sin fecha de cirugía'}
                        {patient.currentWeightKg ? ` · ${patient.currentWeightKg} kg` : ''}
                      </p>
                    </div>
                    <div className="hidden w-32 sm:block">
                      <div className="flex justify-between text-[10px] text-[#7d8986]">
                        <span>Proteína</span>
                        <span>{patient.proteinAdherence}%</span>
                      </div>
                      <div className="mt-1 h-1.5 rounded-full bg-[#e5ebe8]">
                        <div
                          className="h-full rounded-full bg-[#34796d]"
                          style={{ width: `${patient.proteinAdherence}%` }}
                        />
                      </div>
                    </div>
                    <ChevronRight size={16} className="text-[#9aa5a2]" />
                  </button>
                ))}
              </div>
            )}
          </section>

          {overview.unassignedPatients.length > 0 && (
            <section className="mt-6 rounded-[24px] border border-[#dfe6e3] bg-white p-5">
              <div className="flex items-center gap-2">
                <UserPlus size={16} className="text-[#236b5e]" />
                <h3 className="font-semibold">Pacientes nuevos sin profesional asignado</h3>
              </div>
              <div className="mt-3 space-y-2">
                {overview.unassignedPatients.map((candidate) => (
                  <div
                    key={candidate.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#e6ece9] px-4 py-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold">{candidate.fullName}</p>
                      <p className="text-[11px] text-[#7a8783]">
                        {candidate.email} · {getTechniqueLabel(candidate.surgeryTechnique)}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={assigningId === candidate.id}
                      onClick={() => void handleAssignPatient(candidate.id)}
                      className="rounded-xl bg-[#173f39] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                    >
                      {assigningId === candidate.id ? 'Asignando…' : 'Asignar a mi seguimiento'}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Modal: Detalle del Paciente */}
      {selectedPatient && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#102c27]/50 p-4 backdrop-blur-[2px]">
          <div className="max-h-[90vh] w-full max-w-[680px] overflow-y-auto rounded-[28px] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#74827e]">
                  Expediente clínico
                </p>
                <h2 className="mt-1 text-xl font-semibold">{selectedPatient.fullName}</h2>
                <p className="text-xs text-[#6f7e7a]">
                  {selectedPatient.email} · {getTechniqueLabel(selectedPatient.surgeryTechnique)} ·{' '}
                  {selectedPatient.phaseTitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPatient(null)}
                className="grid size-9 place-items-center rounded-full bg-[#eef2f0]"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-3 text-xs">
              <div className="rounded-2xl bg-[#f2f6f4] p-3">
                <span className="text-[10px] text-[#6f7e7a]">Peso inicial</span>
                <p className="mt-1 text-base font-semibold">
                  {selectedPatient.initialWeightKg ? `${selectedPatient.initialWeightKg} kg` : 'N/D'}
                </p>
              </div>
              <div className="rounded-2xl bg-[#f2f6f4] p-3">
                <span className="text-[10px] text-[#6f7e7a]">Peso actual</span>
                <p className="mt-1 text-base font-semibold">
                  {selectedPatient.currentWeightKg ? `${selectedPatient.currentWeightKg} kg` : 'N/D'}
                </p>
              </div>
              <div className="rounded-2xl bg-[#f2f6f4] p-3">
                <span className="text-[10px] text-[#6f7e7a]">Evolución</span>
                <p className="mt-1 text-base font-semibold text-[#1b6759]">
                  {selectedPatient.initialWeightKg && selectedPatient.currentWeightKg
                    ? `${(selectedPatient.currentWeightKg - selectedPatient.initialWeightKg).toFixed(1)} kg`
                    : 'N/D'}
                </p>
              </div>
            </div>

            {selectedPatient.alerts.length > 0 && (
              <div className="mt-4 rounded-2xl border border-[#f2c6be] bg-[#fff4f1] p-4 text-xs">
                <p className="font-semibold text-[#a84638]">Alertas recientes</p>
                <ul className="mt-1.5 space-y-1 text-[#7c2d21]">
                  {selectedPatient.alerts.map((a) => (
                    <li key={a.id}>
                      <strong>{a.title}:</strong> {a.detail}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-4 rounded-2xl border border-[#e3eae7] bg-[#f8fbf9] p-4 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-bold uppercase text-[#6a7b77]">
                    Prescripción vigente
                  </span>
                  <p className="mt-0.5 font-semibold">
                    {selectedPatient.prescription?.title ?? 'Sin prescripción específica'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openPrescriptionModal(selectedPatient)}
                  className="rounded-xl bg-[#173f39] px-3 py-2 text-xs font-semibold text-white"
                >
                  Actualizar pauta
                </button>
              </div>
              {selectedPatient.prescription && (
                <p className="mt-2 text-[#5c6b67]">
                  Metas: {selectedPatient.prescription.dailyProteinGrams} g proteína ·{' '}
                  {selectedPatient.prescription.dailyWaterMl} ml agua · Máx.{' '}
                  {selectedPatient.prescription.maxMealVolumeMl} ml/toma.{' '}
                  {selectedPatient.prescription.instructions}
                </p>
              )}
            </div>

            <div className="mt-5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#55635f]">
                <Activity size={14} />
                Últimas bitácoras diarias
              </div>
              {selectedPatient.recentLogs.length === 0 ? (
                <p className="mt-2 text-xs text-[#6f7e7a]">Sin bitácoras registradas todavía.</p>
              ) : (
                <div className="mt-2 space-y-2">
                  {selectedPatient.recentLogs.map((log) => (
                    <div
                      key={log.id}
                      className="rounded-2xl border border-[#e5ebe8] p-3 text-xs"
                    >
                      <div className="flex items-center justify-between font-semibold">
                        <span>{log.dateKey}</span>
                        <span className="text-[#1b6759]">
                          {log.proteinGrams} g prot · {log.waterMl} ml agua
                          {log.weightKg ? ` · ${log.weightKg} kg` : ''}
                        </span>
                      </div>
                      {log.meals.length > 0 && (
                        <p className="mt-1 text-[11px] text-[#5e6d69]">
                          Ingestas: {log.meals.map((m) => m.food).join(' · ')}
                        </p>
                      )}
                      {log.symptoms?.notes && (
                        <p className="mt-1 text-[11px] text-[#a84638]">
                          Nota síntomas: {log.symptoms.notes}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Nueva Prescripción */}
      {prescriptionModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#102c27]/50 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-[480px] rounded-[28px] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#74827e]">
                  Prescripción nutricional
                </p>
                <h2 className="mt-1 text-xl font-semibold">Nueva pauta clínica</h2>
              </div>
              <button
                type="button"
                onClick={() => setPrescriptionModalOpen(false)}
                className="grid size-9 place-items-center rounded-full bg-[#eef2f0]"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handlePrescriptionSubmit} className="mt-4 space-y-3">
              <label className="block">
                <span className="text-xs font-semibold text-[#55635f]">Paciente</span>
                <select
                  value={rxPatientId}
                  onChange={(e) => setRxPatientId(e.target.value)}
                  required
                  className="mt-1 w-full rounded-xl border border-[#dde5e2] bg-[#f8faf9] px-3 py-2.5 text-xs outline-none"
                >
                  {overview.patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.fullName}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="block">
                  <span className="text-xs font-semibold text-[#55635f]">Título</span>
                  <input
                    required
                    value={rxTitle}
                    onChange={(e) => setRxTitle(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#dde5e2] bg-[#f8faf9] px-3 py-2.5 text-xs outline-none"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-[#55635f]">Vigente desde</span>
                  <input
                    type="date"
                    required
                    value={rxEffectiveFrom}
                    onChange={(e) => setRxEffectiveFrom(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#dde5e2] bg-[#f8faf9] px-3 py-2.5 text-xs outline-none"
                  />
                </label>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <label className="block">
                  <span className="text-[11px] font-semibold text-[#55635f]">Proteína (g)</span>
                  <input
                    type="number"
                    required
                    min={20}
                    max={250}
                    value={rxProtein}
                    onChange={(e) => setRxProtein(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#dde5e2] bg-[#f8faf9] px-3 py-2 text-xs outline-none"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] font-semibold text-[#55635f]">Agua (ml)</span>
                  <input
                    type="number"
                    required
                    min={500}
                    max={5000}
                    value={rxWater}
                    onChange={(e) => setRxWater(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#dde5e2] bg-[#f8faf9] px-3 py-2 text-xs outline-none"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] font-semibold text-[#55635f]">Vol. máx (ml)</span>
                  <input
                    type="number"
                    required
                    min={30}
                    max={500}
                    value={rxVolume}
                    onChange={(e) => setRxVolume(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#dde5e2] bg-[#f8faf9] px-3 py-2 text-xs outline-none"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-semibold text-[#55635f]">Indicaciones personalizadas</span>
                <textarea
                  rows={3}
                  value={rxInstructions}
                  onChange={(e) => setRxInstructions(e.target.value)}
                  placeholder="Indicaciones de textura, fraccionamiento o suplementación…"
                  className="mt-1 w-full rounded-xl border border-[#dde5e2] bg-[#f8faf9] px-3 py-2 text-xs outline-none"
                />
              </label>

              {rxFeedback && (
                <p className="rounded-xl bg-[#fff0ed] px-3 py-2 text-xs text-[#a84638]">
                  {rxFeedback}
                </p>
              )}

              <button
                type="submit"
                disabled={savingRx}
                className="w-full rounded-2xl bg-[#173f39] py-3.5 text-sm font-semibold text-white disabled:opacity-60"
              >
                {savingRx ? 'Guardando…' : 'Guardar prescripción'}
              </button>
            </form>
          </div>
        </div>
      )}
    </main>
  )
}

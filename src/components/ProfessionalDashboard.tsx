'use client'

import {
  ArrowLeft,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  Download,
  FilePenLine,
  Search,
  Stethoscope,
  TrendingUp,
  UsersRound,
} from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'

const patients = [
  { initials: 'MT', name: 'Mariana Torres', surgery: 'Manga gástrica · Día 47', adherence: 82, alert: false },
  { initials: 'JL', name: 'José Luna', surgery: 'Bypass Y de Roux · Día 28', adherence: 64, alert: true },
  { initials: 'CR', name: 'Camila Rojas', surgery: 'Manga gástrica · Día 81', adherence: 91, alert: false },
]

export default function ProfessionalDashboard() {
  const [exported, setExported] = useState(false)

  return (
    <main className="min-h-screen bg-[#edf1ef] text-[#172926]">
      <div className="mx-auto min-h-screen w-full max-w-[1120px] bg-[#f8faf9] shadow-[0_0_70px_rgba(18,53,46,0.08)]">
        <header className="border-b border-[#dfe6e3] bg-white px-5 py-4 md:px-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Link href="/" className="grid size-10 place-items-center rounded-xl bg-[#eef3f1]" aria-label="Volver">
                <ArrowLeft size={18} />
              </Link>
              <div className="grid size-10 place-items-center rounded-xl bg-[#173f39] text-[#d7f06c]">
                <Stethoscope size={20} />
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#778580]">Recupera Pro</p>
                <h1 className="text-sm font-semibold">Panel clínico</h1>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setExported(true)}
                className="flex items-center gap-2 rounded-xl border border-[#dce4e1] px-3 py-2.5 text-xs font-semibold"
              >
                <Download size={15} />
                <span className="hidden sm:inline">{exported ? 'Resumen preparado' : 'Exportar resumen'}</span>
              </button>
              <div className="grid size-10 place-items-center rounded-full bg-[#d7f06c] text-xs font-bold text-[#173f39]">DC</div>
            </div>
          </div>
        </header>

        <div className="px-5 py-7 md:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-sm text-[#6e7d79]">Miércoles, 12 de junio</p>
              <h2 className="mt-1 text-[28px] font-semibold tracking-[-0.04em]">Buenos días, Dra. Campos</h2>
            </div>
            <button type="button" className="flex items-center justify-center gap-2 rounded-xl bg-[#173f39] px-4 py-3 text-xs font-semibold text-white">
              <FilePenLine size={16} />
              Nueva prescripción
            </button>
          </div>

          <section className="mt-7 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: 'Pacientes activos', value: '24', note: '+3 este mes', icon: UsersRound, color: 'text-[#236b5e]' },
              { label: 'Adherencia media', value: '78%', note: '+6% vs. mayo', icon: TrendingUp, color: 'text-[#287991]' },
              { label: 'Alertas clínicas', value: '3', note: 'Requieren revisión', icon: CircleAlert, color: 'text-[#b95e34]' },
              { label: 'Citas esta semana', value: '8', note: 'Próxima: 10:30', icon: CalendarDays, color: 'text-[#7453a6]' },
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
                  <h3 className="font-semibold">Adherencia proteica</h3>
                  <p className="mt-1 text-xs text-[#7b8884]">Promedio de pacientes asociados</p>
                </div>
                <button type="button" className="flex items-center gap-1 rounded-lg bg-[#f0f4f2] px-2.5 py-2 text-[10px] font-semibold">
                  Últimos 30 días <ChevronDown size={13} />
                </button>
              </div>
              <div className="mt-7 flex h-52 items-end gap-3 border-b border-l border-[#dde5e2] px-3 pb-0 sm:gap-5">
                {[55, 62, 58, 72, 68, 81, 78, 85, 88, 82, 91, 86].map((height, index) => (
                  <div key={index} className="group relative flex h-full flex-1 items-end">
                    <div
                      className="w-full rounded-t-md bg-[#dceae6] transition group-hover:bg-[#2c7467]"
                      style={{ height: `${height}%` }}
                    />
                  </div>
                ))}
              </div>
              <div className="mt-3 flex justify-between text-[9px] text-[#8a9692]">
                <span>15 may</span><span>22 may</span><span>29 may</span><span>5 jun</span><span>12 jun</span>
              </div>
            </div>

            <div className="rounded-[24px] bg-[#173f39] p-5 text-white">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#b7cbc5]">Atención prioritaria</p>
              <h3 className="mt-2 text-xl font-semibold">3 pacientes con alerta</h3>
              <div className="mt-5 space-y-3">
                {[
                  ['JL', 'José Luna', 'Taquicardia postprandial'],
                  ['AR', 'Ana Ruiz', 'Vómitos recurrentes'],
                  ['RS', 'Rosa Salas', 'Hidratación insuficiente'],
                ].map(([initials, name, alert]) => (
                  <button key={name} type="button" className="flex w-full items-center gap-3 rounded-2xl bg-white/8 p-3 text-left">
                    <div className="grid size-9 shrink-0 place-items-center rounded-full bg-[#f6a764] text-xs font-bold text-[#4a2913]">{initials}</div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold">{name}</p>
                      <p className="mt-0.5 truncate text-[10px] text-[#bfd0cb]">{alert}</p>
                    </div>
                    <ChevronRight size={15} />
                  </button>
                ))}
              </div>
            </div>
          </section>

          <section className="mt-6 rounded-[24px] border border-[#dfe6e3] bg-white">
            <div className="flex flex-col gap-3 border-b border-[#e5ebe8] p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="font-semibold">Pacientes asociados</h3>
                <p className="mt-1 text-xs text-[#7a8783]">Seguimiento de recuperación y adherencia</p>
              </div>
              <label className="flex items-center gap-2 rounded-xl bg-[#f1f5f3] px-3">
                <Search size={15} className="text-[#85918e]" />
                <input className="w-full bg-transparent py-2.5 text-xs outline-none" placeholder="Buscar paciente" />
              </label>
            </div>
            <div>
              {patients.map((patient, index) => (
                <button
                  type="button"
                  key={patient.name}
                  className={`flex w-full items-center gap-3 p-4 text-left sm:px-5 ${index !== patients.length - 1 ? 'border-b border-[#edf1ef]' : ''}`}
                >
                  <div className="grid size-10 shrink-0 place-items-center rounded-full bg-[#e5efeb] text-xs font-bold text-[#245f55]">{patient.initials}</div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold">{patient.name}</p>
                      {patient.alert && <span className="size-2 rounded-full bg-[#ef8a55]" />}
                    </div>
                    <p className="mt-0.5 truncate text-[10px] text-[#7a8783]">{patient.surgery}</p>
                  </div>
                  <div className="hidden w-32 sm:block">
                    <div className="flex justify-between text-[9px] text-[#7d8986]"><span>Proteína</span><span>{patient.adherence}%</span></div>
                    <div className="mt-1 h-1.5 rounded-full bg-[#e5ebe8]"><div className="h-full rounded-full bg-[#34796d]" style={{ width: `${patient.adherence}%` }} /></div>
                  </div>
                  <ChevronRight size={16} className="text-[#9aa5a2]" />
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </main>
  )
}

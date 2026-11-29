'use client'

import { Check, Sparkles } from 'lucide-react'

export type MascotProps = {
  mood: 'celebrating' | 'happy' | 'encouraging' | 'resting'
  title: string
  message: string
  proteinDone: boolean
  waterDone: boolean
  exerciseUnlocked: boolean
  exerciseDone: boolean
}

export default function MascotCompanion({
  mood,
  title,
  message,
  proteinDone,
  waterDone,
  exerciseUnlocked,
  exerciseDone,
}: MascotProps) {
  const palette =
    mood === 'celebrating'
      ? {
          cardBg: 'bg-gradient-to-br from-[#173f39] to-[#215950] text-white',
          bodyFill: '#d7f06c',
          cheekFill: '#f6a764',
          badgeBg: 'bg-[#d7f06c]/20 text-[#e7fb95]',
          subText: 'text-[#cde0db]',
        }
      : mood === 'happy'
        ? {
            cardBg: 'bg-white border border-[#d7e6e0] text-[#172926]',
            bodyFill: '#bfe9d7',
            cheekFill: '#f4a28c',
            badgeBg: 'bg-[#e7f5ee] text-[#146c5a]',
            subText: 'text-[#5b6c68]',
          }
        : mood === 'resting'
          ? {
              cardBg: 'bg-[#fff8f3] border border-[#f2d6c4] text-[#4a2e1e]',
              bodyFill: '#fbd9bf',
              cheekFill: '#e8957a',
              badgeBg: 'bg-[#f6a764]/20 text-[#8a451a]',
              subText: 'text-[#7b5843]',
            }
          : {
              cardBg: 'bg-white border border-[#e0e7e4] text-[#172926]',
              bodyFill: '#d8ece5',
              cheekFill: '#f2b19d',
              badgeBg: 'bg-[#eef3f1] text-[#29554d]',
              subText: 'text-[#62726e]',
            }

  const goals = [
    { label: 'Proteína', done: proteinDone },
    { label: 'Agua', done: waterDone },
    ...(exerciseUnlocked ? [{ label: 'Caminata 20m', done: exerciseDone }] : []),
  ]

  return (
    <div className={`rounded-[24px] p-5 shadow-[0_8px_28px_rgba(23,63,57,0.06)] ${palette.cardBg}`}>
      <div className="flex items-center gap-4">
        <div className="relative shrink-0">
          <svg
            width="74"
            height="74"
            viewBox="0 0 80 80"
            aria-label="Mascota Asclepius"
            className={mood === 'celebrating' ? 'animate-bounce' : ''}
          >
            {/* Ears / Sprout */}
            <path
              d="M40 16 C40 8, 49 6, 51 12 C47 15, 43 16, 40 16 Z"
              fill={mood === 'celebrating' ? '#ffffff' : '#1b6759'}
            />
            <path
              d="M40 16 C40 10, 32 8, 30 13 C34 15, 37 16, 40 16 Z"
              fill={mood === 'celebrating' ? '#e7fb95' : '#2c7467'}
            />
            {/* Body */}
            <rect x="14" y="18" width="52" height="48" rx="24" fill={palette.bodyFill} />
            {/* Cheeks */}
            <circle cx="25" cy="45" r="4" fill={palette.cheekFill} opacity="0.7" />
            <circle cx="55" cy="45" r="4" fill={palette.cheekFill} opacity="0.7" />
            {/* Eyes */}
            {mood === 'resting' ? (
              <>
                <path d="M27 38 Q31 41 35 38" stroke="#173f39" strokeWidth="2.5" fill="none" strokeLinecap="round" />
                <path d="M45 38 Q49 41 53 38" stroke="#173f39" strokeWidth="2.5" fill="none" strokeLinecap="round" />
              </>
            ) : mood === 'celebrating' ? (
              <>
                <path d="M27 39 Q31 34 35 39" stroke="#173f39" strokeWidth="2.5" fill="none" strokeLinecap="round" />
                <path d="M45 39 Q49 34 53 39" stroke="#173f39" strokeWidth="2.5" fill="none" strokeLinecap="round" />
              </>
            ) : (
              <>
                <circle cx="31" cy="38" r="3" fill="#173f39" />
                <circle cx="49" cy="38" r="3" fill="#173f39" />
              </>
            )}
            {/* Mouth */}
            {mood === 'celebrating' || mood === 'happy' ? (
              <path d="M33 46 Q40 53 47 46" stroke="#173f39" strokeWidth="2.5" fill="none" strokeLinecap="round" />
            ) : mood === 'resting' ? (
              <path d="M36 48 Q40 46 44 48" stroke="#173f39" strokeWidth="2.2" fill="none" strokeLinecap="round" />
            ) : (
              <path d="M35 47 Q40 50 45 47" stroke="#173f39" strokeWidth="2.2" fill="none" strokeLinecap="round" />
            )}
          </svg>
          {mood === 'celebrating' && (
            <span className="absolute -right-1 -top-1 grid size-6 place-items-center rounded-full bg-[#d7f06c] text-[#173f39] shadow">
              <Sparkles size={13} />
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <span className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold ${palette.badgeBg}`}>
            Ascle-Pet
          </span>
          <h3 className="mt-1 text-base font-semibold leading-snug">{title}</h3>
          <p className={`mt-1 text-xs leading-relaxed ${palette.subText}`}>{message}</p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {goals.map((g) => (
          <span
            key={g.label}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
              g.done
                ? mood === 'celebrating'
                  ? 'bg-[#d7f06c] text-[#173f39]'
                  : 'bg-[#1b6759] text-white'
                : mood === 'celebrating'
                  ? 'bg-white/10 text-white/80'
                  : 'bg-[#eef2f0] text-[#6a7874]'
            }`}
          >
            {g.done && <Check size={12} />}
            {g.label}
          </span>
        ))}
      </div>
    </div>
  )
}

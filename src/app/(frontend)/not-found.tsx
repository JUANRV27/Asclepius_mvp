import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center bg-[#e9efed] px-6 text-[#172926]">
      <div className="w-full max-w-[420px] rounded-[28px] bg-white p-8 text-center shadow-[0_20px_60px_rgba(23,63,57,0.12)]">
        <span className="inline-block rounded-full bg-[#d7f06c] px-3 py-1 text-xs font-bold text-[#173f39]">
          404
        </span>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight">Página no encontrada</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#6b7a76]">
          La ruta que buscas no existe o fue movida dentro de Asclepius.
        </p>
        <Link
          className="mt-6 inline-block rounded-xl bg-[#173f39] px-5 py-3 text-xs font-semibold text-white"
          href="/"
        >
          Volver al inicio
        </Link>
      </div>
    </main>
  )
}

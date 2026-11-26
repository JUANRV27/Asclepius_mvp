import { redirect } from 'next/navigation'
import BariatricApp from '@/components/BariatricApp'
import { getCurrentAppUser } from '@/lib/app-auth'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const user = await getCurrentAppUser()
  if (user?.role === 'professional') {
    redirect('/profesional')
  }

  return <BariatricApp />
}

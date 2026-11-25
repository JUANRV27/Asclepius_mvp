import { logoutAppUser } from '@/lib/app-auth'

export async function POST() {
  await logoutAppUser()
  return Response.json({ ok: true })
}

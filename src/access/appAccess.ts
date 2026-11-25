import type { Access, Where } from 'payload'

type AppIdentity = {
  id: string | number
  collection?: string
  role?: 'patient' | 'professional'
}

export const isCMSAdmin: Access = ({ req }) => req.user?.collection === 'admins'

export const isAppUser: Access = ({ req }) => req.user?.collection === 'users'

export const ownProfileOrCMSAdmin: Access = ({ req, id }) => {
  if (req.user?.collection === 'admins') return true
  if (req.user?.collection !== 'users') return false
  return String(req.user.id) === String(id)
}

export const patientRecordAccess: Access = ({ req }) => {
  const user = req.user as AppIdentity | null
  if (user?.collection === 'admins') return true
  if (user?.collection !== 'users') return false

  if (user.role === 'professional') {
    const professionalScope: Where = {
      'patient.assignedProfessional': {
        equals: user.id,
      },
    }
    return professionalScope
  }

  const patientScope: Where = {
    patient: {
      equals: user.id,
    },
  }
  return patientScope
}

export const professionalOrCMSAdmin: Access = ({ req }) => {
  if (req.user?.collection === 'admins') return true
  const user = req.user as AppIdentity | null
  return user?.collection === 'users' && user.role === 'professional'
}

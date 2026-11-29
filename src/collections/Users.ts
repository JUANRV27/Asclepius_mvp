import type { CollectionConfig, Where } from 'payload'
import { isCMSAdmin, ownProfileOrCMSAdmin } from '@/access/appAccess'

export const Users: CollectionConfig = {
  slug: 'users',
  labels: {
    singular: 'Cuenta clínica',
    plural: 'Cuentas clínicas',
  },
  auth: {
    tokenExpiration: 60 * 60 * 24 * 7,
    maxLoginAttempts: 5,
    lockTime: 15 * 60 * 1000,
  },
  access: {
    create: () => true,
    read: ({ req, id }) => {
      if (req.user?.collection === 'admins') return true
      if (req.user?.collection !== 'users') return false
      const currentUser = req.user as { id: string | number; role?: string }
      if (currentUser.role === 'professional') {
        if (id && String(currentUser.id) === String(id)) return true
        const scope: Where = {
          or: [
            { id: { equals: currentUser.id } },
            { assignedProfessional: { equals: currentUser.id } },
          ],
        }
        return scope
      }
      if (id) return String(currentUser.id) === String(id)
      return { id: { equals: currentUser.id } }
    },
    update: ownProfileOrCMSAdmin,
    delete: isCMSAdmin,
    admin: ({ req }) => req.user?.collection === 'admins',
  },
  admin: {
    useAsTitle: 'fullName',
    group: 'Atención clínica',
    defaultColumns: ['fullName', 'role', 'surgeryDate', 'updatedAt'],
  },
  fields: [
    {
      name: 'fullName',
      label: 'Nombre completo',
      type: 'text',
      required: true,
    },
    {
      name: 'role',
      label: 'Rol',
      type: 'select',
      required: true,
      defaultValue: 'patient',
      saveToJWT: true,
      options: [
        { label: 'Paciente', value: 'patient' },
        { label: 'Profesional de salud', value: 'professional' },
      ],
      access: {
        create: ({ req, siblingData }) =>
          req.user?.collection === 'admins' || siblingData?.role === 'patient',
        update: ({ req }) => req.user?.collection === 'admins',
      },
      admin: { position: 'sidebar' },
    },
    {
      name: 'surgeryDate',
      label: 'Fecha de intervención',
      type: 'date',
      admin: {
        condition: (_, siblingData) => siblingData.role === 'patient',
      },
    },
    {
      name: 'surgeryTechnique',
      label: 'Técnica quirúrgica',
      type: 'select',
      options: [
        { label: 'Bypass en Y de Roux', value: 'roux-en-y' },
        { label: 'Manga gástrica', value: 'gastric-sleeve' },
      ],
      admin: {
        condition: (_, siblingData) => siblingData.role === 'patient',
      },
    },
    {
      name: 'initialWeightKg',
      label: 'Peso inicial (kg)',
      type: 'number',
      min: 30,
      max: 400,
      admin: {
        condition: (_, siblingData) => siblingData.role === 'patient',
      },
    },
    {
      name: 'heightCm',
      label: 'Altura (cm)',
      type: 'number',
      min: 100,
      max: 250,
      admin: {
        condition: (_, siblingData) => siblingData.role === 'patient',
      },
    },
    {
      name: 'assignedProfessional',
      label: 'Profesional asignado',
      type: 'relationship',
      relationTo: 'users',
      filterOptions: {
        role: { equals: 'professional' },
      },
      access: {
        create: ({ req }) =>
          req.user?.collection === 'admins' ||
          (req.user?.collection === 'users' &&
            (req.user as { role?: string }).role === 'professional'),
        update: ({ req }) =>
          req.user?.collection === 'admins' ||
          (req.user?.collection === 'users' &&
            (req.user as { role?: string }).role === 'professional'),
      },
      admin: {
        condition: (_, siblingData) => siblingData.role === 'patient',
        position: 'sidebar',
      },
    },
  ],
  timestamps: true,
  versions: false,
}

import type { CollectionConfig } from 'payload'
import { patientRecordAccess, professionalOrCMSAdmin } from '@/access/appAccess'

export const Prescriptions: CollectionConfig = {
  slug: 'prescriptions',
  labels: {
    singular: 'Prescripción nutricional',
    plural: 'Prescripciones nutricionales',
  },
  access: {
    create: professionalOrCMSAdmin,
    read: patientRecordAccess,
    update: professionalOrCMSAdmin,
    delete: professionalOrCMSAdmin,
  },
  admin: {
    useAsTitle: 'title',
    group: 'Seguimiento',
    defaultColumns: ['title', 'patient', 'professional', 'effectiveFrom'],
  },
  fields: [
    { name: 'title', label: 'Título', type: 'text', required: true },
    {
      name: 'patient',
      label: 'Paciente',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      index: true,
      filterOptions: { role: { equals: 'patient' } },
    },
    {
      name: 'professional',
      label: 'Profesional',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      filterOptions: { role: { equals: 'professional' } },
    },
    { name: 'effectiveFrom', label: 'Vigente desde', type: 'date', required: true },
    { name: 'dailyProteinGrams', label: 'Meta diaria de proteína (g)', type: 'number', min: 0 },
    { name: 'dailyWaterMl', label: 'Meta diaria de agua (ml)', type: 'number', min: 0 },
    { name: 'maxMealVolumeMl', label: 'Volumen máximo por ingesta (ml)', type: 'number', min: 0 },
    { name: 'instructions', label: 'Indicaciones personalizadas', type: 'textarea' },
  ],
  timestamps: true,
  versions: false,
}

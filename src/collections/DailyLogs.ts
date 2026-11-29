import type { CollectionConfig } from 'payload'
import { patientRecordAccess } from '@/access/appAccess'

export const DailyLogs: CollectionConfig = {
  slug: 'daily-logs',
  labels: {
    singular: 'Bitácora diaria',
    plural: 'Bitácoras diarias',
  },
  access: {
    create: ({ req }) => req.user?.collection === 'users',
    read: patientRecordAccess,
    update: patientRecordAccess,
    delete: patientRecordAccess,
  },
  admin: {
    useAsTitle: 'date',
    group: 'Seguimiento',
    defaultColumns: ['patient', 'date', 'proteinGrams', 'waterMl', 'updatedAt'],
  },
  fields: [
    {
      name: 'patient',
      label: 'Paciente',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      index: true,
      hooks: {
        beforeChange: [
          ({ req, operation, value }) =>
            operation === 'create' &&
            req.user?.collection === 'users' &&
            (req.user as { role?: string }).role !== 'professional'
              ? req.user.id
              : value,
        ],
      },
      access: {
        create: ({ req }) => req.user?.collection === 'admins',
        update: ({ req }) => req.user?.collection === 'admins',
      },
    },
    {
      name: 'date',
      label: 'Fecha',
      type: 'date',
      required: true,
      index: true,
    },
    {
      name: 'dateKey',
      label: 'Clave de fecha (YYYY-MM-DD)',
      type: 'text',
      index: true,
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'weightKg',
      label: 'Peso registrado (kg)',
      type: 'number',
      min: 30,
      max: 400,
    },
    {
      name: 'meals',
      label: 'Ingestas',
      type: 'array',
      maxRows: 8,
      fields: [
        {
          name: 'type',
          label: 'Momento',
          type: 'select',
          required: true,
          options: ['desayuno', 'media-mañana', 'almuerzo', 'media-tarde', 'cena'],
        },
        { name: 'food', label: 'Alimento o preparación', type: 'text', required: true },
        { name: 'volumeMl', label: 'Volumen (ml)', type: 'number', min: 0, max: 500 },
        { name: 'proteinGrams', label: 'Proteína (g)', type: 'number', min: 0, max: 100 },
      ],
    },
    { name: 'waterMl', label: 'Agua (ml)', type: 'number', min: 0, max: 6000 },
    { name: 'proteinGrams', label: 'Proteína total (g)', type: 'number', min: 0, max: 300 },
    { name: 'exerciseCompleted', label: 'Caminata 20 min realizada', type: 'checkbox', defaultValue: false },
    { name: 'exerciseMinutes', label: 'Minutos de ejercicio', type: 'number', min: 0, max: 300 },
    {
      name: 'supplements',
      label: 'Suplementos tomados',
      type: 'select',
      hasMany: true,
      options: ['multivitamínico', 'calcio', 'hierro', 'vitamina-b12', 'proteína'],
    },
    {
      name: 'symptoms',
      label: 'Síntomas',
      type: 'group',
      fields: [
        { name: 'nausea', label: 'Náuseas', type: 'checkbox' },
        { name: 'vomiting', label: 'Vómitos', type: 'checkbox' },
        { name: 'diarrhea', label: 'Diarrea', type: 'checkbox' },
        { name: 'postprandialTachycardia', label: 'Taquicardia postprandial', type: 'checkbox' },
        { name: 'heartRate', label: 'Frecuencia cardiaca', type: 'number', min: 30, max: 240 },
        { name: 'notes', label: 'Notas', type: 'textarea', maxLength: 1000 },
      ],
    },
  ],
  timestamps: true,
  versions: false,
}

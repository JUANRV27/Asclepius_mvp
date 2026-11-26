import type { CollectionConfig } from 'payload'
import { patientRecordAccess } from '@/access/appAccess'

export const AssistantMessages: CollectionConfig = {
  slug: 'assistant-messages',
  labels: {
    singular: 'Mensaje del asistente',
    plural: 'Mensajes del asistente',
  },
  access: {
    create: ({ req }) => req.user?.collection === 'users' || req.user?.collection === 'admins',
    read: patientRecordAccess,
    update: ({ req }) => req.user?.collection === 'admins',
    delete: patientRecordAccess,
  },
  admin: {
    useAsTitle: 'role',
    group: 'Asistente clínico',
    defaultColumns: ['patient', 'role', 'tone', 'createdAt'],
  },
  fields: [
    {
      name: 'patient',
      label: 'Usuario',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      index: true,
    },
    {
      name: 'role',
      label: 'Rol',
      type: 'select',
      required: true,
      options: [
        { label: 'Paciente', value: 'user' },
        { label: 'Asistente', value: 'assistant' },
      ],
    },
    {
      name: 'text',
      label: 'Contenido',
      type: 'textarea',
      required: true,
    },
    {
      name: 'badge',
      label: 'Etiqueta',
      type: 'text',
    },
    {
      name: 'tone',
      label: 'Tono clínico',
      type: 'select',
      defaultValue: 'normal',
      options: [
        { label: 'Normal', value: 'normal' },
        { label: 'Advertencia', value: 'warning' },
        { label: 'Urgente', value: 'danger' },
      ],
    },
    {
      name: 'sources',
      label: 'Fuentes citadas',
      type: 'json',
    },
    {
      name: 'notice',
      label: 'Aviso técnico',
      type: 'text',
    },
  ],
  timestamps: true,
  versions: false,
}

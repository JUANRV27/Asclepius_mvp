import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Asclepius · Bariatric Care',
    short_name: 'Asclepius',
    description:
      'Acompañamiento nutricional inteligente para la recuperación post-cirugía bariátrica.',
    start_url: '/',
    display: 'standalone',
    background_color: '#f4f7f6',
    theme_color: '#173f39',
    lang: 'es-PE',
    icons: [
      {
        src: '/favicon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
    ],
  }
}

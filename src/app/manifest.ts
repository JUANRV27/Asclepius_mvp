import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Asclepius · Bariatric Care',
    short_name: 'Asclepius',
    description:
      'Acompañamiento nutricional inteligente para la recuperación post-cirugía bariátrica.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#f4f7f6',
    theme_color: '#173f39',
    lang: 'es-PE',
    icons: [
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  }
}

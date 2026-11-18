import type { Locale } from '@nova-oriente/model/locale'

const en = {
  siteName: 'The new Gare do Oriente',
  description:
    'An unofficial interactive 3D model of the planned expansion of the Gare do Oriente in Lisbon for high-speed rail.',
  languages: 'Language',
  back: { label: 'Back to alatus.dev', href: 'https://alatus.dev/' },
  shareImageAlt:
    'The title over a line drawing of the arch and the roof of the new station',
  footer: {
    projectBy: 'a project by'
  },
  theme: { label: 'Theme', light: 'Day', system: 'System', dark: 'Night' },
  model: {
    canvas: 'Interactive 3D model of the new Gare do Oriente',
    loading: 'Building the model',
    zoomHint: 'Hold Ctrl or ⌘ to zoom',
    views: {
      label: 'Views',
      model: 'Overview',
      platform: 'Platform',
      cross: 'Cross-section',
      long: 'Long section'
    },
    dimensions: 'Dimensions',
    newStructure: 'New structure',
    sectionCut: 'Section cut',
    north: 'North',
    /** `m` is a length in metres, formatted without the unit. */
    cutAcross: (m: string, north: boolean) =>
      `${m} m ${north ? 'north' : 'south'} of axis 00`,
    cutAlong: (m: string) => `${m} m east of row O`
  },
  table: { element: 'Element', value: 'Value', source: 'Source' },
  notFound: {
    title: 'Page not found',
    text: 'This page does not exist.',
    home: 'Go to the model'
  }
}

export const UI: Record<Locale, typeof en> = {
  en,
  pt: {
    siteName: 'A nova Gare do Oriente',
    description:
      'Um modelo 3D interativo e não oficial da ampliação prevista da Gare do Oriente, em Lisboa, para a alta velocidade.',
    languages: 'Idioma',
    back: { label: 'Voltar a alatus.dev', href: 'https://alatus.dev/pt/' },
    shareImageAlt:
      'O título sobre um desenho a traço do arco e da cobertura da nova estação',
    footer: {
      projectBy: 'um projeto de'
    },
    theme: { label: 'Tema', light: 'Dia', system: 'Sistema', dark: 'Noite' },
    model: {
      canvas: 'Modelo 3D interativo da nova Gare do Oriente',
      loading: 'A construir o modelo',
      zoomHint: 'Mantenha premida a tecla Ctrl ou ⌘ para fazer zoom',
      views: {
        label: 'Vistas',
        model: 'Vista geral',
        platform: 'Cais',
        cross: 'Corte transversal',
        long: 'Corte longitudinal'
      },
      dimensions: 'Dimensões',
      newStructure: 'Estrutura nova',
      sectionCut: 'Corte',
      north: 'Norte',
      cutAcross: (m, north) => `${m} m a ${north ? 'norte' : 'sul'} do eixo 00`,
      cutAlong: (m) => `${m} m a leste da fila O`
    },
    table: { element: 'Elemento', value: 'Valor', source: 'Fonte' },
    notFound: {
      title: 'Página não encontrada',
      text: 'Esta página não existe.',
      home: 'Ir para o modelo'
    }
  }
}

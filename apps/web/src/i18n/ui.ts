import type { Locale } from '@nova-oriente/model/locale'

const en = {
  siteName: 'Gare do Oriente expansion',
  nav: { label: 'Site', model: 'Model', about: 'About' },
  footer: {
    unofficial: 'Unofficial model',
    mapData: 'Map data',
    lidar: 'LiDAR',
    projectBy: 'a project by'
  },
  theme: { label: 'Theme', light: 'Day', system: 'System', dark: 'Night' },
  model: {
    description:
      'An unofficial interactive 3D model of the planned expansion of the Gare do Oriente in Lisbon for high-speed rail, built from the drawings of its environmental impact study.',
    canvas: 'Interactive 3D model of the expanded Gare do Oriente',
    loading: 'Building the model',
    views: {
      label: 'Views',
      model: '3D model',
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
  about: {
    title: 'About',
    description:
      'The sources, main dimensions and guesses behind the unofficial 3D model of the expanded Gare do Oriente.',
    table: { element: 'Element', value: 'Value', source: 'Source' }
  }
}

export const UI: Record<Locale, typeof en> = {
  en,
  pt: {
    siteName: 'Ampliação da Gare do Oriente',
    nav: { label: 'Navegação', model: 'Modelo', about: 'Sobre' },
    footer: {
      unofficial: 'Modelo não oficial',
      mapData: 'Dados do mapa',
      lidar: 'LiDAR',
      projectBy: 'um projeto de'
    },
    theme: { label: 'Tema', light: 'Dia', system: 'Sistema', dark: 'Noite' },
    model: {
      description:
        'Um modelo 3D interativo e não oficial da ampliação prevista da Gare do Oriente, em Lisboa, para a alta velocidade, feito a partir dos desenhos do seu estudo de impacte ambiental.',
      canvas: 'Modelo 3D interativo da Gare do Oriente ampliada',
      loading: 'A construir o modelo',
      views: {
        label: 'Vistas',
        model: 'Modelo 3D',
        cross: 'Corte transversal',
        long: 'Corte longitudinal'
      },
      dimensions: 'Dimensões',
      newStructure: 'Estrutura nova',
      sectionCut: 'Corte',
      north: 'Norte',
      cutAcross: (m, north) => `${m} m a ${north ? 'norte' : 'sul'} do eixo 00`,
      cutAlong: (m) => `${m} m a este da fila O`
    },
    about: {
      title: 'Sobre',
      description:
        'As fontes, as dimensões principais e as estimativas do modelo 3D não oficial da Gare do Oriente ampliada.',
      table: { element: 'Elemento', value: 'Valor', source: 'Fonte' }
    }
  }
}

// config/variables.js - Configuración para tiles MTS de Mapbox (v3.14.0 con raster-particle)
export const VARIABLES = {
  sst: {
    label: 'Temperatura del Mar (SST)',
    units: '°C',
    type: 'raster',
    metadata: {
      source: 'MODIS Aqua/Terra',
      resolution: '4 km',
      period: '2024-01-01 a 2024-01-07',
      range: { min: 15.2, max: 28.7 },
      description: 'Temperatura superficial del mar obtenida por satélite',
      updateFrequency: 'Diario',
      coverage: 'Global'
    },
    tiles: {
      // Temporalmente deshabilitado - no hay tiles MTS disponibles
      template: null,
      enabled: false,
      minZoom: 0, 
      maxZoom: 6, 
      opacity: 0.95
    },
    timeline: {
      enabled: false,  // Deshabilitado hasta tener tiles
      frequency: 'monthly',
      dateParam: '{YYYYMM}'
    },
    endpoints: {
      // API temporalmente deshabilitada
      point: null,
      timeseries: null,
      enabled: false
    },
    sidebar: [
      {type: 'info', text: 'Temperatura no disponible temporalmente'},
      {type:'range', id:'sst-min', label:'Escala mín', min:-2, max:35, step:0.1, def:18, disabled: true},
      {type:'range', id:'sst-max', label:'Escala máx', min:-2, max:35, step:0.1, def:28, disabled: true}
    ]
  },

  chlorophyll: {
    label: 'Clorofila-a',
    units: 'mg/m³',
    type: 'raster',
    metadata: {
      source: 'Mapbox Tileset (MTS)',
      resolution: '1 km',
      period: 'Datos estáticos 2024',
      range: { min: 0.01, max: 5.0 },
      description: 'Concentración de clorofila-a en superficie marina',
      updateFrequency: 'Mensual',
      coverage: 'Océano Pacífico Peruano'
    },
    tiles: {
      // Tu tile MTS de Mapbox para clorofila
      mapboxId: 'YOUR_MAPBOX_USER.sst_tileset',  // ← Sin 'mapbox://' prefix
      type: 'raster',
      minZoom: 0, 
      maxZoom: 12, 
      opacity: 0.8,
      enabled: true
    },
    timeline: { 
      enabled: false,  // MTS no necesita timeline automático
      frequency: 'static'
    },
    endpoints: { 
      point: null,
      timeseries: null,
      enabled: false  // Sin llamadas API
    },
    sidebar: [
      {type: 'info', text: 'Datos de clorofila desde Mapbox MTS'},
      {type:'range', id:'chl-opacity', label:'Opacidad', min:0, max:1, step:0.1, def:0.8},
      {type:'checkbox', id:'chl-visible', label:'Mostrar capa', def:true}
    ]
  },

  currents: {
    label: 'Corrientes Marinas',
    units: 'm/s',
    type: 'raster-particle',  // Tipo especial para efectos de partículas
    metadata: {
      source: 'Mapbox Tileset (MTS) + Efectos de Partículas',
      resolution: '2 km',
      period: 'Datos estáticos 2024',
      range: { min: 0.0, max: 2.5 },
      description: 'Velocidad y dirección de corrientes marinas con visualización de partículas',
      updateFrequency: 'Semanal',
      coverage: 'Océano Pacífico Peruano'
    },
    tiles: {
      // Tu tile MTS de Mapbox para corrientes con efectos de partículas
      mapboxId: 'YOUR_MAPBOX_USER.currents_tileset',  // ← Sin 'mapbox://' prefix
      type: 'raster-particle',
      minZoom: 0, 
      maxZoom: 12, 
      opacity: 1.0,
      enabled: true,
      // Configuración específica para efectos de partículas
      particleConfig: {
        'raster-particle-speed-factor': 1,
        'raster-particle-fade-opacity-factor': 0.3,
        'raster-particle-count': 1500
      }
    },
    timeline: { 
      enabled: false,  // MTS estático
      frequency: 'static'
    },
    endpoints: { 
      point: null,
      timeseries: null,
      enabled: false  // Sin llamadas API
    },
    sidebar: [
      {type: 'info', text: 'Corrientes con efectos de partículas desde Mapbox'},
      {type:'range', id:'cur-speed', label:'Velocidad partículas', min:0.1, max:1, step:0.1, def:1, 
       mapboxProp: 'raster-particle-speed-factor'},
      {type:'range', id:'cur-fade', label:'Desvanecimiento', min:0.0, max:1, step:0.1, def:0.3,
       mapboxProp: 'raster-particle-fade-opacity-factor'},
      {type:'range', id:'cur-count', label:'Cantidad partículas', min:100, max:5000, step:100, def:1500,
       mapboxProp: 'raster-particle-count'},
      {type:'checkbox', id:'cur-visible', label:'Mostrar corrientes', def:true}
    ],
    renderer: 'mapboxParticles'  // Renderer específico para Mapbox partículas
  }
};

// Orden de pestañas (temperatura deshabilitada temporalmente)
export const VARIABLE_ORDER = ['chlorophyll', 'currents'];

// Configuración de API - TODAS DESHABILITADAS
export const API_CONFIG = {
  enabled: false,  // Deshabilitar todas las llamadas API
  baseUrl: '/api/satellite/',
  endpoints: {
    point: 'point-data/',
    timeseries: 'timeseries/',
    statistics: 'region-stats/',
    export: 'export-data/'
  },
  timeout: 10000,
  note: 'APIs deshabilitadas temporalmente - usando solo tiles MTS'
};

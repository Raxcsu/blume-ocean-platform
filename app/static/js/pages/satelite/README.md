# Sistema Satelital Modular - Blume

## Descripción General

El sistema satelital modular de Blume es una aplicación web avanzada para visualización y análisis de datos oceanográficos en tiempo real. Utiliza una arquitectura modular escalable que permite agregar fácilmente nuevas variables, tipos de renderizado y funcionalidades personalizadas.

## Características Principales

- **Arquitectura Modular**: Separación clara de responsabilidades en módulos especializados
- **Servidor de Tiles**: Integración con servidor de tiles para datos de temperatura, clorofila y corrientes
- **Visualización Dinámica**: Pestañas dinámicas con widgets personalizables para cada variable
- **Sistema de Eventos**: Comunicación entre componentes mediante EventBus
- **APIs RESTful**: Cliente integrado para consultas de datos puntuales y regionales
- **Exportación de Datos**: Soporte para múltiples formatos (CSV, GeoJSON, NetCDF)
- **Notificaciones**: Sistema de toasts para feedback al usuario
- **Responsive Design**: Interfaz adaptable a diferentes dispositivos

## Estructura del Proyecto

```
app/static/js/pages/satelite/
├── config/
│   └── variables.js          # Configuración de variables y servidor de tiles
├── core/
│   ├── EventBus.js          # Sistema de eventos centralizado
│   └── AppState.js          # Manejo del estado de la aplicación
├── map/
│   ├── MapController.js     # Control del mapa Leaflet
│   └── LayerFactory.js      # Creación y manejo de capas (raster, vector, arrows)
├── ui/
│   ├── SidebarManager.js    # Gestión del sidebar dinámico
│   ├── TabsManager.js       # Manejo de pestañas de variables
│   ├── PanelRenderer.js     # Renderizado de paneles de información
│   └── Toast.js             # Sistema de notificaciones
├── data/
│   └── ApiClient.js         # Cliente para APIs de datos
├── satelite-main.js         # Aplicación principal
└── satelite-examples.js     # Ejemplos de extensión del sistema
```

## Variables Configuradas

### Temperatura del Mar (SST)
- **Unidades**: °C
- **Tipo**: Raster
- **Servidor de Tiles**: `https://{s}.tile.server/sst/{z}/{x}/{y}.png`
- **Controles**: Escala mínima/máxima, paleta de colores, isolíneas

### Clorofila-a
- **Unidades**: mg/m³
- **Tipo**: Raster Array (datos científicos)
- **Servidor de Tiles**: `https://tiles.blume.pe/chl/{YYYYMM}/{z}/{x}/{y}.png`
- **Controles**: Escala logarítmica, paletas especializadas

### Corrientes Marinas
- **Unidades**: m/s
- **Tipo**: Vector/Arrow Field
- **Servidor de Tiles**: `https://tiles.blume.pe/currents/{YYYYMM}/{z}/{x}/{y}.pbf`
- **Controles**: Densidad de flechas, escala de velocidad, animación

## Uso Básico

### Inicialización
```javascript
import SateliteApp from './satelite-main.js';

const app = new SateliteApp();
await app.init();
```

### Cambiar Variable
```javascript
app.switchToVariable('sst'); // Cambiar a temperatura
app.switchToVariable('chlorophyll'); // Cambiar a clorofila
app.switchToVariable('currents'); // Cambiar a corrientes
```

### Exportar Datos
```javascript
app.exportCurrentView('csv'); // Exportar vista actual como CSV
```

### Mostrar Notificación
```javascript
app.showToast('Datos cargados correctamente', 'success');
```

## Extensibilidad

### Agregar Nueva Variable

1. **Configurar en `config/variables.js`**:
```javascript
export const VARIABLES = {
    // ... variables existentes
    salinity: {
        label: 'Salinidad',
        units: '‰',
        type: 'raster',
        tiles: {
            template: 'https://tiles.blume.pe/sal/{YYYYMM}/{z}/{x}/{y}.png',
            minZoom: 0,
            maxZoom: 6,
            opacity: 0.8,
            dateInTemplate: true
        },
        timeline: {
            enabled: true,
            frequency: 'monthly',
            dateParam: '{YYYYMM}'
        },
        endpoints: {
            point: 'salinity',
            timeseries: 'salinity'
        },
        sidebar: [
            {type: 'range', id: 'sal-min', label: 'Salinidad mín', min: 32, max: 37, step: 0.1, def: 34},
            {type: 'range', id: 'sal-max', label: 'Salinidad máx', min: 32, max: 37, step: 0.1, def: 36}
        ]
    }
};

export const VARIABLE_ORDER = ['sst', 'chlorophyll', 'currents', 'salinity'];
```

### Crear Renderer Personalizado

1. **Agregar al `LayerFactory`**:
```javascript
// En map/LayerFactory.js
initializeRenderers() {
    // ... renderers existentes
    this.renderers.set('customType', this.createCustomLayer.bind(this));
}

createCustomLayer(variableId, config) {
    // Implementación del renderer personalizado
    const layer = L.layerGroup();
    // ... lógica de renderizado
    return layer;
}
```

### Agregar Widget Personalizado

1. **En el `SidebarManager`**:
```javascript
// En ui/SidebarManager.js
this.widgetTemplates.set('custom-widget', (variable) => `
    <div class="widget custom-widget">
        <div class="widget-header">
            <i class="fas fa-cog"></i>
            <h3>Widget Personalizado</h3>
        </div>
        <div class="widget-content">
            <!-- Contenido del widget -->
        </div>
    </div>
`);
```

## APIs del Backend

El sistema espera las siguientes APIs en el backend Django:

### Datos Puntuales
```
GET /api/satelite/point/?var={variable}&lat={lat}&lng={lng}&time={iso_time}
```

### Series Temporales
```
GET /api/satelite/timeseries/?var={variable}&lat={lat}&lng={lng}&start={iso_start}&end={iso_end}
```

### Estadísticas Regionales
```
GET /api/satelite/statistics/?var={variable}&south={s}&west={w}&north={n}&east={e}&time={iso_time}
```

### Exportación de Datos
```
GET /api/satelite/export/?var={variable}&format={format}&south={s}&west={w}&north={n}&east={e}&time={iso_time}
```

### Metadatos
```
GET /api/satelite/metadata/?var={variable}
```

## Configuración del Servidor de Tiles

### Formato de URLs
- **Raster básico**: `https://tiles.blume.pe/{variable}/{z}/{x}/{y}.png`
- **Con fecha**: `https://tiles.blume.pe/{variable}/{YYYYMM}/{z}/{x}/{y}.png`
- **Vector (PBF)**: `https://tiles.blume.pe/{variable}/{YYYYMM}/{z}/{x}/{y}.pbf`

### Parámetros de Fecha
- `{YYYYMM}`: Año y mes (202401)
- `{YYYY-MM}`: Año y mes con guión (2024-01)
- `{YYYYMMDD}`: Año, mes y día (20240115)

## Desarrollo y Debugging

### Eventos Principales
```javascript
// Escuchar cambios de variable
app.eventBus.on('variable:switch', (variableId) => {
    console.log('Variable changed to:', variableId);
});

// Escuchar clics en el mapa
app.eventBus.on('map:click', (data) => {
    console.log('Map clicked at:', data.latlng);
});

// Escuchar cambios de estilo
app.eventBus.on('layer:style-change', (data) => {
    console.log('Style changed:', data);
});
```

### Estado de la Aplicación
```javascript
// Obtener estado actual
const state = app.getState();
console.log('Current state:', state);

// Obtener variable actual
const currentVar = app.getCurrentVariable();
console.log('Current variable:', currentVar);
```

### Debugging de Capas
```javascript
// Obtener capa activa
const activeLayer = app.layerFactory.getActiveLayer('sst');
console.log('Active layer:', activeLayer);

// Listar todas las capas
const allLayers = app.layerFactory.getAllActiveLayers();
console.log('All layers:', allLayers);
```

## Personalización de Estilos

Los estilos se encuentran en `app/static/css/pages/satelite/satelite.css` y incluyen:

- **Variables CSS**: Para colores y espaciado consistente
- **Componentes Modulares**: Cada componente tiene sus propios estilos
- **Responsive Design**: Breakpoints para diferentes dispositivos
- **Animaciones**: Transiciones suaves para mejor UX

## Consideraciones de Rendimiento

1. **Cache de Datos**: El `ApiClient` implementa cache automático
2. **Lazy Loading**: Las capas se cargan bajo demanda
3. **Debouncing**: Los controles tienen debouncing para evitar requests excesivos
4. **Cleanup**: Todos los componentes implementan métodos de limpieza

## Troubleshooting

### Problema: Las pestañas no se muestran
- Verificar que el contenedor `#layer-tabs` existe en el HTML
- Verificar que `VARIABLES` está correctamente importado

### Problema: El mapa no carga
- Verificar que Leaflet está cargado antes del script principal
- Verificar que el contenedor `#satelite-map` existe

### Problema: No se cargan los tiles
- Verificar las URLs del servidor de tiles en `config/variables.js`
- Verificar conectividad con el servidor de tiles
- Revisar logs del navegador para errores CORS

### Problema: Los datos puntuales no cargan
- Verificar que las APIs del backend están funcionando
- Revisar las URLs de endpoints en `config/variables.js`
- Verificar tokens de autenticación si son necesarios

## Contribución

Para contribuir al sistema:

1. Seguir la estructura modular existente
2. Documentar nuevos componentes y APIs
3. Agregar ejemplos en `satelite-examples.js`
4. Mantener compatibilidad con la configuración existente
5. Implementar tests para nuevas funcionalidades

## Licencia

Este sistema es parte del proyecto Blume y está sujeto a las políticas de licencia del proyecto.

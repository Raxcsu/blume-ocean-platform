// =============================================
// Ejemplo: Cómo agregar nuevas capas al sistema
// =============================================

// Para agregar una nueva capa, simplemente extiende LAYER_CONFIGS:

// 1. Agregar nueva configuración de capa
LAYER_CONFIGS.waves = {
    name: 'Altura de Olas',
    unit: 'm',
    description: 'Altura significativa de las olas oceánicas',
    colorScale: ['#1e3a8a', '#3b82f6', '#60a5fa', '#dbeafe'],
    widgets: ['data-point', 'legend', 'wave-analysis']
};

// 2. Crear widget personalizado si es necesario
WIDGET_TEMPLATES['wave-analysis'] = (config) => `
    <section class="satelite-card wave-card">
        <div class="card-title-with-icon">
            <h3 class="card-title">Análisis de Olas</h3>
            <div class="tooltip-container">
                <span class="info-tooltip">?</span>
                <div class="custom-tooltip">Análisis específico para altura de olas</div>
            </div>
        </div>
        <div class="wave-analysis-content">
            <div class="wave-stats">
                <div class="wave-stat">
                    <span class="wave-label">Altura significativa:</span>
                    <span class="wave-value" id="significant-height">-- m</span>
                </div>
                <div class="wave-stat">
                    <span class="wave-label">Período dominante:</span>
                    <span class="wave-value" id="dominant-period">-- s</span>
                </div>
                <div class="wave-stat">
                    <span class="wave-label">Dirección:</span>
                    <span class="wave-value" id="wave-direction">-- °</span>
                </div>
            </div>
            <canvas id="wave-spectrum-chart" width="280" height="100"></canvas>
        </div>
    </section>
`;

// 3. Usar la API para cambiar capas
// window.sateliteApp.setLayer('waves');

// 4. Actualizar datos de un punto específico
// window.sateliteApp.updatePointData('waves', {
//     value: '2.3',
//     coords: '-12.0464, -77.0428',
//     date: '2024-03-15 14:30'
// });

// =============================================
// =============================================================================
// SATELLITE SYSTEM EXTENSION EXAMPLES
// =============================================================================
// Este archivo muestra cómo extender el sistema satelital modular con nuevas variables,
// tipos de renderizado y funcionalidades personalizadas.

import { VARIABLES } from './config/variables.js';

// =============================================================================
// EJEMPLO 1: AGREGAR NUEVA VARIABLE
// =============================================================================

/**
 * Ejemplo de como agregar una nueva variable al sistema
 * Esta configuración se puede agregar al archivo config/variables.js
 */
const EXAMPLE_NEW_VARIABLE = {
    'sea_surface_height': {
        label: 'Altura del Mar',
        units: 'm',
        type: 'raster',
        tiles: {
            template: 'https://tiles.blume.pe/ssh/{YYYYMM}/{z}/{x}/{y}.png',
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
            point: 'sea_surface_height',
            timeseries: 'sea_surface_height'
        },
        sidebar: [
            {type: 'range', id: 'ssh-min', label: 'Altura mínima', min: -2, max: 2, step: 0.01, def: -0.5},
            {type: 'range', id: 'ssh-max', label: 'Altura máxima', min: -2, max: 2, step: 0.01, def: 0.5},
            {type: 'select', id: 'ssh-palette', label: 'Paleta', options: ['balance', 'RdBu', 'seismic'], def: 'balance'},
            {type: 'checkbox', id: 'ssh-anomaly', label: 'Mostrar anomalías', def: false}
        ]
    }
};

// =============================================================================
// EJEMPLO 2: RENDERER PERSONALIZADO PARA TIPOS DE DATOS ESPECIALES
// =============================================================================

/**
 * Ejemplo de renderer personalizado para datos de viento
 * Se puede agregar al LayerFactory en map/LayerFactory.js
 */
class WindRenderer {
    constructor(eventBus) {
        this.eventBus = eventBus;
        this.windLayer = null;
        this.particles = [];
    }

    async createWindLayer(variableId, config) {
        // Crear capa base para partículas de viento
        const canvas = document.createElement('canvas');
        const canvasLayer = L.canvasLayer(canvas, {
            opacity: config.tiles.opacity || 0.8,
            attribution: `© ${config.label}`
        });

        // Configurar animación de partículas
        this.setupWindAnimation(canvas, config);
        
        canvasLayer.variableId = variableId;
        canvasLayer.variableConfig = config;
        
        return canvasLayer;
    }

    setupWindAnimation(canvas, config) {
        const ctx = canvas.getContext('2d');
        
        // Cargar datos de viento y crear partículas
        this.loadWindData(config).then(windData => {
            this.createParticles(windData);
            this.animateParticles(ctx);
        });
    }

    async loadWindData(config) {
        // Simular carga de datos de viento
        return new Promise(resolve => {
            setTimeout(() => {
                // Datos de ejemplo
                const data = [];
                for (let i = 0; i < 100; i++) {
                    data.push({
                        lat: -15 + Math.random() * 10,
                        lon: -80 + Math.random() * 10,
                        u: Math.random() * 20 - 10, // componente este-oeste
                        v: Math.random() * 20 - 10, // componente norte-sur
                        speed: Math.random() * 25
                    });
                }
                resolve(data);
            }, 500);
        });
    }

    createParticles(windData) {
        this.particles = windData.map(point => ({
            x: point.lon,
            y: point.lat,
            vx: point.u / 10,
            vy: point.v / 10,
            speed: point.speed,
            life: Math.random() * 100
        }));
    }

    animateParticles(ctx) {
        const animate = () => {
            ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
            
            this.particles.forEach(particle => {
                // Actualizar posición
                particle.x += particle.vx;
                particle.y += particle.vy;
                particle.life -= 1;
                
                // Dibujar partícula
                ctx.globalAlpha = particle.life / 100;
                ctx.fillStyle = this.getSpeedColor(particle.speed);
                ctx.fillRect(particle.x, particle.y, 2, 2);
                
                // Regenerar partícula si se agota
                if (particle.life <= 0) {
                    particle.life = 100;
                    particle.x = -80 + Math.random() * 10;
                    particle.y = -15 + Math.random() * 10;
                }
            });
            
            requestAnimationFrame(animate);
        };
        
        animate();
    }

    getSpeedColor(speed) {
        // Colorear según velocidad del viento
        if (speed < 5) return '#3b82f6';      // Azul - viento suave
        if (speed < 15) return '#10b981';     // Verde - viento moderado
        if (speed < 25) return '#f59e0b';     // Amarillo - viento fuerte
        return '#ef4444';                     // Rojo - viento muy fuerte
    }
}

// =============================================================================
// EJEMPLO 3: WIDGETS PERSONALIZADOS
// =============================================================================

/**
 * Widget personalizado para análisis de frentes oceánicos
 * Se puede agregar al SidebarManager en ui/SidebarManager.js
 */
const CUSTOM_WIDGETS = {
    'ocean-fronts': (variable) => `
        <div class="widget ocean-fronts-widget">
            <div class="widget-header">
                <i class="fas fa-wave-square"></i>
                <h3>Detección de Frentes</h3>
            </div>
            <div class="widget-content">
                <div class="fronts-controls">
                    <div class="control-group">
                        <label for="gradient-threshold">Umbral de gradiente:</label>
                        <div class="range-wrapper">
                            <input type="range" id="gradient-threshold" class="range-input"
                                   min="0.1" max="2.0" step="0.1" value="0.5">
                            <span class="range-value">0.5</span>
                        </div>
                    </div>
                    <div class="control-group">
                        <label>
                            <input type="checkbox" id="show-fronts" checked>
                            <span>Mostrar frentes detectados</span>
                        </label>
                    </div>
                    <div class="control-group">
                        <label>
                            <input type="checkbox" id="front-intensity">
                            <span>Colorear por intensidad</span>
                        </label>
                    </div>
                </div>
                <div class="fronts-stats">
                    <div class="stat-item">
                        <span class="stat-label">Frentes detectados:</span>
                        <span class="stat-value" id="fronts-count">--</span>
                    </div>
                    <div class="stat-item">
                        <span class="stat-label">Intensidad promedio:</span>
                        <span class="stat-value" id="fronts-avg-intensity">--</span>
                    </div>
                </div>
                <button class="btn-export" id="export-fronts">
                    <i class="fas fa-download"></i>
                    Exportar Frentes
                </button>
            </div>
        </div>
    `,

    'bathymetry-profile': (variable) => `
        <div class="widget bathymetry-widget">
            <div class="widget-header">
                <i class="fas fa-mountain"></i>
                <h3>Perfil Batimétrico</h3>
            </div>
            <div class="widget-content">
                <div class="profile-controls">
                    <p>Haz clic en dos puntos del mapa para crear un perfil</p>
                    <div class="profile-buttons">
                        <button class="btn-profile" id="start-profile">
                            <i class="fas fa-route"></i>
                            Crear Perfil
                        </button>
                        <button class="btn-profile" id="clear-profile">
                            <i class="fas fa-trash"></i>
                            Limpiar
                        </button>
                    </div>
                </div>
                <div class="profile-chart">
                    <canvas id="bathymetry-chart" width="300" height="150"></canvas>
                </div>
                <div class="profile-stats" id="profile-stats" style="display: none;">
                    <div class="stat-item">
                        <span class="stat-label">Distancia:</span>
                        <span class="stat-value" id="profile-distance">--</span>
                    </div>
                    <div class="stat-item">
                        <span class="stat-label">Profundidad máx:</span>
                        <span class="stat-value" id="profile-max-depth">--</span>
                    </div>
                    <div class="stat-item">
                        <span class="stat-label">Profundidad min:</span>
                        <span class="stat-value" id="profile-min-depth">--</span>
                    </div>
                </div>
            </div>
        </div>
    `
};

// =============================================================================
// EJEMPLO 4: EXTENSIÓN DE EVENTOS PERSONALIZADOS
// =============================================================================

/**
 * Clase para manejar eventos personalizados del sistema
 */
class CustomEventHandlers {
    constructor(sateliteApp) {
        this.app = sateliteApp;
        this.setupCustomEvents();
    }

    setupCustomEvents() {
        // Evento para detección automática de anomalías
        this.app.eventBus.on('data:anomaly-detected', (data) => {
            this.handleAnomalyDetection(data);
        });

        // Evento para comparación automática de variables
        this.app.eventBus.on('analysis:auto-correlation', (data) => {
            this.handleAutoCorrelation(data);
        });

        // Evento para alertas de umbral
        this.app.eventBus.on('alert:threshold-exceeded', (data) => {
            this.handleThresholdAlert(data);
        });
    }

    handleAnomalyDetection(data) {
        const { variable, location, value, threshold } = data;
        
        // Mostrar alerta de anomalía
        this.app.toast.warning(
            `Anomalía detectada en ${variable}: ${value} (umbral: ${threshold})`,
            8000,
            {
                subtitle: `Ubicación: ${location.lat.toFixed(3)}, ${location.lng.toFixed(3)}`,
                persistent: true
            }
        );

        // Crear marcador en el mapa
        const anomalyMarker = L.marker([location.lat, location.lng], {
            icon: L.divIcon({
                className: 'anomaly-marker',
                html: '<i class="fas fa-exclamation-triangle"></i>',
                iconSize: [20, 20]
            })
        }).addTo(this.app.getMap());

        // Agregar popup con información
        anomalyMarker.bindPopup(`
            <div class="anomaly-popup">
                <h4>Anomalía Detectada</h4>
                <p><strong>Variable:</strong> ${variable}</p>
                <p><strong>Valor:</strong> ${value}</p>
                <p><strong>Umbral:</strong> ${threshold}</p>
                <p><strong>Fecha:</strong> ${new Date().toLocaleDateString()}</p>
            </div>
        `);
    }

    handleAutoCorrelation(data) {
        const { variables, region } = data;
        
        // Realizar análisis de correlación automático
        this.performCorrelationAnalysis(variables, region)
            .then(results => {
                this.app.panelRenderer.showComparison({
                    variables: VARIABLES,
                    correlationResults: results,
                    autoGenerated: true
                });
            })
            .catch(error => {
                this.app.toast.error('Error en análisis de correlación automática');
            });
    }

    handleThresholdAlert(data) {
        const { variable, threshold, currentValue, location } = data;
        
        // Configurar alerta persistente
        const alertId = this.app.toast.error(
            `Umbral excedido: ${variable}`,
            0, // Duración infinita
            {
                subtitle: `Valor actual: ${currentValue} > ${threshold}`,
                persistent: true,
                showClose: true
            }
        );

        // Programar seguimiento del umbral
        this.setupThresholdMonitoring(variable, threshold, location, alertId);
    }

    async performCorrelationAnalysis(variables, region) {
        // Simular análisis de correlación
        return new Promise(resolve => {
            setTimeout(() => {
                const results = {};
                variables.forEach((var1, i) => {
                    variables.forEach((var2, j) => {
                        if (i !== j) {
                            results[`${var1}-${var2}`] = {
                                correlation: Math.random() * 2 - 1, // -1 a 1
                                significance: Math.random(),
                                samples: Math.floor(Math.random() * 1000) + 100
                            };
                        }
                    });
                });
                resolve(results);
            }, 2000);
        });
    }

    setupThresholdMonitoring(variable, threshold, location, alertId) {
        const checkInterval = setInterval(async () => {
            try {
                const currentData = await this.app.apiClient.getPointData(
                    variable,
                    location.lat,
                    location.lng
                );

                if (currentData[variable] <= threshold) {
                    // Umbral ya no se excede, cancelar alerta
                    this.app.toast.hide(alertId);
                    clearInterval(checkInterval);
                    
                    this.app.toast.success(
                        `${variable} volvió a niveles normales`,
                        5000
                    );
                }
            } catch (error) {
                console.error('Error monitoring threshold:', error);
            }
        }, 60000); // Verificar cada minuto
    }
}

// =============================================================================
// EJEMPLO 5: PLUGIN DE ANÁLISIS AVANZADO
// =============================================================================

/**
 * Plugin para análisis oceanográfico avanzado
 */
class OceanographicAnalysisPlugin {
    constructor(sateliteApp) {
        this.app = sateliteApp;
        this.analysisResults = new Map();
        this.init();
    }

    init() {
        // Agregar botones de análisis a la interfaz
        this.addAnalysisControls();
        
        // Configurar eventos
        this.setupEvents();
    }

    addAnalysisControls() {
        const sidebar = document.getElementById('dynamic-sidebar-content');
        if (!sidebar) return;

        const analysisWidget = document.createElement('div');
        analysisWidget.className = 'widget analysis-plugin-widget';
        analysisWidget.innerHTML = `
            <div class="widget-header">
                <i class="fas fa-microscope"></i>
                <h3>Análisis Avanzado</h3>
            </div>
            <div class="widget-content">
                <div class="analysis-buttons">
                    <button class="btn-analysis" id="detect-eddies">
                        <i class="fas fa-sync-alt"></i>
                        Detectar Remolinos
                    </button>
                    <button class="btn-analysis" id="upwelling-analysis">
                        <i class="fas fa-arrow-up"></i>
                        Análisis de Surgencia
                    </button>
                    <button class="btn-analysis" id="front-detection">
                        <i class="fas fa-wave-square"></i>
                        Detectar Frentes
                    </button>
                    <button class="btn-analysis" id="bloom-prediction">
                        <i class="fas fa-seedling"></i>
                        Predicción de Bloom
                    </button>
                </div>
                <div class="analysis-results" id="analysis-results"></div>
            </div>
        `;

        sidebar.appendChild(analysisWidget);
    }

    setupEvents() {
        document.addEventListener('click', (e) => {
            if (e.target.id === 'detect-eddies') {
                this.detectEddies();
            } else if (e.target.id === 'upwelling-analysis') {
                this.analyzeUpwelling();
            } else if (e.target.id === 'front-detection') {
                this.detectFronts();
            } else if (e.target.id === 'bloom-prediction') {
                this.predictBloom();
            }
        });
    }

    async detectEddies() {
        try {
            this.app.toast.loading('Detectando remolinos oceánicos...');
            
            // Simular detección de remolinos
            await this.simulateAnalysis(3000);
            
            const eddies = this.generateEddyData();
            this.visualizeEddies(eddies);
            
            this.app.toast.hide();
            this.app.toast.success(`Detectados ${eddies.length} remolinos`);
            
        } catch (error) {
            this.app.toast.error('Error en detección de remolinos');
        }
    }

    async analyzeUpwelling() {
        try {
            this.app.toast.loading('Analizando zonas de surgencia...');
            
            await this.simulateAnalysis(2500);
            
            const upwellingZones = this.generateUpwellingData();
            this.visualizeUpwelling(upwellingZones);
            
            this.app.toast.hide();
            this.app.toast.success('Análisis de surgencia completado');
            
        } catch (error) {
            this.app.toast.error('Error en análisis de surgencia');
        }
    }

    generateEddyData() {
        // Simular datos de remolinos
        const eddies = [];
        for (let i = 0; i < Math.floor(Math.random() * 8) + 2; i++) {
            eddies.push({
                lat: -15 + Math.random() * 10,
                lng: -85 + Math.random() * 15,
                radius: Math.random() * 50 + 20, // km
                intensity: Math.random() * 0.5 + 0.1,
                rotation: Math.random() > 0.5 ? 'cyclonic' : 'anticyclonic',
                lifespan: Math.floor(Math.random() * 30) + 5 // días
            });
        }
        return eddies;
    }

    visualizeEddies(eddies) {
        const map = this.app.getMap();
        
        eddies.forEach((eddy, index) => {
            const color = eddy.rotation === 'cyclonic' ? '#ef4444' : '#3b82f6';
            
            // Crear círculo para el remolino
            const circle = L.circle([eddy.lat, eddy.lng], {
                radius: eddy.radius * 1000, // convertir a metros
                color: color,
                fillColor: color,
                fillOpacity: 0.2,
                weight: 2
            }).addTo(map);

            // Agregar popup con información
            circle.bindPopup(`
                <div class="eddy-popup">
                    <h4>Remolino ${index + 1}</h4>
                    <p><strong>Tipo:</strong> ${eddy.rotation}</p>
                    <p><strong>Radio:</strong> ${eddy.radius.toFixed(1)} km</p>
                    <p><strong>Intensidad:</strong> ${eddy.intensity.toFixed(2)}</p>
                    <p><strong>Vida estimada:</strong> ${eddy.lifespan} días</p>
                </div>
            `);
        });
    }

    async simulateAnalysis(duration) {
        return new Promise(resolve => {
            setTimeout(resolve, duration);
        });
    }
}

// =============================================================================
// EJEMPLO DE USO E INICIALIZACIÓN
// =============================================================================

/**
 * Función para inicializar extensiones personalizadas
 * Se puede llamar después de inicializar SateliteApp
 */
function initializeCustomExtensions(sateliteApp) {
    // Agregar manejadores de eventos personalizados
    const customHandlers = new CustomEventHandlers(sateliteApp);
    
    // Inicializar plugin de análisis
    const analysisPlugin = new OceanographicAnalysisPlugin(sateliteApp);
    
    // Configurar widgets personalizados
    const sidebarManager = sateliteApp.sidebarManager;
    Object.entries(CUSTOM_WIDGETS).forEach(([key, template]) => {
        sidebarManager.widgetTemplates.set(key, template);
    });
    
    console.log('Extensiones personalizadas inicializadas');
}

// Exportar para uso externo
export {
    EXAMPLE_NEW_VARIABLE,
    WindRenderer,
    CUSTOM_WIDGETS,
    CustomEventHandlers,
    OceanographicAnalysisPlugin,
    initializeCustomExtensions
};
// =============================================

// Cuando el usuario hace clic en el mapa:
function onMapClick(lat, lng, layerType) {
    // Simular obtención de datos del servidor
    fetchDataForPoint(lat, lng, layerType)
        .then(data => {
            window.sateliteApp.updatePointData(layerType, {
                value: data.value,
                coords: `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
                date: new Date().toISOString().slice(0, 16).replace('T', ' ')
            });
        });
}

// Cuando se cambia el selector de capas en la UI:
function onLayerSelectorChange(selectedLayer) {
    window.sateliteApp.setLayer(selectedLayer);
}

// Función de ejemplo para obtener datos del servidor
async function fetchDataForPoint(lat, lng, layerType) {
    try {
        const response = await fetch(`/api/satelite/data/${layerType}?lat=${lat}&lng=${lng}`);
        return await response.json();
    } catch (error) {
        console.error('Error fetching data:', error);
        return { value: null };
    }
}

// =============================================
// Eventos personalizados para comunicación
// =============================================

// Disparar evento cuando se carga una nueva capa
document.addEventListener('layerLoaded', function(event) {
    console.log(`Capa cargada: ${event.detail.layerType}`);
});

// Disparar evento cuando se actualiza un punto
document.addEventListener('pointDataUpdated', function(event) {
    console.log(`Datos actualizados:`, event.detail);
});

console.log('📝 Satelite extension examples loaded');

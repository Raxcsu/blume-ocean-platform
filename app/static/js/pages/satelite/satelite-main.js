// =============================================================================
// SATELLITE APPLICATION - Modular Integration with Tile Server
// =============================================================================

// Debugging inicial
console.log('🔍 DEBUGGING INFO:');
console.log('🔑 Mapbox Token:', window.MAPBOX_TOKEN ? `${window.MAPBOX_TOKEN.substring(0, 10)}...` : 'NOT AVAILABLE');
console.log('🗺️ Mapboxgl:', typeof window.mapboxgl);
console.log('📋 Variables Config:', Object.keys(VARIABLES));
console.log('🔧 API Config:', API_CONFIG.enabled ? 'ENABLED' : 'DISABLED');

// Import modular components
import { VARIABLES, VARIABLE_ORDER, API_CONFIG } from './config/variables.js';
import { EventBus } from './core/EventBus.js';
import { AppState } from './core/AppState.js';
import { MapController } from './map/MapController.js';
import { LayerFactory } from './map/LayerFactory.js';
import { SidebarManager } from './ui/SidebarManager.js';
import { TabsManager } from './ui/TabsManager.js';
import { PanelRenderer } from './ui/PanelRenderer.js';
import { Toast } from './ui/Toast.js';
import { ApiClient } from './data/ApiClient.js';

// =============================================================================
// MAIN SATELLITE APPLICATION CLASS
// =============================================================================
class SateliteApp {
    constructor() {
        this.eventBus = new EventBus();
        this.state = new AppState(this.eventBus);
        this.mapController = new MapController(this.eventBus);
        this.layerFactory = new LayerFactory(this.eventBus);
        this.sidebarManager = new SidebarManager(this.eventBus);
        this.tabsManager = new TabsManager(this.eventBus);
        this.panelRenderer = new PanelRenderer(this.eventBus);
        this.toast = new Toast();
        this.apiClient = new ApiClient();
        
        this.currentVariable = null;
        this.loadingToast = null;
        this._switchingVariable = false;  // Bandera para prevenir loops
    }

    async init() {
        try {
            this.toast.info('Inicializando sistema satelital...', 2000);
            
            // Initialize core components
            await this.mapController.initialize();
            
            // Initialize UI components
            this.tabsManager.initialize(VARIABLES, VARIABLE_ORDER);
            this.sidebarManager.initialize();
            
            // Setup event listeners
            this.setupEventListeners();
            
            // Load first variable by default
            const firstVariable = VARIABLE_ORDER[0] || Object.keys(VARIABLES)[0];
            if (firstVariable) {
                await this.switchVariable(firstVariable);
                
                // Trigger initial metadata load event
                setTimeout(() => {
                    const variable = VARIABLES[firstVariable];
                    document.dispatchEvent(new CustomEvent('layerChanged', {
                        detail: {
                            id: firstVariable,
                            name: variable.label,
                            source: variable.metadata?.source || 'MODIS Aqua/Terra',
                            resolution: variable.metadata?.resolution || '4 km',
                            units: variable.units || '',
                            status: 'loading',
                            metadata: variable.metadata || {},
                            type: variable.type || 'raster'
                        }
                    }));
                }, 100);
            }
            
            this.toast.success('Sistema satelital inicializado correctamente', 3000);
            
        } catch (error) {
            console.error('Error initializing satellite app:', error);
            this.toast.error('Error al inicializar el sistema satelital', 5000);
            throw error;
        }
    }

    setupEventListeners() {
        // Variable switching from tabs
        this.eventBus.on('variable:switch', (variableId) => {
            // PREVENIR LOOP: No ejecutar si estamos cambiando programáticamente
            if (this._switchingVariable) {
                console.log(`🔇 Ignoring variable:switch event (programmatic change)`);
                return;
            }
            this.switchVariable(variableId);
        });

        // Layer style changes from sidebar controls
        this.eventBus.on('layer:style-change', (data) => {
            this.handleLayerStyleChange(data);
        });

        // Time changes from sidebar controls
        this.eventBus.on('layer:time-change', (data) => {
            this.handleLayerTimeChange(data);
        });

        // Map click events for point data
        this.eventBus.on('map:click', (data) => {
            this.handleMapClick(data.latlng);
            
            // Also trigger metadata manager event for point info
            document.dispatchEvent(new CustomEvent('mapPointClicked', {
                detail: { lat: data.latlng.lat, lng: data.latlng.lng }
            }));
        });

        // Data export requests
        this.eventBus.on('data:export', (data) => {
            this.handleDataExport(data);
        });

        // Layer loading events
        this.eventBus.on('layer:loading-start', (variableId) => {
            this.tabsManager.setTabLoading(variableId, true);
            this.loadingToast = this.toast.loading(`Cargando ${VARIABLES[variableId]?.label || variableId}...`);
        });

        this.eventBus.on('layer:loading-success', (variableId) => {
            this.tabsManager.setTabLoading(variableId, false);
            if (this.loadingToast) {
                this.toast.hide(this.loadingToast);
                this.loadingToast = null;
            }
        });

        this.eventBus.on('layer:loading-error', (data) => {
            this.tabsManager.setTabError(data.variableId, true);
            this.tabsManager.setTabLoading(data.variableId, false);
            if (this.loadingToast) {
                this.toast.hide(this.loadingToast);
                this.loadingToast = null;
            }
        });

        // Map region selection for statistics
        this.eventBus.on('map:region-selected', (data) => {
            this.handleRegionSelection(data);
        });

        // Panel events
        this.eventBus.on('analysis:temporal-requested', (data) => {
            this.showTemporalAnalysis(data);
        });

        this.eventBus.on('analysis:comparison-requested', (data) => {
            this.showComparison(data);
        });
    }

    async switchVariable(variableId) {
        try {
            const variable = VARIABLES[variableId];
            if (!variable) {
                throw new Error(`Variable ${variableId} no encontrada`);
            }

            console.log(`🔄 Switching to variable: ${variableId}`);

            // PREVENIR LOOP: No cambiar si ya es la variable actual
            if (this.currentVariable && this.currentVariable.label === variable.label) {
                console.log(`⚠️ Variable ${variableId} already active, skipping`);
                return;
            }

            // PREVENIR LOOP: Marcar que estamos cambiando programáticamente
            this._switchingVariable = true;

            // Clear any previous errors
            this.tabsManager.setTabError(variableId, false);

            // 1. UPDATE STATE & UI IMMEDIATELY (synchronous, fast)
            this.state.setCurrentVariable(variableId);
            this.currentVariable = variable;
            
            // 2. UPDATE TAB NORMAL (pero con bandera para evitar loop)
            this.tabsManager.setActiveTab(variableId);
            this.sidebarManager.renderVariableControls(variable);
            
            // 3. LOAD LAYER IN BACKGROUND (asynchronous, non-blocking)
            this.layerFactory.loadVariable(variableId, variable)
                .then(() => {
                    console.log(`✅ Layer ${variableId} loaded successfully`);
                    
                    // Trigger metadata manager event for layer change
                    document.dispatchEvent(new CustomEvent('layerChanged', {
                        detail: {
                            id: variableId,
                            name: variable.label,
                            source: variable.metadata?.source || variable.source || 'MODIS Aqua/Terra',
                            resolution: variable.metadata?.resolution || variable.resolution || '4 km',
                            units: variable.units || '',
                            minValue: variable.metadata?.range?.min || variable.range?.[0],
                            maxValue: variable.metadata?.range?.max || variable.range?.[1],
                            status: 'active',
                            // Información adicional de metadata
                            metadata: variable.metadata || {},
                            type: variable.type || 'raster',
                            period: variable.metadata?.period,
                            description: variable.metadata?.description,
                            updateFrequency: variable.metadata?.updateFrequency,
                            coverage: variable.metadata?.coverage
                        }
                    }));
                })
                .catch(error => {
                    console.error(`❌ Error loading layer ${variableId}:`, error);
                    this.toast.error(`Error al cargar ${variable.label}`, 3000);
                    this.tabsManager.setTabError(variableId, true);
                    
                    // Trigger metadata manager event for layer error
                    document.dispatchEvent(new CustomEvent('layerChanged', {
                        detail: {
                            id: variableId,
                            name: variable.label,
                            status: 'error',
                            metadata: variable.metadata || {},
                            type: variable.type || 'raster'
                        }
                    }));
                })
                .finally(() => {
                    // Permitir eventos nuevamente
                    this._switchingVariable = false;
                });
            
            // 4. SKIP STATISTICS (API disabled, causes delays)
            // this.loadVariableStatistics(variableId, variable);
            
        } catch (error) {
            console.error('Error switching variable:', error);
            this.toast.error(`Error al cambiar a ${VARIABLES[variableId]?.label || variableId}: ${error.message}`, 5000);
            this.tabsManager.setTabError(variableId, true);
            this._switchingVariable = false;
        }
    }

    async loadVariableStatistics(variableId, variable) {
        try {
            const bounds = this.mapController.getBounds();
            if (bounds) {
                const boundsObj = {
                    south: bounds.getSouth(),
                    west: bounds.getWest(),
                    north: bounds.getNorth(),
                    east: bounds.getEast()
                };

                const stats = await this.apiClient.getRegionStatistics(variableId, boundsObj);
                this.eventBus.emit('statistics:updated', stats);
            }
        } catch (error) {
            console.log('Statistics not available for current view');
        }
    }

    handleLayerStyleChange(data) {
        try {
            const { variableId, property, value } = data;
            
            // Update layer factory with style changes
            const styleUpdate = { [property]: value };
            this.layerFactory.updateLayerStyle(variableId, styleUpdate);
            
            // Update state
            this.state.setFilter(variableId, property, value);
            
        } catch (error) {
            console.error('Error updating layer style:', error);
            this.toast.error('Error al actualizar estilo de capa', 3000);
        }
    }

    handleLayerTimeChange(data) {
        try {
            const { variableId, time } = data;
            
            // Update layer factory with time change
            this.layerFactory.updateLayerTime(variableId, time);
            
            // Update application state
            this.state.setCurrentTime(time);
            
            // Reload statistics for new time
            if (this.currentVariable) {
                this.loadVariableStatistics(variableId, this.currentVariable);
            }
            
        } catch (error) {
            console.error('Error updating layer time:', error);
            this.toast.error('Error al actualizar tiempo de capa', 3000);
        }
    }

    async handleMapClick(latlng) {
        try {
            // VERIFICAR SI LAS APIs ESTÁN HABILITADAS
            if (!API_CONFIG?.enabled) {
                console.log('🚫 Map click disabled - APIs are not enabled');
                // Mostrar coordenadas básicas sin datos API
                this.showBasicLocationInfo(latlng);
                return;
            }
            
            const currentVariable = this.state.getCurrentVariable();
            if (!currentVariable) return;

            const variable = VARIABLES[currentVariable];
            if (!variable) return;

            // Show loading indicator
            const loadingToast = this.toast.loading('Consultando datos del punto...');

            // Query point data from API
            const pointData = await this.apiClient.getPointData(
                currentVariable, 
                latlng.lat, 
                latlng.lng,
                this.state.getCurrentTime()
            );

            // Hide loading indicator
            this.toast.hide(loadingToast);

            // Show data in popup and panel
            this.mapController.showDataPopup(latlng, pointData);
            this.panelRenderer.showPointInfo({
                lat: latlng.lat,
                lng: latlng.lng,
                values: pointData,
                variable: variable
            });
            
        } catch (error) {
            console.error('Error querying point data:', error);
            
            if (this.loadingToast) {
                this.toast.hide(this.loadingToast);
            }
            
            // Show error but don't prevent map interaction
            this.toast.warning('No hay datos disponibles para este punto', 3000);
        }
    }

    showBasicLocationInfo(latlng) {
        // Mostrar información básica de coordenadas sin llamadas API
        const info = {
            lat: latlng.lat.toFixed(4),
            lng: latlng.lng.toFixed(4),
            message: 'Coordenadas del punto seleccionado'
        };
        
        this.mapController.showBasicPopup(latlng, info);
        console.log(`📍 Location clicked: ${info.lat}, ${info.lng}`);
    }

    async handleDataExport(data) {
        try {
            // VERIFICAR SI LAS APIs ESTÁN HABILITADAS
            if (!API_CONFIG?.enabled) {
                console.log('🚫 Data export disabled - APIs are not enabled');
                this.toast.warning('Exportación de datos no disponible temporalmente', 3000);
                return;
            }
            
            const { variableId, format, region } = data;
            
            const loadingToast = this.toast.loading(`Exportando datos en formato ${format.toUpperCase()}...`);
            
            // Get region bounds
            const bounds = this.mapController.getRegionBounds(region);
            const boundsObj = {
                south: bounds.getSouth(),
                west: bounds.getWest(),
                north: bounds.getNorth(),
                east: bounds.getEast()
            };
            
            // Export data
            await this.apiClient.exportData(
                variableId, 
                format, 
                boundsObj, 
                this.state.getCurrentTime()
            );
            
            this.toast.hide(loadingToast);
            this.toast.success('Datos exportados exitosamente', 3000);
            
        } catch (error) {
            console.error('Error exporting data:', error);
            
            if (this.loadingToast) {
                this.toast.hide(this.loadingToast);
            }
            
            this.toast.error(`Error al exportar datos: ${error.message}`, 5000);
        }
    }

    async handleRegionSelection(data) {
        try {
            const currentVariable = this.state.getCurrentVariable();
            if (!currentVariable) return;

            const variable = VARIABLES[currentVariable];
            const bounds = data.bounds;
            
            const boundsObj = {
                south: bounds.getSouth(),
                west: bounds.getWest(),
                north: bounds.getNorth(),
                east: bounds.getEast()
            };

            const stats = await this.apiClient.getRegionStatistics(
                currentVariable, 
                boundsObj, 
                this.state.getCurrentTime()
            );

            this.panelRenderer.showRegionStats({
                ...stats,
                variable,
                region: data.region
            });

        } catch (error) {
            console.error('Error getting region statistics:', error);
            this.toast.error('Error al calcular estadísticas regionales', 3000);
        }
    }

    async showTemporalAnalysis(data) {
        try {
            const currentVariable = this.state.getCurrentVariable();
            if (!currentVariable) return;

            const variable = VARIABLES[currentVariable];
            const { lat, lng } = data;

            // Get time series data
            const endDate = new Date();
            const startDate = new Date();
            startDate.setMonth(endDate.getMonth() - 3); // Last 3 months

            const timeSeries = await this.apiClient.getTimeSeries(
                currentVariable,
                lat,
                lng,
                startDate,
                endDate
            );

            this.panelRenderer.showTemporalAnalysis({
                timeSeries,
                variable,
                location: { lat, lng }
            });

        } catch (error) {
            console.error('Error showing temporal analysis:', error);
            this.toast.error('Error al cargar análisis temporal', 3000);
        }
    }

    async showComparison(data) {
        try {
            this.panelRenderer.showComparison({
                variables: VARIABLES,
                currentVariable: this.state.getCurrentVariable()
            });

        } catch (error) {
            console.error('Error showing comparison:', error);
            this.toast.error('Error al cargar comparación', 3000);
        }
    }

    // =============================================================================
    // PUBLIC API METHODS
    // =============================================================================
    getCurrentVariable() {
        return this.state.getCurrentVariable();
    }

    getVariableConfig(variableId) {
        return VARIABLES[variableId];
    }

    getMap() {
        return this.mapController.getMap();
    }

    getState() {
        return this.state.getState();
    }

    showToast(message, type = 'info', duration = null) {
        return this.toast.show(message, type, duration);
    }

    exportCurrentView(format = 'csv') {
        if (this.currentVariable) {
            const currentVariableId = this.state.getCurrentVariable();
            this.handleDataExport({
                variableId: currentVariableId,
                format,
                region: 'visible'
            });
        }
    }

    async switchToVariable(variableId) {
        if (VARIABLES[variableId]) {
            await this.switchVariable(variableId);
        } else {
            console.warn('Variable not found:', variableId);
        }
    }

    // =============================================================================
    // CLEANUP
    // =============================================================================
    destroy() {
        // Clean up all components
        this.mapController.destroy();
        this.layerFactory.destroy();
        this.sidebarManager.destroy();
        this.tabsManager.destroy();
        this.panelRenderer.destroy();
        this.toast.destroy();
        this.apiClient.destroy();
        
        // Clear state
        this.state.reset();
        
        // Remove event listeners
        this.eventBus.removeAllListeners();
    }
}

// =============================================================================
// INITIALIZATION
// =============================================================================
document.addEventListener('DOMContentLoaded', () => {
    try {
        window.sateliteApp = new SateliteApp();
        window.sateliteApp.init().catch(error => {
            console.error('Failed to initialize satellite application:', error);
        });
    } catch (error) {
        console.error('Error creating satellite application:', error);
    }
});

// Export for module use
export default SateliteApp;

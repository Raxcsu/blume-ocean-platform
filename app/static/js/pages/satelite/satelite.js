// =============================================================================
// SATELLITE APPLICATION - Modular Integration with Tile Server
// =============================================================================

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
    }

    async init() {
        try {
            console.time('🛰️ Total Init Time');
            this.toast.info('Inicializando sistema satelital...', 2000);
            
            // Initialize core components
            console.time('🗺️ Map Init');
            await this.mapController.initialize();
            console.timeEnd('🗺️ Map Init');
            
            // Initialize UI components
            console.time('🎨 UI Init');
            this.tabsManager.initialize(VARIABLES, VARIABLE_ORDER);
            this.sidebarManager.initialize();
            console.timeEnd('🎨 UI Init');
            
            // Setup event listeners
            console.time('📡 Events Setup');
            this.setupEventListeners();
            console.timeEnd('📡 Events Setup');
            
            // Load first variable by default
            console.time('🛰️ First Variable Load');
            const firstVariable = VARIABLE_ORDER[0] || Object.keys(VARIABLES)[0];
            if (firstVariable) {
                console.log(`📊 Loading first variable: ${firstVariable}`);
                await this.switchVariable(firstVariable);
            }
            console.timeEnd('🛰️ First Variable Load');
            
            console.timeEnd('🛰️ Total Init Time');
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
            console.time(`🔄 Switch to ${variableId}`);
            console.log(`📊 Starting switch to variable: ${variableId}`);
            
            const variable = VARIABLES[variableId];
            if (!variable) {
                throw new Error(`Variable ${variableId} no encontrada`);
            }

            // Clear any previous errors
            this.tabsManager.setTabError(variableId, false);

            // Update application state
            console.time('📱 State Update');
            this.state.setCurrentVariable(variableId);
            this.currentVariable = variable;
            console.timeEnd('📱 State Update');
            
            // Update tabs
            console.time('🏷️ Tabs Update');
            this.tabsManager.setActiveTab(variableId);
            console.timeEnd('🏷️ Tabs Update');
            
            // Update sidebar with variable-specific controls
            console.time('📋 Sidebar Update');
            this.sidebarManager.renderVariableControls(variable);
            console.timeEnd('📋 Sidebar Update');
            
            // Load map layer using tile server configuration
            console.time('🗺️ Layer Load (MAIN DELAY)');
            console.log(`🛰️ Loading tiles from: ${variable.tiles?.template || 'URL not configured'}`);
            await this.layerFactory.loadVariable(variableId, variable);
            console.timeEnd('🗺️ Layer Load (MAIN DELAY)');
            
            // Load initial statistics if available
            console.time('📊 Statistics Load');
            this.loadVariableStatistics(variableId, variable);
            console.timeEnd('📊 Statistics Load');
            
            console.timeEnd(`🔄 Switch to ${variableId}`);
            console.log(`✅ Variable ${variableId} loaded successfully`);
            
        } catch (error) {
            console.error('Error switching variable:', error);
            this.toast.error(`Error al cambiar a ${VARIABLES[variableId]?.label || variableId}: ${error.message}`, 5000);
            this.tabsManager.setTabError(variableId, true);
        }
    }

    async loadVariableStatistics(variableId, variable) {
        try {
            // Verificar si las APIs están habilitadas
            if (!API_CONFIG.enabled || !variable.endpoints?.enabled) {
                console.log(`📊 Statistics API disabled for ${variableId}`);
                return;
            }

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
            console.log(`📊 Statistics not available for ${variableId}: API disabled`);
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
            const currentVariable = this.state.getCurrentVariable();
            if (!currentVariable) return;

            const variable = VARIABLES[currentVariable];
            if (!variable) return;

            // Verificar si las APIs están habilitadas
            if (!API_CONFIG.enabled || !variable.endpoints?.enabled) {
                console.log(`🗺️ Point data API disabled for ${currentVariable}`);
                
                // Mostrar información básica sin datos de API
                this.mapController.showDataPopup(latlng, {
                    variable: currentVariable,
                    message: 'Datos de punto no disponibles (API deshabilitada)',
                    coordinates: `${latlng.lat.toFixed(4)}, ${latlng.lng.toFixed(4)}`
                });
                return;
            }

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

    async handleDataExport(data) {
        try {
            // Verificar si las APIs están habilitadas
            if (!API_CONFIG.enabled) {
                this.toast.warning('Exportación no disponible: APIs deshabilitadas', 3000);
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
            // Verificar si las APIs están habilitadas
            if (!API_CONFIG.enabled) {
                console.log('🗺️ Region statistics API disabled');
                this.toast.info('Estadísticas regionales no disponibles (API deshabilitada)', 3000);
                return;
            }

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
            // Verificar si las APIs están habilitadas
            if (!API_CONFIG.enabled) {
                this.toast.warning('Análisis temporal no disponible: APIs deshabilitadas', 3000);
                return;
            }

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
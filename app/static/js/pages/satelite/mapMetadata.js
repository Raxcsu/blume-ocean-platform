/**
 * Gestor de Metadata del Mapa y Información de Puntos
 * Maneja la información de las capas activas y los datos de puntos seleccionados
 * Sistema completamente dinámico basado en configuración de variables
 */
class MapMetadataManager {
    constructor() {
        this.currentLayer = null;
        this.currentPoint = null;
        this.apiBaseUrl = '/api/punto-data/'; // Ajustar según tu API
        this.variables = null; // Se cargará dinámicamente
        this.init();
    }

    /**
     * Inicializar el gestor de metadata
     */
    async init() {
        // Cargar configuración de variables dinámicamente
        await this.loadVariablesConfig();
        this.setupEventListeners();
        this.updateRasterMetadata();
    }

    /**
     * Cargar configuración de variables dinámicamente
     */
    async loadVariablesConfig() {
        try {
            // Importar configuración de variables si está disponible
            if (window.VARIABLES) {
                this.variables = window.VARIABLES;
            } else {
                // Fallback: cargar via import dinámico
                const config = await import('./config/variables.js');
                this.variables = config.VARIABLES;
            }
            console.log('📊 Variables config loaded for metadata:', Object.keys(this.variables));
        } catch (error) {
            console.warn('⚠️ Could not load variables config, using fallback');
            this.variables = this.getFallbackVariables();
        }
    }

    /**
     * Variables de fallback si no se puede cargar la configuración
     */
    getFallbackVariables() {
        return {
            sst: {
                label: 'Temperatura del Mar',
                units: '°C',
                metadata: {
                    source: 'MODIS Aqua/Terra',
                    resolution: '4 km',
                    period: '2024',
                    range: { min: 15, max: 28 }
                }
            }
        };
    }

    /**
     * Configurar event listeners
     */
    setupEventListeners() {
        // Escuchar cambios de capa activa
        document.addEventListener('layerChanged', (event) => {
            this.currentLayer = event.detail;
            this.updateRasterMetadata();
        });

        // Escuchar clicks en el mapa
        document.addEventListener('mapPointClicked', (event) => {
            const { lat, lng } = event.detail;
            this.handlePointClick(lat, lng);
        });
    }

    /**
     * Actualizar metadata del raster actual de forma dinámica
     */
    updateRasterMetadata() {
        const metadata = this.getRasterMetadata();
        
        // Actualizar elementos básicos del DOM
        this.updateDOMElement('active-variable', metadata.variable);
        this.updateDOMElement('data-period', metadata.period);
        this.updateDOMElement('data-source', metadata.source);
        this.updateDOMElement('spatial-resolution', metadata.resolution);
        this.updateDOMElement('data-units', metadata.units);
        this.updateDOMElement('data-range', metadata.range);
        
        // Actualizar elementos adicionales si tienen información
        this.updateOptionalField('update-frequency', metadata.updateFrequency);
        this.updateOptionalField('data-coverage', metadata.coverage);
        this.updateOptionalField('data-type', metadata.type);
        this.updateOptionalField('data-description', metadata.description);
        
        // Actualizar status
        this.updateLayerStatus(metadata.status);
        
        // Configurar descripción expandible
        this.setupDescriptionToggle(metadata.description);
        
        console.log('📊 Metadata updated dynamically:', metadata);
    }

    /**
     * Actualizar elemento del DOM de forma segura
     */
    updateDOMElement(elementId, value) {
        const element = document.getElementById(elementId);
        if (element && value != null) {
            element.textContent = value;
        }
    }

    /**
     * Actualizar campo opcional y mostrar/ocultar su contenedor
     */
    updateOptionalField(fieldId, value) {
        const element = document.getElementById(fieldId);
        const container = document.getElementById(`${fieldId}-container`);
        
        if (element && value && value !== 'No especificado' && value !== 'N/A') {
            element.textContent = value;
            if (container) {
                container.style.display = 'block';
                container.classList.add('show');
            }
        } else if (container) {
            container.style.display = 'none';
            container.classList.remove('show');
        }
    }

    /**
     * Configurar toggle de descripción
     */
    setupDescriptionToggle(description) {
        const container = document.getElementById('metadata-description-container');
        const toggle = document.getElementById('description-toggle');
        const content = document.getElementById('metadata-description-content');
        
        if (description && description !== 'No especificado' && container) {
            container.style.display = 'block';
            
            // Configurar evento de toggle solo una vez
            if (!toggle.hasAttribute('data-configured')) {
                toggle.addEventListener('click', () => {
                    const isExpanded = content.classList.contains('expanded');
                    
                    if (isExpanded) {
                        content.classList.remove('expanded');
                        toggle.classList.remove('expanded');
                    } else {
                        content.classList.add('expanded');
                        toggle.classList.add('expanded');
                    }
                });
                toggle.setAttribute('data-configured', 'true');
            }
        } else if (container) {
            container.style.display = 'none';
        }
    }

    /**
     * Obtener metadata del raster actual de forma dinámica
     */
    getRasterMetadata() {
        // Si hay una capa activa, usar sus datos
        if (this.currentLayer && this.variables) {
            const variableConfig = this.variables[this.currentLayer.id];
            
            if (variableConfig && variableConfig.metadata) {
                const metadata = variableConfig.metadata;
                return {
                    variable: variableConfig.label || this.currentLayer.name || 'Variable no especificada',
                    period: metadata.period || this.formatDateRange(this.currentLayer.startDate, this.currentLayer.endDate),
                    source: metadata.source || 'No especificado',
                    resolution: metadata.resolution || 'No especificado',
                    units: variableConfig.units || 'N/A',
                    range: this.formatMetadataRange(metadata.range, variableConfig.units),
                    status: this.currentLayer.status || 'active',
                    // Información adicional dinámica
                    description: metadata.description || '',
                    updateFrequency: metadata.updateFrequency || 'No especificado',
                    coverage: metadata.coverage || 'No especificado',
                    type: variableConfig.type || 'raster'
                };
            }
        }

        // Datos por defecto si no hay configuración
        return {
            variable: 'Selecciona una capa',
            period: 'No disponible',
            source: 'No especificado',
            resolution: 'No especificado',
            units: 'N/A',
            range: 'No disponible',
            status: 'inactive',
            description: 'Selecciona una capa para ver su información',
            updateFrequency: 'No especificado',
            coverage: 'No especificado',
            type: 'none'
        };
    }

    /**
     * Formatear rango de metadata
     */
    formatMetadataRange(range, units = '') {
        if (!range || typeof range !== 'object') return 'No disponible';
        
        const { min, max } = range;
        if (min != null && max != null) {
            return `${min}${units} - ${max}${units}`;
        }
        
        return 'No disponible';
    }

    /**
     * Actualizar status de la capa
     */
    updateLayerStatus(status) {
        const statusDot = document.getElementById('layer-status');
        const statusText = document.getElementById('layer-status-text');

        // Limpiar clases anteriores
        statusDot.className = 'status-indicator-dot';
        
        switch (status) {
            case 'active':
                statusDot.classList.add('active');
                statusText.textContent = 'Capa cargada';
                statusText.style.color = '#15803d';
                break;
            case 'loading':
                statusDot.classList.add('loading');
                statusText.textContent = 'Cargando capa...';
                statusText.style.color = '#d97706';
                break;
            case 'error':
                statusDot.classList.add('error');
                statusText.textContent = 'Error al cargar';
                statusText.style.color = '#dc2626';
                break;
        }
    }

    /**
     * Manejar click en un punto del mapa
     */
    async handlePointClick(lat, lng) {
        this.currentPoint = { lat, lng };
        
        // Mostrar información del punto
        this.showPointInfo();
        
        // Actualizar coordenadas
        this.updateCoordinates(lat, lng);
        
        // Cargar datos del punto
        await this.loadPointData(lat, lng);
        
        // Actualizar información adicional
        this.updateAdditionalInfo(lat, lng);
    }

    /**
     * Mostrar la sección de información del punto
     */
    showPointInfo() {
        document.getElementById('point-placeholder').style.display = 'none';
        document.getElementById('point-details').style.display = 'block';
    }

    /**
     * Actualizar coordenadas del punto
     */
    updateCoordinates(lat, lng) {
        document.getElementById('point-lat').textContent = lat.toFixed(6) + '°';
        document.getElementById('point-lon').textContent = lng.toFixed(6) + '°';
    }

    /**
     * Cargar datos del punto desde la API de forma dinámica
     */
    async loadPointData(lat, lng) {
        const loadingElement = document.getElementById('point-loading');
        const dataListElement = document.getElementById('point-data-list');
        const errorElement = document.getElementById('point-error');

        // Mostrar loading
        if (loadingElement) loadingElement.style.display = 'flex';
        if (dataListElement) dataListElement.style.display = 'none';
        if (errorElement) errorElement.style.display = 'none';

        try {
            // Determinar qué capa está activa para la API
            const layerId = this.currentLayer?.id || 'sst';
            
            // Construir URL de la API
            const apiUrl = `${this.apiBaseUrl}?lat=${lat}&lng=${lng}&layer=${layerId}`;
            
            // Hacer la llamada a la API
            const response = await fetch(apiUrl);
            
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const data = await response.json();
            
            // Procesar y mostrar los datos
            this.displayPointData(data, layerId);
            
        } catch (error) {
            console.error('Error loading point data:', error);
            this.showPointError();
        }
    }

    /**
     * Mostrar datos del punto de forma dinámica
     */
    displayPointData(data, layerId) {
        const loadingElement = document.getElementById('point-loading');
        const dataListElement = document.getElementById('point-data-list');
        const errorElement = document.getElementById('point-error');

        // Ocultar loading y error
        if (loadingElement) loadingElement.style.display = 'none';
        if (errorElement) errorElement.style.display = 'none';

        if (!dataListElement) return;

        // Limpiar lista anterior
        dataListElement.innerHTML = '';

        // Procesar datos recibidos
        let dataToShow = [];
        
        if (data && data.values && Array.isArray(data.values)) {
            dataToShow = data.values;
        } else {
            // Generar datos de ejemplo basados en la capa activa
            dataToShow = this.generateSampleDataForLayer(layerId);
        }

        // Crear elementos de datos con animación escalonada
        dataToShow.forEach((item, index) => {
            const dataItem = this.createDataItem(item.label, item.value, item.unit);
            dataItem.style.animationDelay = `${(index + 1) * 0.1}s`;
            dataListElement.appendChild(dataItem);
        });

        // Mostrar la lista
        dataListElement.style.display = 'flex';
    }

    /**
     * Generar datos de ejemplo basados en la capa activa
     */
    generateSampleDataForLayer(layerId) {
        if (!this.variables || !this.variables[layerId]) {
            return this.getDefaultSampleData();
        }

        const variable = this.variables[layerId];
        const metadata = variable.metadata || {};
        const sampleData = [];

        // Agregar dato principal de la variable
        const mainValue = this.generateSampleValue(metadata.range, variable.units);
        sampleData.push({
            label: variable.label || 'Valor Principal',
            value: mainValue.value,
            unit: mainValue.unit
        });

        // Agregar datos complementarios comunes
        const commonData = this.getCommonOceanData();
        sampleData.push(...commonData);

        return sampleData;
    }

    /**
     * Generar valor de ejemplo para una variable
     */
    generateSampleValue(range, units = '') {
        if (range && range.min != null && range.max != null) {
            const value = (Math.random() * (range.max - range.min) + range.min).toFixed(2);
            return { value: value, unit: units };
        }
        
        return { value: '0.0', unit: units };
    }

    /**
     * Obtener datos oceánicos comunes
     */
    getCommonOceanData() {
        return [
            {
                label: 'Profundidad Estimada',
                value: (Math.random() * 200 + 50).toFixed(0),
                unit: 'm'
            },
            {
                label: 'Distancia a Costa',
                value: (Math.random() * 100 + 10).toFixed(1),
                unit: 'km'
            },
            {
                label: 'Coordenada UTM',
                value: `18S ${(Math.random() * 1000000 + 200000).toFixed(0)}`,
                unit: ''
            }
        ];
    }

    /**
     * Datos de ejemplo por defecto
     */
    getDefaultSampleData() {
        return [
            { label: 'Temperatura Superficial', value: '24.5', unit: '°C' },
            { label: 'Salinidad', value: '34.8', unit: 'PSU' },
            { label: 'Profundidad', value: '145', unit: 'm' }
        ];
    }

    /**
     * Crear elemento de dato del punto
     */
    createDataItem(label, value, unit = '') {
        const item = document.createElement('div');
        item.className = 'point-data-item';
        
        item.innerHTML = `
            <span class="point-data-label">${label}</span>
            <span class="point-data-value">
                ${value}
                ${unit ? `<span class="point-data-unit">${unit}</span>` : ''}
            </span>
        `;
        
        return item;
    }

    /**
     * Mostrar error de carga
     */
    showPointError() {
        document.getElementById('point-loading').style.display = 'none';
        document.getElementById('point-data-list').style.display = 'none';
        document.getElementById('point-error').style.display = 'flex';
    }

    /**
     * Actualizar información adicional del punto
     */
    updateAdditionalInfo(lat, lng) {
        // Determinar región aproximada
        const region = this.getRegionFromCoordinates(lat, lng);
        document.getElementById('point-region').textContent = region;

        // Calcular distancia aproximada a la costa
        const distanceToCoast = this.calculateDistanceToCoast(lat, lng);
        document.getElementById('point-distance').textContent = distanceToCoast;
    }

    /**
     * Obtener región desde coordenadas
     */
    getRegionFromCoordinates(lat, lng) {
        // Lógica simplificada para determinar región
        if (lat > -6) return 'Norte';
        if (lat > -12) return 'Centro';
        return 'Sur';
    }

    /**
     * Calcular distancia aproximada a la costa
     */
    calculateDistanceToCoast(lat, lng) {
        // Lógica simplificada - en una implementación real usarías cálculos más precisos
        const distanceKm = Math.abs(lng + 78) * 111; // Aproximación simple
        return `${distanceKm.toFixed(1)} km`;
    }

    /**
     * Formatear rango de fechas
     */
    formatDateRange(startDate, endDate) {
        if (!startDate || !endDate) return 'No disponible';
        
        const start = new Date(startDate).toLocaleDateString('es-PE');
        const end = new Date(endDate).toLocaleDateString('es-PE');
        
        return `${start} a ${end}`;
    }

    /**
     * Formatear rango de valores
     */
    formatValueRange(minValue, maxValue, units = '') {
        if (minValue == null || maxValue == null) return 'No disponible';
        
        return `${minValue}${units} - ${maxValue}${units}`;
    }

    /**
     * Resetear información del punto
     */
    resetPointInfo() {
        document.getElementById('point-placeholder').style.display = 'block';
        document.getElementById('point-details').style.display = 'none';
        this.currentPoint = null;
    }

    /**
     * Actualizar metadata cuando cambia la capa
     */
    updateLayerMetadata(layerInfo) {
        this.currentLayer = layerInfo;
        this.updateRasterMetadata();
        
        // Si hay un punto seleccionado, recargar sus datos
        if (this.currentPoint) {
            this.loadPointData(this.currentPoint.lat, this.currentPoint.lng);
        }
    }
}

// Exportar para uso global
window.MapMetadataManager = MapMetadataManager;

// Inicializar cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', () => {
    window.mapMetadataManager = new MapMetadataManager();
});

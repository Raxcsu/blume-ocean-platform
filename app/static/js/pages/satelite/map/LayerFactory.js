// =============================================================================
// LAYER FACTORY - Creación y manejo de capas del mapa
// =============================================================================
export class LayerFactory {
    constructor(eventBus) {
        this.eventBus = eventBus;
        this.activeLayers = new Map();
        this.layerCache = new Map();
        this.renderers = new Map();
        this.pendingLayers = [];  // Cola de capas esperando a que el mapa esté listo
        this.mapReady = false;    // Estado del mapa
        
        this.initializeRenderers();
        this.setupEventListeners();
    }

    setupEventListeners() {
        // Escuchar cuando el mapa esté listo
        this.eventBus.on('map:ready', () => {
            console.log('🗺️ Map ready, processing pending layers...');
            this.mapReady = true;
            this.processPendingLayers();
        });

        // Escuchar cambios de estilo de capa desde controles del sidebar
        this.eventBus.on('layer:style-change', (data) => {
            this.handleStyleChange(data);
        });

        // Escuchar cambios de visibilidad de capa desde controles del sidebar  
        this.eventBus.on('layer:visibility-change', (data) => {
            this.handleVisibilityChange(data);
        });
    }

    processPendingLayers() {
        // Procesar todas las capas que estaban esperando
        while (this.pendingLayers.length > 0) {
            const pendingLayer = this.pendingLayers.shift();
            console.log(`🔄 Adding pending layer: ${pendingLayer.id}`);
            this.addLayerToMap(pendingLayer);
        }
    }

    initializeRenderers() {
        // Renderer para capas raster básicas
        this.renderers.set('raster', this.createRasterLayer.bind(this));
        
        // Renderer para arrays de datos científicos
        this.renderers.set('rasterarray', this.createRasterArrayLayer.bind(this));
        
        // Renderer para datos vectoriales (corrientes)
        this.renderers.set('vector', this.createVectorLayer.bind(this));
        
        // Renderer para partículas (Mapbox raster-particle)
        this.renderers.set('raster-particle', this.createParticleLayer.bind(this));
        
        // Renderer especializado para campo de flechas
        this.renderers.set('arrowField', this.createArrowFieldLayer.bind(this));
    }

    async loadVariable(variableId, variableConfig) {
        try {
            this.eventBus.emit('layer:loading-start', variableId);
            
            // Verificar si la variable está habilitada
            if (!variableConfig.tiles?.enabled) {
                console.log(`⚠️ Variable ${variableId} is disabled, skipping layer creation`);
                this.eventBus.emit('layer:loading-error', { 
                    variableId, 
                    error: 'Variable deshabilitada' 
                });
                return;
            }
            
            // Verificar si ya existe la capa activa
            const existingLayer = this.activeLayers.get(variableId);
            if (existingLayer) {
                console.log(`✅ Layer ${variableId} already exists and active, no changes needed`);
                this.eventBus.emit('layer:loading-success', variableId);
                return existingLayer;
            }
            
            // Get renderer for this variable type
            const renderer = this.renderers.get(variableConfig.type) || 
                           this.renderers.get(variableConfig.renderer) ||
                           this.renderers.get('raster');
            
            // Create layer using appropriate renderer
            const layer = await renderer(variableId, variableConfig);
            
            if (layer) {
                this.activeLayers.set(variableId, layer);
                
                // Si el mapa está listo, agregar inmediatamente
                if (this.mapReady) {
                    await this.addLayerToMap({ id: variableId, layer: layer, addToMap: true });
                } else {
                    // Si no está listo, agregar a la cola
                    console.log(`⏳ Map not ready, queuing layer: ${variableId}`);
                    this.pendingLayers.push({ id: variableId, layer: layer, addToMap: true });
                }
                
                this.eventBus.emit('layer:loading-success', variableId);
            }
            
            return layer;
            
        } catch (error) {
            console.error(`Error loading variable ${variableId}:`, error);
            this.eventBus.emit('layer:loading-error', { variableId, error });
            throw error;
        }
    }

    createRasterLayer(variableId, config) {
        const tiles = config.tiles;
        
        // Verificar si tenemos configuración válida
        if (!tiles?.enabled) {
            console.log(`⚠️ Raster layer disabled for ${variableId}`);
            return null;
        }
        
        // Manejar tiles MTS de Mapbox
        if (tiles.mapboxId) {
            console.log(`📍 Creating Mapbox raster layer: ${tiles.mapboxId}`);
            return this.createMapboxRasterLayer(variableId, config);
        }
        
        // Manejar tiles XYZ tradicionales
        if (!tiles.template) {
            console.warn(`⚠️ No template URL provided for ${variableId}`);
            return null;
        }
        
        let templateUrl = tiles.template;
        
        // Replace date parameter if needed
        if (tiles.dateInTemplate && config.timeline) {
            const currentDate = new Date();
            const dateString = this.formatDateForTemplate(currentDate, config.timeline.dateParam);
            templateUrl = templateUrl.replace(config.timeline.dateParam, dateString);
        }
        
        const layer = L.tileLayer(templateUrl, {
            minZoom: tiles.minZoom || 0,
            maxZoom: tiles.maxZoom || 18,
            opacity: tiles.opacity || 0.8,
            attribution: `© ${config.label}`,
            controlName: config.label
        });
        
        // Add custom properties
        layer.variableId = variableId;
        layer.variableConfig = config;
        
        return layer;
    }

    createMapboxRasterLayer(variableId, config) {
        console.log(`📍 Creating Mapbox MTS layer for ${variableId}`);
        
        // Crear wrapper para Mapbox GL JS (como tu ejemplo simple)
        const mapboxLayer = {
            id: variableId,
            type: 'mapbox-raster',
            mapboxId: config.tiles.mapboxId,
            config: config,
            opacity: config.tiles.opacity || 0.8,
            enabled: true,
            sourceId: `${variableId}-source`,
            layerId: `${variableId}-layer`,
            
                // Método real para agregar al mapa (como tu ejemplo)
                addTo: function(map) {
                    console.log(`📍 Checking Mapbox layer ${this.mapboxId}`);
                    
                    // Verificar si la capa ya existe y está visible
                    if (map.getLayer(this.layerId)) {
                        console.log(`✅ Layer ${this.layerId} already exists, just making it visible`);
                        map.setLayoutProperty(this.layerId, 'visibility', 'visible');
                        return this;
                    }
                    
                    console.log(`📍 Adding new Mapbox layer ${this.mapboxId} to map`);
                    
                    // Solo limpiar source si existe pero sin layer asociado
                    if (map.getSource(this.sourceId)) {
                        console.log(`🧹 Removing orphaned source: ${this.sourceId}`);
                        map.removeSource(this.sourceId);
                    }
                    
                    // 1. Agregar source (como tu ejemplo)
                    map.addSource(this.sourceId, {
                        type: 'raster',
                        url: `mapbox://${this.mapboxId}`,  // ← Agregar prefix mapbox://
                        tileSize: 256
                    });
                    
                    // 2. Agregar layer (como tu ejemplo)
                    map.addLayer({
                        id: this.layerId,
                        type: 'raster',
                        source: this.sourceId,
                        paint: {
                            'raster-opacity': this.opacity,
                            'raster-contrast': 0.4,
                            'raster-brightness-min': 0.0,
                            'raster-brightness-max': 1.0
                        }
                    });
                    
                    console.log(`✅ Mapbox layer ${this.mapboxId} added successfully`);
                    return this;
                },            remove: function() {
                console.log(`📍 Removing Mapbox layer ${this.mapboxId} from map`);
                const map = window.mapInstance; // Referencia global al mapa
                if (map && map.getLayer(this.layerId)) {
                    map.removeLayer(this.layerId);
                    map.removeSource(this.sourceId);
                }
                return this;
            },
            
            setOpacity: function(opacity) {
                this.opacity = opacity;
                const map = window.mapInstance;
                if (map && map.getLayer(this.layerId)) {
                    map.setPaintProperty(this.layerId, 'raster-opacity', opacity);
                }
                console.log(`📍 Setting opacity ${opacity} for ${this.mapboxId}`);
                return this;
            }
        };
        
        return mapboxLayer;
    }

    createRasterArrayLayer(variableId, config) {
        // Para datos científicos más complejos
        // Similar al raster pero con manejo adicional de metadatos
        const layer = this.createRasterLayer(variableId, config);
        
        // Add scientific data handling
        layer.on('tileload', (e) => {
            this.handleScientificTileLoad(e, variableId, config);
        });
        
        return layer;
    }

    createParticleLayer(variableId, config) {
        console.log(`🌊 Creating particle layer for ${variableId}`);
        
        const tiles = config.tiles;
        
        // Verificar si tenemos configuración válida
        if (!tiles?.enabled) {
            console.log(`⚠️ Particle layer disabled for ${variableId}`);
            return null;
        }
        
        // Manejar tiles MTS de Mapbox con partículas
        if (tiles.mapboxId) {
            console.log(`🌊 Creating Mapbox particle layer: ${tiles.mapboxId}`);
            console.log(`⚙️ Particle config:`, tiles.particleConfig);
            
            // Crear layer real para MTS de Mapbox (manejo robusto)
            const particleLayer = {
                id: variableId,
                type: 'mapbox-mts',
                mapboxId: tiles.mapboxId,
                config: config,
                particleConfig: tiles.particleConfig || {},
                opacity: tiles.opacity || 1.0,
                enabled: true,
                sourceId: `${variableId}-source`,
                layerId: `${variableId}-layer`,
                
                // Método para agregar MTS con raster-particle (v3.14.0)
                addTo: function(map) {
                    console.log(`🌊 Checking Mapbox MTS layer: ${this.mapboxId}`);
                    
                    // Verificar si la capa ya existe y está visible
                    if (map.getLayer(this.layerId)) {
                        console.log(`✅ Particle layer ${this.layerId} already exists, just making it visible`);
                        map.setLayoutProperty(this.layerId, 'visibility', 'visible');
                        return Promise.resolve(this);
                    }
                    
                    console.log(`🌊 Adding new Mapbox MTS layer: ${this.mapboxId}`);
                    console.log(`🔑 Using token: ${window.MAPBOX_TOKEN ? 'Available' : 'NOT AVAILABLE'}`);
                    
                    // Verificar token
                    if (!window.MAPBOX_TOKEN) {
                        throw new Error('Mapbox token no disponible');
                    }
                    
                    // Establecer token global si no está configurado
                    if (window.mapboxgl && !window.mapboxgl.accessToken) {
                        window.mapboxgl.accessToken = window.MAPBOX_TOKEN;
                    }
                    
                    return new Promise((resolve, reject) => {
                        try {
                            console.log(`📍 Adding raster-array source: mapbox://${this.mapboxId}`);
                            
                            // Solo limpiar source si existe pero sin layer asociado
                            if (map.getSource(this.sourceId)) {
                                console.log(`🧹 Removing orphaned particle source: ${this.sourceId}`);
                                map.removeSource(this.sourceId);
                            }
                            
                            // Agregar source raster-array (para partículas)
                            map.addSource(this.sourceId, {
                                type: 'raster-array',
                                url: `mapbox://${this.mapboxId}`,
                                tileSize: 256
                            });
                            
                            // Agregar layer raster-particle (como tu ejemplo)
                            map.addLayer({
                                id: this.layerId,
                                type: 'raster-particle',
                                source: this.sourceId,
                                'source-layer': 'corrientes',  // Como en tu ejemplo
                                paint: {
                                    'raster-particle-speed-factor': this.particleConfig['raster-particle-speed-factor'] || 1,
                                    'raster-particle-fade-opacity-factor': this.particleConfig['raster-particle-fade-opacity-factor'] || 0.3,
                                    'raster-particle-count': this.particleConfig['raster-particle-count'] || 1500,
                                    'raster-particle-color': [
                                        'interpolate', ['linear'], ['raster-particle-speed'],
                                        0,   'rgba(0,255,255,0.3)',      // valores bajos
                                        0.5, 'rgba(122, 81, 81, 0.9)',  // corrientes moderadas
                                        1.5, 'rgba(0,128,255,0.7)',     // medias
                                        1.9, 'rgba(0,0,255,0.9)',       // fuertes
                                        2,   'rgba(255,0,0,0.9)'        // muy fuertes
                                    ]
                                }
                            });
                            
                            console.log(`✅ MTS raster-particle layer ${this.mapboxId} added successfully`);
                            resolve(this);
                            
                        } catch (error) {
                            console.error(`❌ Error adding MTS layer ${this.mapboxId}:`, error);
                            reject(error);
                        }
                    });
                },
                
                remove: function() {
                    console.log(`🌊 Removing MTS layer ${this.mapboxId}`);
                    const map = window.mapInstance;
                    if (map && map.getLayer(this.layerId)) {
                        map.removeLayer(this.layerId);
                    }
                    if (map && map.getSource(this.sourceId)) {
                        map.removeSource(this.sourceId);
                    }
                    return this;
                },
                
                setOpacity: function(opacity) {
                    this.opacity = opacity;
                    const map = window.mapInstance;
                    if (map && map.getLayer(this.layerId)) {
                        // Para raster-particle, usar fade-opacity-factor
                        map.setPaintProperty(this.layerId, 'raster-particle-fade-opacity-factor', opacity);
                    }
                    console.log(`🌊 Setting opacity ${opacity} for particle layer ${this.mapboxId}`);
                    return this;
                },
                
                updateParticleConfig: function(newConfig) {
                    Object.assign(this.particleConfig, newConfig);
                    const map = window.mapInstance;
                    if (map && map.getLayer(this.layerId)) {
                        // Aplicar propiedades de partículas con validación
                        const validProps = {
                            'raster-particle-speed-factor': newConfig['raster-particle-speed-factor'],
                            'raster-particle-fade-opacity-factor': newConfig['raster-particle-fade-opacity-factor'],
                            'raster-particle-count': newConfig['raster-particle-count']
                        };
                        
                        Object.entries(validProps).forEach(([prop, value]) => {
                            if (value !== undefined) {
                                // Validar rangos
                                let clampedValue = value;
                                switch (prop) {
                                    case 'raster-particle-speed-factor':
                                        clampedValue = Math.max(0, Math.min(1, value));
                                        break;
                                    case 'raster-particle-fade-opacity-factor':
                                        clampedValue = Math.max(0, Math.min(1, value));
                                        break;
                                    case 'raster-particle-count':
                                        clampedValue = Math.max(1, Math.min(10000, Math.round(value)));
                                        break;
                                }
                                
                                map.setPaintProperty(this.layerId, prop, clampedValue);
                                console.log(`⚙️ Set ${prop} = ${clampedValue}`);
                            }
                        });
                    }
                    console.log(`⚙️ Updated particle config for ${this.mapboxId}:`, this.particleConfig);
                    return this;
                }
            };
            
            return particleLayer;
        }
        
        console.warn(`⚠️ No valid particle configuration for ${variableId}`);
        return null;
    }

    createVectorLayer(variableId, config) {
        // Para datos vectoriales como corrientes
        const tiles = config.tiles;
        let templateUrl = tiles.template;
        
        // Replace date parameter if needed
        if (tiles.dateInTemplate && config.timeline) {
            const currentDate = new Date();
            const dateString = this.formatDateForTemplate(currentDate, config.timeline.dateParam);
            templateUrl = templateUrl.replace(config.timeline.dateParam, dateString);
        }
        
        // Use vector tiles for currents data
        const layer = L.vectorGrid.protobuf(templateUrl, {
            vectorTileLayerStyles: {
                [variableId]: this.getVectorStyle(config)
            },
            maxZoom: tiles.maxZoom || 18,
            attribution: `© ${config.label}`,
            controlName: config.label
        });
        
        layer.variableId = variableId;
        layer.variableConfig = config;
        
        return layer;
    }

    createArrowFieldLayer(variableId, config) {
        // Renderer especializado para campo de flechas de corrientes
        const layer = L.layerGroup();
        
        // Placeholder para implementación de campo de flechas
        // Esto requeriría cargar datos y crear flechas SVG o Canvas
        this.loadArrowFieldData(variableId, config).then(arrowData => {
            this.renderArrowField(layer, arrowData, config);
        }).catch(error => {
            console.error('Error loading arrow field data:', error);
        });
        
        layer.variableId = variableId;
        layer.variableConfig = config;
        
        return layer;
    }

    async loadArrowFieldData(variableId, config) {
        // Placeholder para cargar datos de corrientes
        // En implementación real, esto consultaría tu API
        return new Promise((resolve) => {
            setTimeout(() => {
                // Datos de ejemplo
                const data = [];
                for (let lat = -18; lat < 0; lat += 0.5) {
                    for (let lon = -85; lon < -70; lon += 0.5) {
                        data.push({
                            lat,
                            lon,
                            u: Math.random() * 2 - 1, // velocidad este-oeste
                            v: Math.random() * 2 - 1, // velocidad norte-sur
                            magnitude: Math.random() * 1.5
                        });
                    }
                }
                resolve(data);
            }, 500);
        });
    }

    renderArrowField(layer, data, config) {
        // Crear flechas para cada punto de datos
        data.forEach(point => {
            if (point.magnitude > 0.1) { // Solo mostrar flechas significativas
                const arrow = this.createArrowMarker(
                    [point.lat, point.lon],
                    point.u,
                    point.v,
                    point.magnitude,
                    config
                );
                layer.addLayer(arrow);
            }
        });
    }

    createArrowMarker(latlng, u, v, magnitude, config) {
        // Calcular ángulo y crear SVG de flecha
        const angle = Math.atan2(v, u) * 180 / Math.PI;
        const scale = magnitude * (config.sidebar?.find(s => s.id?.includes('scale'))?.def || 1.0);
        
        const arrowIcon = L.divIcon({
            html: `
                <div class="current-arrow" style="
                    transform: rotate(${angle}deg);
                    width: ${Math.max(10, scale * 20)}px;
                    height: 4px;
                    background: #2563eb;
                    position: relative;
                ">
                    <div style="
                        position: absolute;
                        right: -4px;
                        top: -2px;
                        width: 0;
                        height: 0;
                        border-left: 6px solid #2563eb;
                        border-top: 4px solid transparent;
                        border-bottom: 4px solid transparent;
                    "></div>
                </div>
            `,
            className: 'arrow-marker',
            iconSize: [20, 4],
            iconAnchor: [10, 2]
        });
        
        const marker = L.marker(latlng, { icon: arrowIcon });
        
        // Add popup with current data
        marker.bindPopup(`
            <div class="current-popup">
                <strong>Corriente Marina</strong><br>
                Velocidad: ${magnitude.toFixed(2)} m/s<br>
                Dirección: ${((angle + 360) % 360).toFixed(1)}°<br>
                Componente U: ${u.toFixed(2)} m/s<br>
                Componente V: ${v.toFixed(2)} m/s
            </div>
        `);
        
        return marker;
    }

    getVectorStyle(config) {
        return {
            weight: 2,
            color: '#2563eb',
            opacity: 0.8,
            fillOpacity: 0.3
        };
    }

    formatDateForTemplate(date, dateParam) {
        // Format date according to template parameter
        switch (dateParam) {
            case '{YYYYMM}':
                return `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}`;
            case '{YYYY-MM}':
                return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
            case '{YYYYMMDD}':
                return `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
            default:
                return dateParam.replace('{YYYYMM}', 
                    `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}`);
        }
    }

    handleScientificTileLoad(event, variableId, config) {
        // Handle scientific data tile loading
        // Could extract metadata, validate data, etc.
        this.eventBus.emit('layer:tile-loaded', {
            variableId,
            tile: event.tile,
            coords: event.coords
        });
    }

    // Layer update methods
    updateLayerStyle(variableId, styleUpdates) {
        const layer = this.activeLayers.get(variableId);
        if (!layer) {
            console.warn(`❌ Layer ${variableId} not found for style update`);
            return;
        }

        console.log(`🎨 Updating style for ${variableId}:`, styleUpdates);

        // Manejar diferentes tipos de actualizaciones
        Object.entries(styleUpdates).forEach(([property, value]) => {
            switch(property) {
                case 'chl':
                case 'cur':
                    // Manejar controles específicos por ID (chl-opacity, cur-visible, etc.)
                    this.handleSpecificControl(variableId, property, value, layer);
                    break;
                    
                case 'opacity':
                    if (layer.setOpacity) {
                        layer.setOpacity(value);
                        console.log(`🔆 Set opacity ${value} for ${variableId}`);
                    }
                    break;
                    
                case 'visible':
                    this.handleVisibilityChange(variableId, value, layer);
                    break;
                    
                default:
                    // Intentar método genérico
                    if (layer.setStyle) {
                        layer.setStyle(styleUpdates);
                    }
                    break;
            }
        });

        this.eventBus.emit('layer:style-updated', { variableId, styleUpdates });
    }

    handleSpecificControl(variableId, controlPrefix, value, layer) {
        // Los IDs vienen como "chl-opacity", "cur-visible", etc.
        console.log(`🎛️ Handling ${controlPrefix} control for ${variableId}: ${value}`);
        
        if (controlPrefix === 'chl' && variableId === 'chlorophyll') {
            // Control de clorofila - probablemente opacidad
            if (layer.setOpacity) {
                layer.setOpacity(value);
                console.log(`🟢 Chlorophyll opacity: ${value}`);
            }
        } else if (controlPrefix === 'cur' && variableId === 'currents') {
            // Control de corrientes - puede ser opacidad, visibilidad o partículas
            if (layer.setOpacity) {
                layer.setOpacity(value);
                console.log(`🌊 Currents control: ${value}`);
            }
        }
    }

    updateLayerTime(variableId, time) {
        const layer = this.activeLayers.get(variableId);
        if (!layer || !layer.variableConfig) return;

        const config = layer.variableConfig;
        if (!config.timeline || !config.tiles.dateInTemplate) return;

        // Update URL with new date
        const dateString = this.formatDateForTemplate(time, config.timeline.dateParam);
        let newUrl = config.tiles.template.replace(config.timeline.dateParam, dateString);

        // For tile layers, we need to refresh
        if (layer.setUrl) {
            layer.setUrl(newUrl);
        } else {
            // For complex layers, reload
            this.loadVariable(variableId, config);
        }

        this.eventBus.emit('layer:time-updated', { variableId, time });
    }

    removeVariable(variableId) {
        const layer = this.activeLayers.get(variableId);
        if (layer) {
            this.eventBus.emit('layer:remove', variableId);
            this.activeLayers.delete(variableId);
        }
    }

    getActiveLayer(variableId) {
        return this.activeLayers.get(variableId);
    }

    getAllActiveLayers() {
        return new Map(this.activeLayers);
    }

    // Cache management
    cacheLayer(key, layer) {
        this.layerCache.set(key, layer);
    }

    getCachedLayer(key) {
        return this.layerCache.get(key);
    }

    clearCache() {
        this.layerCache.clear();
    }

    // Cleanup
    destroy() {
        this.activeLayers.forEach((layer, id) => {
            this.removeVariable(id);
        });
        
        this.activeLayers.clear();
        this.layerCache.clear();
        this.renderers.clear();
    }

    async addLayerToMap(layerData) {
        try {
            const { id, layer, addToMap } = layerData;
            
            if (addToMap && layer && layer.addTo) {
                const map = window.mapInstance;
                if (map) {
                    // Manejar tanto promesas como métodos síncronos
                    const result = layer.addTo(map);
                    if (result && typeof result.then === 'function') {
                        await result;
                    }
                    console.log(`✅ Layer ${id} added to map successfully`);
                } else {
                    console.error(`❌ No map instance available for layer ${id}`);
                }
            }
            
            // Emitir evento de que la capa fue agregada
            this.eventBus.emit('layer:added-to-map', { id, layer });
            
        } catch (error) {
            console.error(`❌ Error adding layer ${layerData.id} to map:`, error);
            this.eventBus.emit('layer:loading-error', { 
                variableId: layerData.id, 
                error: error.message 
            });
        }
    }

    // =============================================================================
    // CONTROL HANDLERS - Manejar cambios desde el sidebar
    // =============================================================================
    
    handleStyleChange(data) {
        const { variableId, property, value, control } = data;
        console.log(`🎨 Style change: ${variableId}.${property} = ${value}`);
        
        const map = window.mapInstance;
        if (!map) {
            console.warn('Map instance not available for style change');
            return;
        }

        try {
            const layerId = `${variableId}-layer`;
            
            if (!map.getLayer(layerId)) {
                console.warn(`Layer ${layerId} not found for style change`);
                return;
            }

            // Obtener la capa activa para usar sus métodos específicos
            const activeLayer = this.activeLayers.get(variableId);
            
            // Manejar diferentes tipos de propiedades
            if (property === 'opacity' || property.includes('opacity')) {
                this.updateLayerOpacity(layerId, value, map);
            } else if (property.startsWith('raster-particle-')) {
                // Para partículas, usar tanto el método directo como el de la capa
                this.updateParticleProperty(layerId, property, value, map);
                
                // También actualizar en la configuración de la capa si existe
                if (activeLayer && activeLayer.updateParticleConfig) {
                    const config = {};
                    config[property] = value;
                    activeLayer.updateParticleConfig(config);
                    console.log(`🌊 Also updated particle config via layer method`);
                }
            } else {
                // Propiedades genéricas de Mapbox
                this.updateMapboxProperty(layerId, property, value, map);
            }
        } catch (error) {
            console.error(`Error updating style for ${variableId}:`, error);
        }
    }

    handleVisibilityChange(data) {
        const { variableId, visible, control } = data;
        console.log(`👁️ Visibility change: ${variableId} = ${visible ? 'visible' : 'hidden'}`);
        
        const map = window.mapInstance;
        if (!map) {
            console.warn('Map instance not available for visibility change');
            return;
        }

        try {
            const layerId = `${variableId}-layer`;
            
            if (map.getLayer(layerId)) {
                // La capa existe, simplemente cambiar visibilidad
                map.setLayoutProperty(layerId, 'visibility', visible ? 'visible' : 'none');
                console.log(`✅ Set visibility for existing layer ${layerId}: ${visible ? 'visible' : 'hidden'}`);
            } else if (visible) {
                // La capa no existe y queremos mostrarla, cargar la variable
                console.log(`📍 Layer ${layerId} doesn't exist, loading variable ${variableId}`);
                this.loadVariable(variableId, this.getVariableConfig(variableId));
            } else {
                console.log(`⚠️ Layer ${layerId} doesn't exist and visibility is false, nothing to do`);
            }
        } catch (error) {
            console.error(`Error updating visibility for ${variableId}:`, error);
        }
    }

    getVariableConfig(variableId) {
        // Buscar configuración en variables disponibles
        // Esto debería venir del config global
        if (window.VARIABLES && window.VARIABLES[variableId]) {
            return window.VARIABLES[variableId];
        }
        
        console.warn(`No configuration found for variable ${variableId}`);
        return null;
    }

    updateLayerOpacity(layerId, opacity, map) {
        try {
            const layer = map.getLayer(layerId);
            if (!layer) return;
            
            const layerType = layer.type;
            
            if (layerType === 'raster') {
                map.setPaintProperty(layerId, 'raster-opacity', opacity);
            } else if (layerType === 'raster-particle') {
                // Para raster-particle, usar raster-opacity
                map.setPaintProperty(layerId, 'raster-opacity', opacity);
            }
            
            console.log(`✅ Updated opacity for ${layerId}: ${opacity}`);
        } catch (error) {
            console.error(`Error updating opacity for ${layerId}:`, error);
        }
    }

    updateParticleProperty(layerId, property, value, map) {
        try {
            const layer = map.getLayer(layerId);
            if (!layer) {
                console.warn(`Layer ${layerId} not found for particle property update`);
                return;
            }
            
            if (layer.type !== 'raster-particle') {
                console.warn(`Layer ${layerId} is not a raster-particle layer (type: ${layer.type})`);
                return;
            }
            
            // Validar rangos según especificaciones de Mapbox
            let clampedValue = value;
            switch (property) {
                case 'raster-particle-speed-factor':
                    clampedValue = Math.max(0, Math.min(1, value)); // Rango: 0-1
                    break;
                case 'raster-particle-fade-opacity-factor':
                    clampedValue = Math.max(0, Math.min(1, value)); // Rango: 0-1
                    break;
                case 'raster-particle-count':
                    clampedValue = Math.max(1, Math.min(10000, Math.round(value))); // Rango: 1-10000
                    break;
            }
            
            if (clampedValue !== value) {
                console.warn(`⚠️ Value ${value} clamped to ${clampedValue} for ${property}`);
            }
            
            console.log(`🌊 Updating particle property ${property} = ${clampedValue} for layer ${layerId}`);
            map.setPaintProperty(layerId, property, clampedValue);
            console.log(`✅ Successfully updated ${property} for ${layerId}: ${clampedValue}`);
            
        } catch (error) {
            console.error(`❌ Error updating ${property} for ${layerId}:`, error);
        }
    }

    updateMapboxProperty(layerId, property, value, map) {
        try {
            if (map.getLayer(layerId)) {
                // Intentar primero como paint property
                try {
                    map.setPaintProperty(layerId, property, value);
                    console.log(`✅ Updated paint property ${property} for ${layerId}: ${value}`);
                } catch (paintError) {
                    // Si falla, intentar como layout property
                    try {
                        map.setLayoutProperty(layerId, property, value);
                        console.log(`✅ Updated layout property ${property} for ${layerId}: ${value}`);
                    } catch (layoutError) {
                        console.warn(`Property ${property} not supported for layer ${layerId}`);
                    }
                }
            }
        } catch (error) {
            console.error(`Error updating property ${property} for ${layerId}:`, error);
        }
    }
}

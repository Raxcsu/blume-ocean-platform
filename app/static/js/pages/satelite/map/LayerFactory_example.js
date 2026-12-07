// map/LayerFactory.js - Factory para crear capas con soporte para Mapbox MTS
export class LayerFactory {
    constructor(eventBus) {
        this.eventBus = eventBus;
        this.activeLayers = new Map();
        this.mapboxAccessToken = 'YOUR_MAPBOX_TOKEN'; // Necesitas tu token
    }

    async loadVariable(variableId, variable) {
        try {
            console.log(`🛰️ Loading variable: ${variableId}`);
            console.log(`📊 Variable config:`, variable);

            this.eventBus.emit('layer:loading-start', variableId);

            // Remover capa anterior si existe
            this.removeLayer(variableId);

            // Verificar si la variable está habilitada
            if (!variable.tiles?.enabled) {
                console.log(`⚠️ Variable ${variableId} is disabled`);
                this.eventBus.emit('layer:loading-error', { 
                    variableId, 
                    error: 'Variable deshabilitada' 
                });
                return;
            }

            // Crear capa según el tipo
            let layer;
            switch (variable.type) {
                case 'raster':
                    layer = await this.createRasterLayer(variableId, variable);
                    break;
                case 'raster-particle':
                    layer = await this.createParticleLayer(variableId, variable);
                    break;
                case 'vector':
                    layer = await this.createVectorLayer(variableId, variable);
                    break;
                default:
                    throw new Error(`Unsupported layer type: ${variable.type}`);
            }

            // Almacenar referencia de la capa
            this.activeLayers.set(variableId, layer);

            // Emitir evento de éxito
            this.eventBus.emit('layer:loading-success', variableId);

            console.log(`✅ Variable ${variableId} loaded successfully`);

        } catch (error) {
            console.error(`❌ Error loading variable ${variableId}:`, error);
            this.eventBus.emit('layer:loading-error', { 
                variableId, 
                error: error.message 
            });
        }
    }

    async createRasterLayer(variableId, variable) {
        const { tiles } = variable;
        
        if (tiles.mapboxId) {
            // Usar Mapbox MTS
            console.log(`📍 Creating Mapbox raster layer: ${tiles.mapboxId}`);
            
            // Aquí necesitarías integrar con tu instancia de Mapbox
            // Ejemplo usando Mapbox GL JS:
            /*
            const layer = {
                'id': `${variableId}-raster`,
                'type': 'raster',
                'source': {
                    'type': 'raster',
                    'url': tiles.mapboxId,
                    'tileSize': 256
                },
                'paint': {
                    'raster-opacity': tiles.opacity || 0.8
                }
            };
            
            // map.addSource(`${variableId}-source`, layer.source);
            // map.addLayer(layer);
            */
            
            return {
                id: variableId,
                type: 'mapbox-raster',
                mapboxId: tiles.mapboxId,
                opacity: tiles.opacity
            };
        } else if (tiles.template) {
            // Usar tiles XYZ tradicionales
            console.log(`📍 Creating XYZ raster layer: ${tiles.template}`);
            
            // Aquí usarías Leaflet u otro cliente de tiles
            /*
            const layer = L.tileLayer(tiles.template, {
                minZoom: tiles.minZoom,
                maxZoom: tiles.maxZoom,
                opacity: tiles.opacity
            });
            */
            
            return {
                id: variableId,
                type: 'xyz-raster',
                template: tiles.template,
                opacity: tiles.opacity
            };
        }
        
        throw new Error('No valid tile configuration found');
    }

    async createParticleLayer(variableId, variable) {
        const { tiles } = variable;
        
        console.log(`🌊 Creating particle layer: ${tiles.mapboxId}`);
        console.log(`⚙️ Particle config:`, tiles.particleConfig);
        
        // Para efectos de partículas necesitas Mapbox GL JS con configuración específica
        /*
        const layer = {
            'id': `${variableId}-particles`,
            'type': 'raster-particle',
            'source': {
                'type': 'raster',
                'url': tiles.mapboxId,
                'tileSize': 256
            },
            'paint': {
                'raster-particle-speed-factor': tiles.particleConfig['raster-particle-speed-factor'],
                'raster-particle-fade-opacity-factor': tiles.particleConfig['raster-particle-fade-opacity-factor'],
                'raster-particle-count': tiles.particleConfig['raster-particle-count']
            }
        };
        */
        
        return {
            id: variableId,
            type: 'mapbox-particles',
            mapboxId: tiles.mapboxId,
            particleConfig: tiles.particleConfig
        };
    }

    async createVectorLayer(variableId, variable) {
        console.log(`📍 Creating vector layer for: ${variableId}`);
        
        // Implementar capas vectoriales (PBF, GeoJSON, etc.)
        return {
            id: variableId,
            type: 'vector',
            config: variable.tiles
        };
    }

    updateLayerStyle(variableId, styleUpdate) {
        const layer = this.activeLayers.get(variableId);
        if (!layer) {
            console.warn(`Layer ${variableId} not found for style update`);
            return;
        }

        console.log(`🎨 Updating style for ${variableId}:`, styleUpdate);

        // Aquí actualizarías los estilos según el tipo de capa
        switch (layer.type) {
            case 'mapbox-particles':
                this.updateParticleStyle(layer, styleUpdate);
                break;
            case 'mapbox-raster':
                this.updateRasterStyle(layer, styleUpdate);
                break;
            default:
                console.log(`Style update not implemented for type: ${layer.type}`);
        }
    }

    updateParticleStyle(layer, styleUpdate) {
        // Actualizar propiedades de partículas
        Object.keys(styleUpdate).forEach(prop => {
            if (layer.particleConfig && prop in layer.particleConfig) {
                layer.particleConfig[prop] = styleUpdate[prop];
                // Aquí aplicarías el cambio al mapa real
                // map.setPaintProperty(layer.id, prop, styleUpdate[prop]);
            }
        });
    }

    updateRasterStyle(layer, styleUpdate) {
        // Actualizar propiedades de raster
        if ('opacity' in styleUpdate) {
            layer.opacity = styleUpdate.opacity;
            // map.setPaintProperty(layer.id, 'raster-opacity', styleUpdate.opacity);
        }
    }

    updateLayerTime(variableId, time) {
        console.log(`⏰ Time update for ${variableId}: ${time}`);
        
        // Para tiles que soportan fechas dinámicas
        const layer = this.activeLayers.get(variableId);
        if (layer && layer.template && layer.template.includes('{YYYYMM}')) {
            const formattedDate = time.toISOString().slice(0, 7).replace('-', '');
            const newTemplate = layer.template.replace('{YYYYMM}', formattedDate);
            
            // Recargar capa con nueva URL
            this.reloadLayer(variableId, newTemplate);
        }
    }

    removeLayer(variableId) {
        const layer = this.activeLayers.get(variableId);
        if (layer) {
            console.log(`🗑️ Removing layer: ${variableId}`);
            
            // Remover del mapa según el tipo
            // map.removeLayer(layer.id);
            // map.removeSource(`${variableId}-source`);
            
            this.activeLayers.delete(variableId);
        }
    }

    getLayer(variableId) {
        return this.activeLayers.get(variableId);
    }

    getAllLayers() {
        return Array.from(this.activeLayers.values());
    }

    destroy() {
        // Limpiar todas las capas
        this.activeLayers.forEach((layer, id) => {
            this.removeLayer(id);
        });
        this.activeLayers.clear();
    }
}

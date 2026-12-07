// =============================================================================
// MAP CONTROLLER - Manejo del mapa y sus interacciones
// =============================================================================
export class MapController {
    constructor(eventBus) {
        this.eventBus = eventBus;
        this.map = null;
        this.baseLayers = new Map();
        this.overlays = new Map();
        this.controls = new Map();
        this.popups = new Map();
        
        this.setupEventListeners();
    }

    async initialize(containerId = 'satelite-map') {
        try {
            // Initialize Mapbox GL JS map (como tu ejemplo)
            mapboxgl.accessToken = window.MAPBOX_TOKEN;
            
            this.map = new mapboxgl.Map({
                container: containerId,
                style: 'mapbox://styles/mapbox/light-v11',
                center: [-77.05, -12.05],
                zoom: 4.5,
                maxBounds: [
                    [-85.0, -18.5],
                    [-68.0, -0.1],
                ]
            });
            
            // Guardar referencia global para los layers
            window.mapInstance = this.map;
            
            // Add navigation controls (como tu ejemplo)
            this.map.addControl(new mapboxgl.NavigationControl());
            
            // Setup map event listeners
            this.setupMapEvents();
            
            this.eventBus.emit('map:initialized', this.map);
            return this.map;
            
        } catch (error) {
            console.error('Error initializing map:', error);
            this.eventBus.emit('map:error', error);
            throw error;
        }
    }

    addBaseLayers() {
        // OpenStreetMap
        const osmLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap contributors',
            maxZoom: 19
        });

        // Satellite imagery
        const satelliteLayer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
            attribution: '© Esri, DigitalGlobe, GeoEye, Earthstar Geographics',
            maxZoom: 18
        });

        // Ocean basemap
        const oceanLayer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Ocean/World_Ocean_Base/MapServer/tile/{z}/{y}/{x}', {
            attribution: '© Esri, GEBCO, NOAA',
            maxZoom: 16
        });

        // Add to map and store references
        this.baseLayers.set('osm', osmLayer);
        this.baseLayers.set('satellite', satelliteLayer);
        this.baseLayers.set('ocean', oceanLayer);

        // Set default base layer
        oceanLayer.addTo(this.map);
    }

    addCustomControls() {
        // Zoom control
        const zoomControl = L.control.zoom({
            position: 'topright'
        });
        zoomControl.addTo(this.map);
        this.controls.set('zoom', zoomControl);

        // Scale control
        const scaleControl = L.control.scale({
            position: 'bottomleft',
            metric: true,
            imperial: false
        });
        scaleControl.addTo(this.map);
        this.controls.set('scale', scaleControl);

        // Custom layer control
        this.addLayerControl();
    }

    addLayerControl() {
        const baseLayers = {
            'Océano': this.baseLayers.get('ocean'),
            'Satélite': this.baseLayers.get('satellite'),
            'Mapa': this.baseLayers.get('osm')
        };

        const layerControl = L.control.layers(baseLayers, null, {
            position: 'topright',
            collapsed: true
        });
        
        layerControl.addTo(this.map);
        this.controls.set('layers', layerControl);
    }

    setupMapEvents() {
        // Click events (Mapbox GL JS format)
        this.map.on('click', (e) => {
            this.eventBus.emit('map:click', {
                latlng: { lat: e.lngLat.lat, lng: e.lngLat.lng },
                originalEvent: e
            });
        });

        // Move events (Mapbox GL JS format)
        this.map.on('moveend', () => {
            this.eventBus.emit('map:moveend', {
                center: this.map.getCenter(),
                zoom: this.map.getZoom(),
                bounds: this.getBounds()
            });
        });

        // Zoom events (Mapbox GL JS format)
        this.map.on('zoomend', () => {
            this.eventBus.emit('map:zoomend', {
                zoom: this.map.getZoom(),
                center: this.map.getCenter()
            });
        });

        // Map load event
        this.map.on('load', () => {
            this.eventBus.emit('map:ready');
            console.log('🗺️ Mapbox GL JS map loaded and ready');
        });
    }

    setupEventListeners() {
        // Removido layer:add listener - LayerFactory maneja las capas directamente
        
        this.eventBus.on('layer:remove', (layerId) => {
            this.removeOverlay(layerId);
        });

        this.eventBus.on('map:fit-bounds', (bounds) => {
            this.fitBounds(bounds);
        });

        this.eventBus.on('map:set-view', (data) => {
            this.setView(data.center, data.zoom);
        });
    }

    // Overlay management
    addOverlay(id, layer, addToMap = true) {
        if (this.overlays.has(id)) {
            this.removeOverlay(id);
        }

        this.overlays.set(id, layer);
        
        if (addToMap && this.map) {
            layer.addTo(this.map);
        }

        // Add to layer control if it exists
        const layerControl = this.controls.get('layers');
        if (layerControl && layer.options && layer.options.controlName) {
            layerControl.addOverlay(layer, layer.options.controlName);
        }

        this.eventBus.emit('map:overlay-added', { id, layer });
    }

    removeOverlay(id) {
        const layer = this.overlays.get(id);
        if (!layer) return;

        if (this.map && this.map.hasLayer(layer)) {
            this.map.removeLayer(layer);
        }

        // Remove from layer control
        const layerControl = this.controls.get('layers');
        if (layerControl) {
            layerControl.removeLayer(layer);
        }

        this.overlays.delete(id);
        this.eventBus.emit('map:overlay-removed', { id, layer });
    }

    getOverlay(id) {
        return this.overlays.get(id);
    }

    // Map manipulation
    setView(center, zoom, options = {}) {
        if (this.map) {
            this.map.setView(center, zoom, options);
        }
    }

    fitBounds(bounds, options = {}) {
        if (this.map) {
            this.map.fitBounds(bounds, {
                padding: [20, 20],
                ...options
            });
        }
    }

    // Popup management
    showDataPopup(latlng, data, options = {}) {
        const popupId = `data-${Date.now()}`;
        
        const popup = L.popup({
            maxWidth: 300,
            closeOnClick: true,
            ...options
        })
        .setLatLng(latlng)
        .setContent(this.createDataPopupContent(data))
        .openOn(this.map);

        this.popups.set(popupId, popup);
        return popupId;
    }

    createDataPopupContent(data) {
        if (!data || typeof data !== 'object') {
            return '<div class="popup-content">No hay datos disponibles</div>';
        }

        let content = '<div class="data-popup">';
        content += '<div class="popup-header">Datos del Punto</div>';
        content += '<div class="popup-body">';

        Object.entries(data).forEach(([key, value]) => {
            content += `
                <div class="data-row">
                    <span class="data-label">${this.formatLabel(key)}:</span>
                    <span class="data-value">${this.formatValue(value)}</span>
                </div>
            `;
        });

        content += '</div></div>';
        return content;
    }

    formatLabel(key) {
        const labelMap = {
            'sst': 'Temperatura',
            'chlorophyll': 'Clorofila-a',
            'currents': 'Corrientes',
            'lat': 'Latitud',
            'lng': 'Longitud',
            'lon': 'Longitud',
            'time': 'Fecha'
        };
        return labelMap[key] || key.charAt(0).toUpperCase() + key.slice(1);
    }

    formatValue(value) {
        if (typeof value === 'number') {
            return value.toFixed(2);
        }
        if (value instanceof Date) {
            return value.toLocaleDateString();
        }
        return String(value);
    }

    closePopup(popupId) {
        const popup = this.popups.get(popupId);
        if (popup) {
            this.map.closePopup(popup);
            this.popups.delete(popupId);
        }
    }

    closeAllPopups() {
        this.popups.forEach((popup, id) => {
            this.map.closePopup(popup);
        });
        this.popups.clear();
    }

    // Basic popup (Mapbox GL JS compatible)
    showBasicPopup(latlng, info) {
        // Crear popup básico compatible con Mapbox GL JS
        const map = window.mapInstance;
        if (!map) {
            console.warn('❌ No map instance available for popup');
            return;
        }

        // Crear contenido HTML simple
        const content = `
            <div class="basic-popup">
                <div class="popup-header">📍 ${info.message}</div>
                <div class="popup-body">
                    <div><strong>Latitud:</strong> ${info.lat}°</div>
                    <div><strong>Longitud:</strong> ${info.lng}°</div>
                </div>
            </div>
        `;

        // Crear popup usando Mapbox GL JS
        const popup = new mapboxgl.Popup({
            closeOnClick: true,
            closeButton: true
        })
        .setLngLat([latlng.lng, latlng.lat])
        .setHTML(content)
        .addTo(map);

        console.log(`📍 Basic popup shown at ${info.lat}, ${info.lng}`);
        return popup;
    }

    // Utility methods
    getMap() {
        return this.map;
    }

    getBounds() {
        if (!this.map) return null;
        
        // Mapbox GL JS getBounds() returns LngLatBounds
        const bounds = this.map.getBounds();
        return {
            getSouth: () => bounds.getSouth(),
            getWest: () => bounds.getWest(),
            getNorth: () => bounds.getNorth(),
            getEast: () => bounds.getEast()
        };
    }

    getCenter() {
        return this.map ? this.map.getCenter() : null;
    }

    getZoom() {
        return this.map ? this.map.getZoom() : 6;
    }

    getRegionBounds(region) {
        switch (region) {
            case 'visible':
                return this.getBounds();
            case 'peru':
                return L.latLngBounds(
                    L.latLng(-18.35, -81.33), // Southwest
                    L.latLng(-0.04, -68.65)   // Northeast
                );
            default:
                return this.getBounds();
        }
    }

    // Cleanup
    destroy() {
        if (this.map) {
            this.overlays.forEach((layer, id) => {
                this.removeOverlay(id);
            });
            
            this.map.remove();
            this.map = null;
        }
        
        this.baseLayers.clear();
        this.overlays.clear();
        this.controls.clear();
        this.popups.clear();
    }
}

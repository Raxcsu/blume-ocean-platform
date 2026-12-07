// =============================================================================
// APP STATE - Manejo centralizado del estado de la aplicación
// =============================================================================
export class AppState {
    constructor(eventBus) {
        this.eventBus = eventBus;
        this.state = {
            currentVariable: null,
            currentTime: new Date(),
            mapCenter: [-12.0464, -77.0428],
            mapZoom: 6,
            layers: new Map(),
            filters: new Map(),
            loading: false,
            error: null
        };
        
        // Bind methods
        this.setState = this.setState.bind(this);
        this.getState = this.getState.bind(this);
    }

    setState(updates) {
        const previousState = { ...this.state };
        
        // Update state
        if (typeof updates === 'function') {
            this.state = { ...this.state, ...updates(this.state) };
        } else {
            this.state = { ...this.state, ...updates };
        }

        // Emit state change event
        this.eventBus.emit('state:change', {
            previous: previousState,
            current: this.state,
            updates
        });
    }

    getState(key = null) {
        return key ? this.state[key] : { ...this.state };
    }

    // Specific state setters
    setCurrentVariable(variableId) {
        this.setState({ currentVariable: variableId });
        this.eventBus.emit('state:variable-change', variableId);
    }

    getCurrentVariable() {
        return this.state.currentVariable;
    }

    setCurrentTime(time) {
        this.setState({ currentTime: time });
        this.eventBus.emit('state:time-change', time);
    }

    getCurrentTime() {
        return this.state.currentTime;
    }

    setMapView(center, zoom) {
        this.setState({ 
            mapCenter: center, 
            mapZoom: zoom 
        });
        this.eventBus.emit('state:map-change', { center, zoom });
    }

    getMapView() {
        return {
            center: this.state.mapCenter,
            zoom: this.state.mapZoom
        };
    }

    setLoading(loading, message = null) {
        this.setState({ 
            loading, 
            loadingMessage: message 
        });
        this.eventBus.emit('state:loading-change', { loading, message });
    }

    isLoading() {
        return this.state.loading;
    }

    setError(error) {
        this.setState({ error });
        this.eventBus.emit('state:error-change', error);
    }

    getError() {
        return this.state.error;
    }

    clearError() {
        this.setState({ error: null });
    }

    // Layer management
    addLayer(id, layer) {
        const layers = new Map(this.state.layers);
        layers.set(id, layer);
        this.setState({ layers });
        this.eventBus.emit('state:layer-added', { id, layer });
    }

    removeLayer(id) {
        const layers = new Map(this.state.layers);
        layers.delete(id);
        this.setState({ layers });
        this.eventBus.emit('state:layer-removed', id);
    }

    getLayer(id) {
        return this.state.layers.get(id);
    }

    getAllLayers() {
        return new Map(this.state.layers);
    }

    // Filters management
    setFilter(variableId, filterId, value) {
        const filters = new Map(this.state.filters);
        if (!filters.has(variableId)) {
            filters.set(variableId, new Map());
        }
        filters.get(variableId).set(filterId, value);
        this.setState({ filters });
        this.eventBus.emit('state:filter-change', { variableId, filterId, value });
    }

    getFilter(variableId, filterId) {
        const variableFilters = this.state.filters.get(variableId);
        return variableFilters ? variableFilters.get(filterId) : undefined;
    }

    getVariableFilters(variableId) {
        return this.state.filters.get(variableId) || new Map();
    }

    clearFilters(variableId) {
        if (variableId) {
            const filters = new Map(this.state.filters);
            filters.delete(variableId);
            this.setState({ filters });
            this.eventBus.emit('state:filters-cleared', variableId);
        } else {
            this.setState({ filters: new Map() });
            this.eventBus.emit('state:all-filters-cleared');
        }
    }

    // Utility methods
    reset() {
        this.setState({
            currentVariable: null,
            currentTime: new Date(),
            mapCenter: [-12.0464, -77.0428],
            mapZoom: 6,
            layers: new Map(),
            filters: new Map(),
            loading: false,
            error: null
        });
        this.eventBus.emit('state:reset');
    }

    exportState() {
        return {
            currentVariable: this.state.currentVariable,
            currentTime: this.state.currentTime.toISOString(),
            mapCenter: this.state.mapCenter,
            mapZoom: this.state.mapZoom,
            filters: Object.fromEntries(
                Array.from(this.state.filters.entries()).map(([k, v]) => [
                    k, Object.fromEntries(v.entries())
                ])
            )
        };
    }

    importState(exportedState) {
        const filters = new Map();
        if (exportedState.filters) {
            Object.entries(exportedState.filters).forEach(([variableId, variableFilters]) => {
                filters.set(variableId, new Map(Object.entries(variableFilters)));
            });
        }

        this.setState({
            currentVariable: exportedState.currentVariable,
            currentTime: new Date(exportedState.currentTime),
            mapCenter: exportedState.mapCenter,
            mapZoom: exportedState.mapZoom,
            filters
        });
    }
}

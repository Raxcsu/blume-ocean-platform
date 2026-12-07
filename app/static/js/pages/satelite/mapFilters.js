/**
 * Map Filters Management - Tabs and Interactions
 * Gestiona los tabs de filtros y metadata del mapa
 */

class MapFiltersManager {
    constructor() {
        this.activeTab = 'filtros';
        this.selectedPoint = null;
        this.init();
    }

    init() {
        this.setupTabs();
        this.setupRegionFilters();
        this.setupDateFilters();
        this.setupMapClickListener();
        this.setupCollapseToggle();
    }

    /**
     * Configurar el toggle de colapso de filtros
     */
    setupCollapseToggle() {
        const collapseBtn = document.getElementById('filter-collapse-btn');
        const filtersSection = document.querySelector('.satelite-map-filters');
        
        if (collapseBtn && filtersSection) {
            collapseBtn.addEventListener('click', () => {
                const isCollapsed = filtersSection.classList.toggle('collapsed');
                
                // Cambiar el icono del botón
                const icon = collapseBtn.querySelector('i');
                if (icon) {
                    icon.className = isCollapsed ? 'fas fa-chevron-up' : 'fas fa-chevron-down';
                }
                
                // Opcional: Guardar estado en localStorage
                localStorage.setItem('filtersCollapsed', isCollapsed);
            });
            
            // Restaurar estado desde localStorage
            const savedState = localStorage.getItem('filtersCollapsed');
            if (savedState === 'true') {
                filtersSection.classList.add('collapsed');
                const icon = collapseBtn.querySelector('i');
                if (icon) {
                    icon.className = 'fas fa-chevron-up';
                }
            }
        }
    }

    /**
     * Configurar tabs de filtros/metadata
     */
    setupTabs() {
        const tabs = document.querySelectorAll('.filter-tab');
        const tabContents = document.querySelectorAll('.filter-tab-content');

        tabs.forEach(tab => {
            tab.addEventListener('click', (e) => {
                const targetTab = e.target.dataset.tab;
                this.switchTab(targetTab);
            });
        });
    }

    /**
     * Cambiar tab activo
     */
    switchTab(tabName) {
        // Remover clase active de todos los tabs
        document.querySelectorAll('.filter-tab').forEach(tab => {
            tab.classList.remove('active');
        });

        // Ocultar todo el contenido
        document.querySelectorAll('.filter-tab-content').forEach(content => {
            content.classList.remove('active');
        });

        // Activar tab y contenido seleccionado
        const activeTab = document.querySelector(`[data-tab="${tabName}"]`);
        const activeContent = document.querySelector(`#${tabName}-content`);

        if (activeTab && activeContent) {
            activeTab.classList.add('active');
            activeContent.classList.add('active');
            this.activeTab = tabName;
        }
    }

    /**
     * Configurar filtros de región
     */
    setupRegionFilters() {
        const regionItems = document.querySelectorAll('.region-item');
        
        regionItems.forEach(item => {
            item.addEventListener('click', (e) => {
                // Toggle selección
                item.classList.toggle('active');
                
                // Obtener regiones seleccionadas
                const selectedRegions = Array.from(document.querySelectorAll('.region-item.active'))
                    .map(item => item.dataset.region);
                
                // Emitir evento para actualizar el mapa
                this.onRegionChange(selectedRegions);
            });
        });
    }

    /**
     * Configurar filtros de fecha
     */
    setupDateFilters() {
        // Botones preset de fechas
        const presetButtons = document.querySelectorAll('.preset-btn');
        presetButtons.forEach(btn => {
            btn.addEventListener('click', (e) => {
                const preset = e.target.dataset.preset;
                this.applyDatePreset(preset);
            });
        });

        // Inputs de fecha
        const startDateInput = document.querySelector('.fecha-inicio-input');
        const endDateInput = document.querySelector('.fecha-fin-input');

        if (startDateInput) {
            startDateInput.addEventListener('change', () => {
                this.onDateChange();
            });
        }

        if (endDateInput) {
            endDateInput.addEventListener('change', () => {
                this.onDateChange();
            });
        }
    }

    /**
     * Aplicar preset de fecha
     */
    applyDatePreset(preset) {
        const now = new Date();
        let startDate, endDate;

        switch (preset) {
            case '7d':
                startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
                endDate = now;
                break;
            case '30d':
                startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
                endDate = now;
                break;
            case '90d':
                startDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
                endDate = now;
                break;
            case '1y':
                startDate = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
                endDate = now;
                break;
            default:
                return;
        }

        // Actualizar inputs
        const startInput = document.querySelector('.fecha-inicio-input');
        const endInput = document.querySelector('.fecha-fin-input');

        if (startInput) startInput.value = this.formatDate(startDate);
        if (endInput) endInput.value = this.formatDate(endDate);

        // Remover clase active de otros botones
        document.querySelectorAll('.preset-btn').forEach(btn => {
            btn.classList.remove('active');
        });

        // Agregar clase active al botón seleccionado
        const activeBtn = document.querySelector(`[data-preset="${preset}"]`);
        if (activeBtn) activeBtn.classList.add('active');

        this.onDateChange();
    }

    /**
     * Configurar listener para clicks en el mapa
     */
    setupMapClickListener() {
        // Este método se integrará con el mapa existente
        // Por ahora, simularemos la funcionalidad
        document.addEventListener('mapPointSelected', (e) => {
            this.updatePointMetadata(e.detail);
        });
    }

    /**
     * Actualizar metadata del punto seleccionado
     */
    updatePointMetadata(pointData) {
        this.selectedPoint = pointData;

        const metadataContent = document.querySelector('#metadata-content');
        if (!metadataContent) return;

        const placeholder = metadataContent.querySelector('.metadata-placeholder');
        const pointInfo = metadataContent.querySelector('.point-info');

        if (pointData) {
            // Ocultar placeholder y mostrar información
            if (placeholder) placeholder.style.display = 'none';
            if (pointInfo) {
                pointInfo.style.display = 'block';
                this.renderPointInfo(pointData);
            }

            // Cambiar automáticamente al tab de metadata
            this.switchTab('metadata');
        } else {
            // Mostrar placeholder
            if (placeholder) placeholder.style.display = 'block';
            if (pointInfo) pointInfo.style.display = 'none';
        }
    }

    /**
     * Renderizar información del punto
     */
    renderPointInfo(pointData) {
        // Actualizar coordenadas
        const latValue = document.querySelector('.coord-lat .coord-value');
        const lonValue = document.querySelector('.coord-lon .coord-value');

        if (latValue) latValue.textContent = pointData.lat?.toFixed(4) || 'N/A';
        if (lonValue) lonValue.textContent = pointData.lon?.toFixed(4) || 'N/A';

        // Actualizar datos de variables
        const dataContainer = document.querySelector('.point-data');
        if (dataContainer && pointData.variables) {
            dataContainer.innerHTML = '';

            Object.entries(pointData.variables).forEach(([key, value]) => {
                const dataItem = document.createElement('div');
                dataItem.className = 'data-item';
                
                dataItem.innerHTML = `
                    <span class="data-label">${this.getVariableLabel(key)}</span>
                    <span class="data-value">
                        ${value.value || 'N/A'}
                        <span class="data-unit">${value.unit || ''}</span>
                    </span>
                `;
                
                dataContainer.appendChild(dataItem);
            });
        }
    }

    /**
     * Obtener etiqueta legible para variable
     */
    getVariableLabel(variableKey) {
        const labels = {
            'sst': 'Temp. Superficial',
            'chlorophyll': 'Clorofila',
            'currents': 'Corrientes',
            'wind': 'Viento',
            'waves': 'Oleaje'
        };
        return labels[variableKey] || variableKey;
    }

    /**
     * Formatear fecha para input
     */
    formatDate(date) {
        return date.toISOString().split('T')[0];
    }

    /**
     * Callback para cambio de región
     */
    onRegionChange(selectedRegions) {
        // Emitir evento personalizado para que otros componentes puedan escuchar
        document.dispatchEvent(new CustomEvent('regionFilterChange', {
            detail: { regions: selectedRegions }
        }));
    }

    /**
     * Callback para cambio de fecha
     */
    onDateChange() {
        const startDate = document.querySelector('.fecha-inicio-input')?.value;
        const endDate = document.querySelector('.fecha-fin-input')?.value;

        document.dispatchEvent(new CustomEvent('dateFilterChange', {
            detail: { startDate, endDate }
        }));
    }

    /**
     * Método público para simular selección de punto (para testing)
     */
    simulatePointSelection(lat, lon) {
        const mockData = {
            lat: lat,
            lon: lon,
            variables: {
                sst: { value: 18.5, unit: '°C' },
                chlorophyll: { value: 2.3, unit: 'mg/m³' },
                currents: { value: 0.8, unit: 'm/s' }
            }
        };

        this.updatePointMetadata(mockData);
    }
}

// Inicializar cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', () => {
    window.mapFiltersManager = new MapFiltersManager();
});

// Exportar para uso en otros módulos
if (typeof module !== 'undefined' && module.exports) {
    module.exports = MapFiltersManager;
}

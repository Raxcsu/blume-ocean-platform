// =============================================================================
// SIDEBAR MANAGER - Manejo dinámico del sidebar
// =============================================================================
export class SidebarManager {
    constructor(eventBus) {
        this.eventBus = eventBus;
        this.container = null;
        this.currentVariable = null;
        this.widgets = new Map();
        this.widgetTemplates = new Map();
        
        this.initializeTemplates();
    }

    initialize(containerId = 'dynamic-sidebar-content') {
        this.container = document.getElementById(containerId);
        if (!this.container) {
            console.error('Sidebar container not found:', containerId);
            return false;
        }

        this.setupEventListeners();
        return true;
    }

    initializeTemplates() {
        // Widget template para información de variable
        this.widgetTemplates.set('info', (variable) => `
            <div class="widget variable-info-widget">
                <div class="widget-header">
                    <i class="fas fa-info-circle"></i>
                    <h3>${variable.label}</h3>
                </div>
                <div class="widget-content">
                    <div class="variable-meta">
                        <div class="meta-item">
                            <span class="meta-label">Unidades:</span>
                            <span class="meta-value">${variable.units}</span>
                        </div>
                        <div class="meta-item">
                            <span class="meta-label">Tipo:</span>
                            <span class="meta-value">${this.formatType(variable.type)}</span>
                        </div>
                        ${variable.timeline ? `
                        <div class="meta-item">
                            <span class="meta-label">Frecuencia:</span>
                            <span class="meta-value">${this.formatFrequency(variable.timeline.frequency)}</span>
                        </div>
                        ` : ''}
                    </div>
                </div>
            </div>
        `);

        // Widget template para controles de la variable
        this.widgetTemplates.set('controls', (variable) => {
            if (!variable.sidebar || !Array.isArray(variable.sidebar)) {
                return '';
            }

            let controlsHTML = '';
            variable.sidebar.forEach(control => {
                controlsHTML += this.renderControl(control, variable);
            });

            return `
                <div class="widget controls-widget">
                    <div class="widget-header">
                        <i class="fas fa-sliders-h"></i>
                        <h3>Controles</h3>
                    </div>
                    <div class="widget-content">
                        ${controlsHTML}
                    </div>
                </div>
            `;
        });

        // Widget template para control temporal
        this.widgetTemplates.set('timeline', (variable) => {
            if (!variable.timeline || !variable.timeline.enabled) {
                return '';
            }

            return `
                <div class="widget timeline-widget">
                    <div class="widget-header">
                        <i class="fas fa-clock"></i>
                        <h3>Control Temporal</h3>
                    </div>
                    <div class="widget-content">
                        <div class="timeline-controls">
                            <div class="date-selector">
                                <label for="date-${variable.label}">Fecha:</label>
                                <input type="date" id="date-${this.sanitizeId(variable.label)}" 
                                       class="date-input" value="${this.getCurrentDate()}">
                            </div>
                            ${variable.timeline.frequency === 'monthly' ? `
                            <div class="month-nav">
                                <button class="btn-nav" id="prev-month-${this.sanitizeId(variable.label)}">
                                    <i class="fas fa-chevron-left"></i> Mes anterior
                                </button>
                                <button class="btn-nav" id="next-month-${this.sanitizeId(variable.label)}">
                                    Mes siguiente <i class="fas fa-chevron-right"></i>
                                </button>
                            </div>
                            ` : ''}
                        </div>
                    </div>
                </div>
            `;
        });

        // Widget template para estadísticas
        this.widgetTemplates.set('statistics', (variable) => `
            <div class="widget statistics-widget">
                <div class="widget-header">
                    <i class="fas fa-chart-bar"></i>
                    <h3>Estadísticas</h3>
                </div>
                <div class="widget-content">
                    <div class="stats-grid">
                        <div class="stat-item">
                            <span class="stat-label">Promedio:</span>
                            <span class="stat-value" id="avg-${this.sanitizeId(variable.label)}">--</span>
                        </div>
                        <div class="stat-item">
                            <span class="stat-label">Máximo:</span>
                            <span class="stat-value" id="max-${this.sanitizeId(variable.label)}">--</span>
                        </div>
                        <div class="stat-item">
                            <span class="stat-label">Mínimo:</span>
                            <span class="stat-value" id="min-${this.sanitizeId(variable.label)}">--</span>
                        </div>
                    </div>
                    <div class="loading-placeholder" id="stats-loading-${this.sanitizeId(variable.label)}">
                        Cargando estadísticas...
                    </div>
                </div>
            </div>
        `);

        // Widget template para exportar datos
        this.widgetTemplates.set('export', (variable) => `
            <div class="widget export-widget">
                <div class="widget-header">
                    <i class="fas fa-download"></i>
                    <h3>Exportar Datos</h3>
                </div>
                <div class="widget-content">
                    <div class="export-options">
                        <div class="format-selector">
                            <label>Formato:</label>
                            <select id="format-${this.sanitizeId(variable.label)}" class="format-select">
                                <option value="csv">CSV</option>
                                <option value="geojson">GeoJSON</option>
                                <option value="netcdf">NetCDF</option>
                            </select>
                        </div>
                        <div class="region-selector">
                            <label>Región:</label>
                            <select id="region-${this.sanitizeId(variable.label)}" class="region-select">
                                <option value="visible">Área visible</option>
                                <option value="peru">Perú completo</option>
                                <option value="custom">Área personalizada</option>
                            </select>
                        </div>
                    </div>
                    <button class="btn-export" id="export-${this.sanitizeId(variable.label)}">
                        <i class="fas fa-download"></i>
                        Exportar Datos
                    </button>
                </div>
            </div>
        `);
    }

    renderControl(control, variable) {
        const id = `${control.id || control.type}-${this.sanitizeId(variable.label)}`;
        
        switch (control.type) {
            case 'range':
                return `
                    <div class="control-group range-control">
                        <label for="${id}">${control.label}:</label>
                        <div class="range-wrapper">
                            <input type="range" id="${id}" class="range-input"
                                   min="${control.min}" max="${control.max}" 
                                   step="${control.step}" value="${control.def || control.min}">
                            <span class="range-value" id="${id}-value">${control.def || control.min}</span>
                        </div>
                        <div class="range-limits">
                            <span>${control.min}</span>
                            <span>${control.max}</span>
                        </div>
                    </div>
                `;

            case 'select':
                let optionsHTML = '';
                control.options.forEach(option => {
                    const selected = option === control.def ? 'selected' : '';
                    optionsHTML += `<option value="${option}" ${selected}>${option}</option>`;
                });
                
                return `
                    <div class="control-group select-control">
                        <label for="${id}">${control.label}:</label>
                        <select id="${id}" class="select-input">
                            ${optionsHTML}
                        </select>
                    </div>
                `;

            case 'checkbox':
                const checked = control.def ? 'checked' : '';
                return `
                    <div class="control-group checkbox-control">
                        <label class="checkbox-label">
                            <input type="checkbox" id="${id}" class="checkbox-input" ${checked}>
                            <span class="checkbox-text">${control.label}</span>
                        </label>
                    </div>
                `;

            default:
                return '';
        }
    }

    renderVariableControls(variable) {
        if (!this.container) return;

        this.currentVariable = variable;

        // Generate sidebar content
        let sidebarHTML = `
            <div class="variable-header">
                <div class="variable-title">
                    <h2>${variable.label}</h2>
                </div>
                <div class="variable-status">
                    <span class="status-indicator active"></span>
                    <span class="status-text">Activo</span>
                </div>
            </div>
            <div class="widgets-container">
        `;

        // Add widgets in order
        const widgetOrder = ['info', 'controls', 'timeline', 'statistics', 'export'];
        widgetOrder.forEach(widgetType => {
            const template = this.widgetTemplates.get(widgetType);
            if (template) {
                const widgetHTML = template(variable);
                if (widgetHTML.trim()) {
                    sidebarHTML += widgetHTML;
                }
            }
        });

        sidebarHTML += '</div>';

        this.container.innerHTML = sidebarHTML;
        
        // Initialize widget functionality
        this.initializeWidgetEvents(variable);
        
        // Emit event
        this.eventBus.emit('sidebar:rendered', variable);
    }

    initializeWidgetEvents(variable) {
        const variableId = this.sanitizeId(variable.label);

        // Range controls
        this.container.querySelectorAll('.range-input').forEach(input => {
            const valueSpan = this.container.querySelector(`#${input.id}-value`);
            
            input.addEventListener('input', (e) => {
                if (valueSpan) {
                    valueSpan.textContent = e.target.value;
                }
                this.handleControlChange(input.id, e.target.value, variable);
            });
        });

        // Select controls
        this.container.querySelectorAll('.select-input').forEach(select => {
            select.addEventListener('change', (e) => {
                this.handleControlChange(select.id, e.target.value, variable);
            });
        });

        // Checkbox controls
        this.container.querySelectorAll('.checkbox-input').forEach(checkbox => {
            checkbox.addEventListener('change', (e) => {
                this.handleControlChange(checkbox.id, e.target.checked, variable);
            });
        });

        // Date control
        const dateInput = this.container.querySelector(`#date-${variableId}`);
        if (dateInput) {
            dateInput.addEventListener('change', (e) => {
                this.handleTimeChange(new Date(e.target.value), variable);
            });
        }

        // Month navigation
        const prevBtn = this.container.querySelector(`#prev-month-${variableId}`);
        const nextBtn = this.container.querySelector(`#next-month-${variableId}`);
        
        if (prevBtn) {
            prevBtn.addEventListener('click', () => {
                this.navigateMonth(-1, variable);
            });
        }
        
        if (nextBtn) {
            nextBtn.addEventListener('click', () => {
                this.navigateMonth(1, variable);
            });
        }

        // Export button
        const exportBtn = this.container.querySelector(`#export-${variableId}`);
        if (exportBtn) {
            exportBtn.addEventListener('click', () => {
                this.handleExport(variable);
            });
        }
    }

    handleControlChange(controlId, value, variable) {
        console.log(`🎛️ Control change: ${controlId} = ${value}`);
        
        // Buscar la configuración del control en la variable
        const control = variable.sidebar?.find(ctrl => {
            const id = `${ctrl.id || ctrl.type}-${this.sanitizeId(variable.label)}`;
            return id === controlId;
        });
        
        if (!control) {
            console.warn(`Control ${controlId} not found in variable config`);
            return;
        }
        
        // Obtener el ID de la variable correctamente (chlorophyll, currents, etc.)
        const variableId = this.getVariableId(variable);
        
        // Determinar la propiedad de capa a modificar
        let layerProperty = control.mapboxProp || control.id;
        let layerValue = value;
        
        // Conversiones de tipo según el control
        if (control.type === 'range') {
            layerValue = parseFloat(value);
        } else if (control.type === 'checkbox') {
            // Para checkbox de visibilidad, manejar separately
            if (control.id && control.id.includes('visible')) {
                this.eventBus.emit('layer:visibility-change', {
                    variableId: variableId,
                    visible: value,
                    control: control
                });
                return;
            }
            layerValue = value; // boolean
        }
        
        // Emitir evento de cambio de estilo
        this.eventBus.emit('layer:style-change', {
            variableId: variableId,
            property: layerProperty,
            value: layerValue,
            control: control
        });
        
        console.log(`📊 Updated ${variableId}: ${layerProperty} = ${layerValue}`);
    }

    getVariableId(variable) {
        // Mapear el label de la variable a su ID real
        if (variable.label === 'Clorofila-a') return 'chlorophyll';
        if (variable.label === 'Corrientes Marinas') return 'currents';
        if (variable.label === 'Temperatura del Mar (SST)') return 'sst';
        
        // Fallback: sanitizar el label
        return this.sanitizeId(variable.label);
    }

    handleTimeChange(date, variable) {
        this.eventBus.emit('layer:time-change', {
            variableId: variable.label,
            time: date,
            variable
        });
    }

    navigateMonth(direction, variable) {
        const dateInput = this.container.querySelector(`#date-${this.sanitizeId(variable.label)}`);
        if (!dateInput) return;

        const currentDate = new Date(dateInput.value);
        currentDate.setMonth(currentDate.getMonth() + direction);
        
        dateInput.valueAsDate = currentDate;
        this.handleTimeChange(currentDate, variable);
    }

    handleExport(variable) {
        const variableId = this.sanitizeId(variable.label);
        const formatSelect = this.container.querySelector(`#format-${variableId}`);
        const regionSelect = this.container.querySelector(`#region-${variableId}`);
        
        const format = formatSelect ? formatSelect.value : 'csv';
        const region = regionSelect ? regionSelect.value : 'visible';
        
        this.eventBus.emit('data:export', {
            variableId: variable.label,
            format,
            region,
            variable
        });
    }

    setupEventListeners() {
        this.eventBus.on('variable:change', (variable) => {
            this.renderVariableControls(variable);
        });

        this.eventBus.on('statistics:updated', (data) => {
            this.updateStatistics(data);
        });
    }

    updateStatistics(data) {
        if (!this.currentVariable) return;
        
        const variableId = this.sanitizeId(this.currentVariable.label);
        const avgElement = this.container.querySelector(`#avg-${variableId}`);
        const maxElement = this.container.querySelector(`#max-${variableId}`);
        const minElement = this.container.querySelector(`#min-${variableId}`);
        const loadingElement = this.container.querySelector(`#stats-loading-${variableId}`);

        if (avgElement) avgElement.textContent = data.average?.toFixed(2) || '--';
        if (maxElement) maxElement.textContent = data.maximum?.toFixed(2) || '--';
        if (minElement) minElement.textContent = data.minimum?.toFixed(2) || '--';
        if (loadingElement) loadingElement.style.display = 'none';
    }

    // Utility methods
    formatType(type) {
        const typeMap = {
            'raster': 'Ráster',
            'rasterarray': 'Ráster Científico',
            'vector': 'Vector',
            'arrowField': 'Campo de Flechas'
        };
        return typeMap[type] || type;
    }

    formatFrequency(frequency) {
        const freqMap = {
            'daily': 'Diaria',
            'weekly': 'Semanal',
            'monthly': 'Mensual',
            'yearly': 'Anual'
        };
        return freqMap[frequency] || frequency;
    }

    sanitizeId(str) {
        return str.toLowerCase().replace(/[^a-z0-9]/g, '-');
    }

    getCurrentDate() {
        return new Date().toISOString().split('T')[0];
    }

    // Public methods
    getCurrentVariable() {
        return this.currentVariable;
    }

    clear() {
        if (this.container) {
            this.container.innerHTML = '';
        }
        this.currentVariable = null;
    }

    destroy() {
        this.clear();
        this.widgets.clear();
        this.widgetTemplates.clear();
        this.container = null;
    }
}

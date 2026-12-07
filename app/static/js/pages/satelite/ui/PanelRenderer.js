// =============================================================================
// PANEL RENDERER - Renderizado dinámico de paneles de información
// =============================================================================
export class PanelRenderer {
    constructor(eventBus) {
        this.eventBus = eventBus;
        this.panels = new Map();
        this.templates = new Map();
        
        this.initializeTemplates();
        this.setupEventListeners();
    }

    initializeTemplates() {
        // Template para panel de información de punto
        this.templates.set('point-info', (data) => `
            <div class="info-panel point-info">
                <div class="panel-header">
                    <h3>Información del Punto</h3>
                    <button class="panel-close" data-panel="point-info">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="panel-content">
                    <div class="coordinates">
                        <div class="coord-item">
                            <span class="coord-label">Latitud:</span>
                            <span class="coord-value">${data.lat?.toFixed(4) || '--'}</span>
                        </div>
                        <div class="coord-item">
                            <span class="coord-label">Longitud:</span>
                            <span class="coord-value">${data.lng?.toFixed(4) || '--'}</span>
                        </div>
                    </div>
                    ${data.values ? this.renderDataValues(data.values) : ''}
                    ${data.timeSeries ? this.renderTimeSeries(data.timeSeries) : ''}
                </div>
            </div>
        `);

        // Template para panel de estadísticas regionales
        this.templates.set('region-stats', (data) => `
            <div class="info-panel region-stats">
                <div class="panel-header">
                    <h3>Estadísticas Regionales</h3>
                    <button class="panel-close" data-panel="region-stats">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="panel-content">
                    <div class="stats-summary">
                        <div class="stat-card">
                            <div class="stat-icon">
                                <i class="fas fa-calculator"></i>
                            </div>
                            <div class="stat-info">
                                <span class="stat-label">Promedio</span>
                                <span class="stat-value">${data.mean?.toFixed(2) || '--'}</span>
                            </div>
                        </div>
                        <div class="stat-card">
                            <div class="stat-icon">
                                <i class="fas fa-arrow-up"></i>
                            </div>
                            <div class="stat-info">
                                <span class="stat-label">Máximo</span>
                                <span class="stat-value">${data.max?.toFixed(2) || '--'}</span>
                            </div>
                        </div>
                        <div class="stat-card">
                            <div class="stat-icon">
                                <i class="fas fa-arrow-down"></i>
                            </div>
                            <div class="stat-info">
                                <span class="stat-label">Mínimo</span>
                                <span class="stat-value">${data.min?.toFixed(2) || '--'}</span>
                            </div>
                        </div>
                        <div class="stat-card">
                            <div class="stat-icon">
                                <i class="fas fa-chart-line"></i>
                            </div>
                            <div class="stat-info">
                                <span class="stat-label">Desv. Std</span>
                                <span class="stat-value">${data.std?.toFixed(2) || '--'}</span>
                            </div>
                        </div>
                    </div>
                    ${data.histogram ? this.renderHistogram(data.histogram) : ''}
                </div>
            </div>
        `);

        // Template para panel de análisis temporal
        this.templates.set('temporal-analysis', (data) => `
            <div class="info-panel temporal-analysis">
                <div class="panel-header">
                    <h3>Análisis Temporal</h3>
                    <button class="panel-close" data-panel="temporal-analysis">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="panel-content">
                    <div class="time-controls">
                        <div class="period-selector">
                            <label>Período:</label>
                            <select class="period-select">
                                <option value="week">Última semana</option>
                                <option value="month" selected>Último mes</option>
                                <option value="quarter">Último trimestre</option>
                                <option value="year">Último año</option>
                            </select>
                        </div>
                    </div>
                    <div class="chart-container">
                        <canvas id="temporal-chart"></canvas>
                    </div>
                    ${data.trends ? this.renderTrends(data.trends) : ''}
                </div>
            </div>
        `);

        // Template para panel de comparación
        this.templates.set('comparison', (data) => `
            <div class="info-panel comparison">
                <div class="panel-header">
                    <h3>Comparación de Variables</h3>
                    <button class="panel-close" data-panel="comparison">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="panel-content">
                    <div class="comparison-controls">
                        <div class="variable-selectors">
                            <div class="selector-group">
                                <label>Variable 1:</label>
                                <select class="variable-select" data-variable="1">
                                    ${this.renderVariableOptions(data.variables)}
                                </select>
                            </div>
                            <div class="selector-group">
                                <label>Variable 2:</label>
                                <select class="variable-select" data-variable="2">
                                    ${this.renderVariableOptions(data.variables)}
                                </select>
                            </div>
                        </div>
                    </div>
                    <div class="comparison-chart">
                        <canvas id="comparison-chart"></canvas>
                    </div>
                    ${data.correlation ? this.renderCorrelation(data.correlation) : ''}
                </div>
            </div>
        `);
    }

    renderDataValues(values) {
        let html = '<div class="data-values">';
        
        Object.entries(values).forEach(([key, value]) => {
            const label = this.formatVariableLabel(key);
            const formattedValue = this.formatValue(value);
            
            html += `
                <div class="data-item">
                    <span class="data-label">${label}:</span>
                    <span class="data-value">${formattedValue}</span>
                </div>
            `;
        });
        
        html += '</div>';
        return html;
    }

    renderTimeSeries(timeSeriesData) {
        return `
            <div class="time-series">
                <h4>Serie Temporal</h4>
                <div class="chart-container">
                    <canvas id="point-timeseries-chart"></canvas>
                </div>
                <div class="time-series-controls">
                    <button class="btn-chart" data-action="download-chart">
                        <i class="fas fa-download"></i>
                        Descargar Gráfico
                    </button>
                </div>
            </div>
        `;
    }

    renderHistogram(histogramData) {
        return `
            <div class="histogram-section">
                <h4>Distribución de Valores</h4>
                <div class="chart-container">
                    <canvas id="histogram-chart"></canvas>
                </div>
            </div>
        `;
    }

    renderTrends(trendsData) {
        return `
            <div class="trends-section">
                <h4>Tendencias Detectadas</h4>
                <div class="trends-list">
                    ${trendsData.map(trend => `
                        <div class="trend-item">
                            <div class="trend-icon">
                                <i class="fas fa-${trend.direction === 'up' ? 'arrow-up' : 
                                    trend.direction === 'down' ? 'arrow-down' : 'minus'}"></i>
                            </div>
                            <div class="trend-info">
                                <span class="trend-label">${trend.label}</span>
                                <span class="trend-value">${trend.value}</span>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    }

    renderVariableOptions(variables) {
        return Object.entries(variables).map(([id, variable]) => 
            `<option value="${id}">${variable.label}</option>`
        ).join('');
    }

    renderCorrelation(correlationData) {
        return `
            <div class="correlation-section">
                <h4>Análisis de Correlación</h4>
                <div class="correlation-stats">
                    <div class="correlation-value">
                        <span class="correlation-label">Coeficiente:</span>
                        <span class="correlation-number ${this.getCorrelationClass(correlationData.coefficient)}">
                            ${correlationData.coefficient?.toFixed(3) || '--'}
                        </span>
                    </div>
                    <div class="correlation-interpretation">
                        ${this.interpretCorrelation(correlationData.coefficient)}
                    </div>
                </div>
            </div>
        `;
    }

    showPanel(panelType, data, options = {}) {
        const template = this.templates.get(panelType);
        if (!template) {
            console.error('Panel template not found:', panelType);
            return null;
        }

        // Create panel element
        const panelHTML = template(data);
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = panelHTML;
        const panelElement = tempDiv.firstElementChild;

        // Set positioning
        this.positionPanel(panelElement, options.position);

        // Add to DOM
        const container = options.container || document.body;
        container.appendChild(panelElement);

        // Store reference
        this.panels.set(panelType, panelElement);

        // Setup panel events
        this.setupPanelEvents(panelElement, panelType);

        // Initialize charts if needed
        this.initializePanelCharts(panelElement, panelType, data);

        // Emit event
        this.eventBus.emit('panel:shown', { type: panelType, element: panelElement, data });

        return panelElement;
    }

    positionPanel(panel, position = {}) {
        const defaultPosition = {
            top: '20px',
            right: '20px',
            maxWidth: '400px',
            maxHeight: '80vh'
        };

        const finalPosition = { ...defaultPosition, ...position };

        Object.entries(finalPosition).forEach(([prop, value]) => {
            panel.style[prop] = value;
        });

        panel.style.position = 'fixed';
        panel.style.zIndex = '1000';
    }

    setupPanelEvents(panel, panelType) {
        // Close button
        const closeButton = panel.querySelector('.panel-close');
        if (closeButton) {
            closeButton.addEventListener('click', () => {
                this.hidePanel(panelType);
            });
        }

        // Chart download buttons
        const downloadButtons = panel.querySelectorAll('[data-action="download-chart"]');
        downloadButtons.forEach(button => {
            button.addEventListener('click', (e) => {
                this.downloadChart(e.target.closest('.chart-container'));
            });
        });

        // Variable selectors (for comparison panel)
        const variableSelects = panel.querySelectorAll('.variable-select');
        variableSelects.forEach(select => {
            select.addEventListener('change', () => {
                this.updateComparison(panelType);
            });
        });

        // Period selector (for temporal analysis)
        const periodSelect = panel.querySelector('.period-select');
        if (periodSelect) {
            periodSelect.addEventListener('change', () => {
                this.updateTemporalAnalysis(panelType, periodSelect.value);
            });
        }
    }

    setupEventListeners() {
        this.eventBus.on('map:point-clicked', (data) => {
            this.showPointInfo(data);
        });

        this.eventBus.on('map:region-selected', (data) => {
            this.showRegionStats(data);
        });

        this.eventBus.on('analysis:temporal-requested', (data) => {
            this.showTemporalAnalysis(data);
        });

        this.eventBus.on('analysis:comparison-requested', (data) => {
            this.showComparison(data);
        });
    }

    // Convenience methods
    showPointInfo(data) {
        return this.showPanel('point-info', data, {
            position: { top: '80px', right: '20px' }
        });
    }

    showRegionStats(data) {
        return this.showPanel('region-stats', data, {
            position: { top: '20px', left: '20px' }
        });
    }

    showTemporalAnalysis(data) {
        return this.showPanel('temporal-analysis', data, {
            position: { bottom: '20px', right: '20px', maxWidth: '500px' }
        });
    }

    showComparison(data) {
        return this.showPanel('comparison', data, {
            position: { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' }
        });
    }

    hidePanel(panelType) {
        const panel = this.panels.get(panelType);
        if (panel) {
            panel.classList.add('hiding');
            
            setTimeout(() => {
                if (panel.parentNode) {
                    panel.parentNode.removeChild(panel);
                }
                this.panels.delete(panelType);
                this.eventBus.emit('panel:hidden', { type: panelType });
            }, 300);
        }
    }

    hideAllPanels() {
        this.panels.forEach((panel, type) => {
            this.hidePanel(type);
        });
    }

    // Utility methods
    formatVariableLabel(key) {
        const labelMap = {
            'sst': 'Temperatura',
            'chlorophyll': 'Clorofila-a',
            'currents': 'Corrientes',
            'salinity': 'Salinidad'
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

    getCorrelationClass(coefficient) {
        const abs = Math.abs(coefficient);
        if (abs > 0.7) return 'correlation-strong';
        if (abs > 0.3) return 'correlation-moderate';
        return 'correlation-weak';
    }

    interpretCorrelation(coefficient) {
        const abs = Math.abs(coefficient);
        const direction = coefficient > 0 ? 'positiva' : 'negativa';
        
        if (abs > 0.7) {
            return `Correlación ${direction} fuerte`;
        } else if (abs > 0.3) {
            return `Correlación ${direction} moderada`;
        } else {
            return `Correlación ${direction} débil`;
        }
    }

    // Chart initialization (placeholder for chart library integration)
    initializePanelCharts(panel, panelType, data) {
        const chartCanvases = panel.querySelectorAll('canvas');
        
        chartCanvases.forEach(canvas => {
            // Placeholder for chart initialization
            // This would integrate with Chart.js, D3, or other charting library
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#e5e7eb';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = '#374151';
            ctx.font = '14px Arial';
            ctx.textAlign = 'center';
            ctx.fillText('Gráfico se cargará aquí', canvas.width / 2, canvas.height / 2);
        });
    }

    downloadChart(chartContainer) {
        const canvas = chartContainer.querySelector('canvas');
        if (canvas) {
            const link = document.createElement('a');
            link.download = `chart-${Date.now()}.png`;
            link.href = canvas.toDataURL();
            link.click();
        }
    }

    updateComparison(panelType) {
        // Update comparison panel with new variable selection
        this.eventBus.emit('analysis:comparison-update', { panelType });
    }

    updateTemporalAnalysis(panelType, period) {
        // Update temporal analysis with new period
        this.eventBus.emit('analysis:temporal-update', { panelType, period });
    }

    // Public methods
    getPanels() {
        return new Map(this.panels);
    }

    hasPanel(panelType) {
        return this.panels.has(panelType);
    }

    getPanelCount() {
        return this.panels.size;
    }

    // Cleanup
    destroy() {
        this.hideAllPanels();
        this.panels.clear();
        this.templates.clear();
    }
}

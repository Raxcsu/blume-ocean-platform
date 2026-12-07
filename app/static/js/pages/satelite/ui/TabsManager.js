// =============================================================================
// TABS MANAGER - Manejo de pestañas de variables
// =============================================================================
export class TabsManager {
    constructor(eventBus) {
        this.eventBus = eventBus;
        this.container = null;
        this.activeTab = null;
        this.tabs = new Map();
    }

    initialize(variables, variableOrder = null, containerId = 'layer-tabs') {
        this.container = document.getElementById(containerId);
        if (!this.container) {
            console.error('Tabs container not found:', containerId);
            return false;
        }

        this.renderTabs(variables, variableOrder);
        this.setupEventListeners();
        return true;
    }

    renderTabs(variables, variableOrder = null) {
        let tabsHTML = '';
        
        // Use provided order or default to object keys
        const order = variableOrder || Object.keys(variables);
        
        order.forEach(variableId => {
            const variable = variables[variableId];
            if (!variable) return;

            const tabButton = this.createTabButton(variableId, variable);
            tabsHTML += tabButton;
            this.tabs.set(variableId, variable);
        });

        this.container.innerHTML = tabsHTML;
        
        // Set first tab as active if none selected
        if (!this.activeTab && order.length > 0) {
            this.setActiveTab(order[0]);
        }
    }

    createTabButton(variableId, variable) {
        const icon = this.getVariableIcon(variableId, variable);
        const isActive = this.activeTab === variableId ? 'active' : '';
        
        return `
            <button class="tab-button ${isActive}" 
                    data-variable="${variableId}" 
                    title="${variable.label} - ${variable.units}">
                <div class="tab-icon">
                    <i class="${icon}"></i>
                </div>
                <div class="tab-content">
                    <span class="tab-label">${variable.label}</span>
                    <span class="tab-units">${variable.units}</span>
                </div>
                <div class="tab-indicator"></div>
            </button>
        `;
    }

    getVariableIcon(variableId, variable) {
        const iconMap = {
            'sst': 'fas fa-thermometer-half',
            'temperature': 'fas fa-thermometer-half',
            'chlorophyll': 'fas fa-leaf',
            'chl': 'fas fa-leaf',
            'currents': 'fas fa-water',
            'current': 'fas fa-water',
            'salinity': 'fas fa-tint',
            'wind': 'fas fa-wind',
            'waves': 'fas fa-wave-square'
        };

        // Try to match by variable ID first
        let icon = iconMap[variableId];
        
        // If not found, try to match by label keywords
        if (!icon) {
            const label = variable.label.toLowerCase();
            for (const [key, iconClass] of Object.entries(iconMap)) {
                if (label.includes(key)) {
                    icon = iconClass;
                    break;
                }
            }
        }

        return icon || 'fas fa-layer-group';
    }

    setActiveTab(variableId) {
        if (!this.tabs.has(variableId)) {
            console.warn('Variable not found in tabs:', variableId);
            return;
        }

        // Update UI
        this.container.querySelectorAll('.tab-button').forEach(button => {
            const isActive = button.dataset.variable === variableId;
            button.classList.toggle('active', isActive);
        });

        // Update state
        const previousTab = this.activeTab;
        this.activeTab = variableId;

        // Emit events
        this.eventBus.emit('tab:changed', {
            previous: previousTab,
            current: variableId,
            variable: this.tabs.get(variableId)
        });

        this.eventBus.emit('variable:switch', variableId);
    }

    setActiveTabSilent(variableId) {
        if (!this.container || !variableId) {
            console.warn('TabsManager: Invalid parameters for setActiveTabSilent');
            return;
        }

        // Update UI only (no events)
        this.container.querySelectorAll('.tab-button').forEach(button => {
            const isActive = button.dataset.variable === variableId;
            button.classList.toggle('active', isActive);
        });

        // Update state only
        this.activeTab = variableId;
        console.log(`🔇 Tab updated silently to: ${variableId}`);
    }

    setupEventListeners() {
        if (!this.container) return;

        // Tab click events
        this.container.addEventListener('click', (e) => {
            const tabButton = e.target.closest('.tab-button');
            if (tabButton) {
                const variableId = tabButton.dataset.variable;
                if (variableId && variableId !== this.activeTab) {
                    this.setActiveTab(variableId);
                }
            }
        });

        // Keyboard navigation
        this.container.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                this.navigateWithKeyboard(e.key === 'ArrowRight' ? 1 : -1);
                e.preventDefault();
            } else if (e.key === 'Enter' || e.key === ' ') {
                const focusedTab = document.activeElement;
                if (focusedTab && focusedTab.classList.contains('tab-button')) {
                    const variableId = focusedTab.dataset.variable;
                    if (variableId) {
                        this.setActiveTab(variableId);
                        e.preventDefault();
                    }
                }
            }
        });

        // Make tabs focusable
        this.container.querySelectorAll('.tab-button').forEach(button => {
            button.setAttribute('tabindex', '0');
            button.setAttribute('role', 'tab');
        });

        this.container.setAttribute('role', 'tablist');
    }

    navigateWithKeyboard(direction = 1) {
        const tabButtons = Array.from(this.container.querySelectorAll('.tab-button'));
        const currentIndex = tabButtons.findIndex(button => 
            button.dataset.variable === this.activeTab
        );

        if (currentIndex === -1) return;

        let newIndex = currentIndex + direction;
        
        // Wrap around
        if (newIndex < 0) {
            newIndex = tabButtons.length - 1;
        } else if (newIndex >= tabButtons.length) {
            newIndex = 0;
        }

        const newTab = tabButtons[newIndex];
        if (newTab) {
            const variableId = newTab.dataset.variable;
            this.setActiveTab(variableId);
            newTab.focus();
        }
    }

    addTab(variableId, variable, position = -1) {
        if (this.tabs.has(variableId)) {
            console.warn('Tab already exists:', variableId);
            return;
        }

        this.tabs.set(variableId, variable);
        
        const tabButton = this.createTabButton(variableId, variable);
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = tabButton;
        const newTabElement = tempDiv.firstElementChild;

        if (position >= 0 && position < this.container.children.length) {
            this.container.insertBefore(newTabElement, this.container.children[position]);
        } else {
            this.container.appendChild(newTabElement);
        }

        // Make the new tab focusable
        newTabElement.setAttribute('tabindex', '0');
        newTabElement.setAttribute('role', 'tab');

        this.eventBus.emit('tab:added', { variableId, variable });
    }

    removeTab(variableId) {
        if (!this.tabs.has(variableId)) {
            console.warn('Tab not found:', variableId);
            return;
        }

        // Remove from UI
        const tabButton = this.container.querySelector(`[data-variable="${variableId}"]`);
        if (tabButton) {
            tabButton.remove();
        }

        // Update state
        this.tabs.delete(variableId);

        // If this was the active tab, switch to first available
        if (this.activeTab === variableId) {
            const remainingTabs = Array.from(this.tabs.keys());
            if (remainingTabs.length > 0) {
                this.setActiveTab(remainingTabs[0]);
            } else {
                this.activeTab = null;
            }
        }

        this.eventBus.emit('tab:removed', variableId);
    }

    updateTab(variableId, variable) {
        if (!this.tabs.has(variableId)) {
            console.warn('Tab not found for update:', variableId);
            return;
        }

        this.tabs.set(variableId, variable);
        
        // Update UI
        const tabButton = this.container.querySelector(`[data-variable="${variableId}"]`);
        if (tabButton) {
            const icon = this.getVariableIcon(variableId, variable);
            const labelElement = tabButton.querySelector('.tab-label');
            const unitsElement = tabButton.querySelector('.tab-units');
            const iconElement = tabButton.querySelector('.tab-icon i');

            if (labelElement) labelElement.textContent = variable.label;
            if (unitsElement) unitsElement.textContent = variable.units;
            if (iconElement) iconElement.className = icon;
            
            tabButton.title = `${variable.label} - ${variable.units}`;
        }

        this.eventBus.emit('tab:updated', { variableId, variable });
    }

    setTabLoading(variableId, loading = true) {
        const tabButton = this.container.querySelector(`[data-variable="${variableId}"]`);
        if (tabButton) {
            tabButton.classList.toggle('loading', loading);
            
            if (loading) {
                tabButton.setAttribute('aria-busy', 'true');
            } else {
                tabButton.removeAttribute('aria-busy');
            }
        }
    }

    setTabError(variableId, hasError = true) {
        const tabButton = this.container.querySelector(`[data-variable="${variableId}"]`);
        if (tabButton) {
            tabButton.classList.toggle('error', hasError);
            
            if (hasError) {
                tabButton.setAttribute('aria-invalid', 'true');
            } else {
                tabButton.removeAttribute('aria-invalid');
            }
        }
    }

    // Public methods
    getActiveTab() {
        return this.activeTab;
    }

    getTabVariable(variableId) {
        return this.tabs.get(variableId);
    }

    getAllTabs() {
        return new Map(this.tabs);
    }

    getTabCount() {
        return this.tabs.size;
    }

    hasTab(variableId) {
        return this.tabs.has(variableId);
    }

    // Cleanup
    destroy() {
        if (this.container) {
            this.container.innerHTML = '';
            this.container.removeAttribute('role');
        }
        
        this.tabs.clear();
        this.activeTab = null;
        this.container = null;
    }
}

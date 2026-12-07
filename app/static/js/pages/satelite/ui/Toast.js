// =============================================================================
// TOAST NOTIFICATIONS - Sistema de notificaciones
// =============================================================================
export class Toast {
    constructor() {
        this.container = null;
        this.toasts = new Map();
        this.maxToasts = 5;
        this.defaultDuration = 4000;
        
        this.init();
    }

    init() {
        // Create toast container if it doesn't exist
        this.container = document.getElementById('toast-container');
        if (!this.container) {
            this.container = document.createElement('div');
            this.container.id = 'toast-container';
            this.container.className = 'toast-container';
            document.body.appendChild(this.container);
        }
    }

    show(message, type = 'info', duration = null, options = {}) {
        const toastId = this.generateId();
        const toastDuration = duration || this.defaultDuration;
        
        const toast = this.createToast(toastId, message, type, options);
        
        // Add to container
        this.container.appendChild(toast);
        this.toasts.set(toastId, toast);
        
        // Trigger entrance animation
        requestAnimationFrame(() => {
            toast.classList.add('show');
        });
        
        // Auto-hide (unless persistent)
        if (!options.persistent && toastDuration > 0) {
            setTimeout(() => {
                this.hide(toastId);
            }, toastDuration);
        }
        
        // Limit number of toasts
        this.limitToasts();
        
        return toastId;
    }

    createToast(id, message, type, options) {
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.dataset.toastId = id;
        
        const icon = this.getTypeIcon(type);
        const showClose = options.showClose !== false;
        
        toast.innerHTML = `
            <div class="toast-content">
                <div class="toast-icon">
                    <i class="${icon}"></i>
                </div>
                <div class="toast-body">
                    <div class="toast-message">${message}</div>
                    ${options.subtitle ? `<div class="toast-subtitle">${options.subtitle}</div>` : ''}
                </div>
                ${showClose ? `
                <button class="toast-close" aria-label="Cerrar notificación">
                    <i class="fas fa-times"></i>
                </button>
                ` : ''}
            </div>
            ${options.progress ? '<div class="toast-progress"><div class="toast-progress-bar"></div></div>' : ''}
        `;
        
        // Add click handlers
        if (showClose) {
            const closeButton = toast.querySelector('.toast-close');
            closeButton.addEventListener('click', () => {
                this.hide(id);
            });
        }
        
        // Click to dismiss (if enabled)
        if (options.clickToDismiss !== false) {
            toast.addEventListener('click', (e) => {
                if (!e.target.closest('.toast-close')) {
                    this.hide(id);
                }
            });
        }
        
        return toast;
    }

    getTypeIcon(type) {
        const iconMap = {
            'success': 'fas fa-check-circle',
            'error': 'fas fa-exclamation-circle',
            'warning': 'fas fa-exclamation-triangle',
            'info': 'fas fa-info-circle',
            'loading': 'fas fa-spinner fa-spin'
        };
        
        return iconMap[type] || iconMap.info;
    }

    hide(toastId) {
        const toast = this.toasts.get(toastId);
        if (!toast) return;
        
        toast.classList.add('hiding');
        
        setTimeout(() => {
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
            this.toasts.delete(toastId);
        }, 300); // Match CSS transition duration
    }

    hideAll() {
        this.toasts.forEach((toast, id) => {
            this.hide(id);
        });
    }

    update(toastId, message, type = null) {
        const toast = this.toasts.get(toastId);
        if (!toast) return;
        
        const messageElement = toast.querySelector('.toast-message');
        if (messageElement) {
            messageElement.textContent = message;
        }
        
        if (type) {
            // Update type class
            toast.className = toast.className.replace(/toast-\w+/, `toast-${type}`);
            
            // Update icon
            const iconElement = toast.querySelector('.toast-icon i');
            if (iconElement) {
                iconElement.className = this.getTypeIcon(type);
            }
        }
    }

    limitToasts() {
        const toastArray = Array.from(this.toasts.entries());
        if (toastArray.length > this.maxToasts) {
            const excessCount = toastArray.length - this.maxToasts;
            for (let i = 0; i < excessCount; i++) {
                const [oldestId] = toastArray[i];
                this.hide(oldestId);
            }
        }
    }

    generateId() {
        return `toast-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    }

    // Convenience methods
    success(message, duration = null, options = {}) {
        return this.show(message, 'success', duration, options);
    }

    error(message, duration = null, options = {}) {
        return this.show(message, 'error', duration || 6000, options); // Longer for errors
    }

    warning(message, duration = null, options = {}) {
        return this.show(message, 'warning', duration || 5000, options);
    }

    info(message, duration = null, options = {}) {
        return this.show(message, 'info', duration, options);
    }

    loading(message, options = {}) {
        return this.show(message, 'loading', 0, { // 0 duration = persistent
            persistent: true,
            showClose: false,
            clickToDismiss: false,
            ...options
        });
    }

    // Configuration
    setMaxToasts(max) {
        this.maxToasts = Math.max(1, max);
        this.limitToasts();
    }

    setDefaultDuration(duration) {
        this.defaultDuration = Math.max(1000, duration);
    }

    // State
    getActiveToasts() {
        return Array.from(this.toasts.keys());
    }

    getToastCount() {
        return this.toasts.size;
    }

    hasActiveToasts() {
        return this.toasts.size > 0;
    }

    // Cleanup
    destroy() {
        this.hideAll();
        
        if (this.container && this.container.parentNode) {
            this.container.parentNode.removeChild(this.container);
        }
        
        this.container = null;
        this.toasts.clear();
    }
}

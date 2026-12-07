class TabManager {
  constructor(allMarkers) { // Recibir como parámetro
    this.tabs = document.querySelectorAll('.tab-btn');
    this.indicator = document.querySelector('.tab-indicator');
    this.activeTab = document.querySelector('.tab-btn.active');
    this.typesFilter = new Set(this.activeTab.dataset.types.split(','));
    this.allMarkers = allMarkers; // Guardar referencia
    
    this.init();
  }

  init() {
    this.setupIndicator();
    this.setupEventListeners();
    this.updateActiveTab(this.activeTab);
    this.updateFilters(this.activeTab);
  }

  setupIndicator() {
    const tabRect = this.activeTab.getBoundingClientRect();
    const containerRect = this.activeTab.parentElement.getBoundingClientRect();
    const relativeLeft = tabRect.left - containerRect.left;
    
    this.indicator.style.width = `${tabRect.width}px`;
    this.indicator.style.transform = `translateX(${relativeLeft}px)`;
  }

  setupEventListeners() {
    this.tabs.forEach(tab => {
      tab.addEventListener('click', () => this.handleTabClick(tab));
      tab.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') this.handleTabClick(tab);
      });
    });
  }

  handleTabClick(tab) {
    if (tab === this.activeTab) return;
    
    // Animación de transición
    this.animateTransition(tab);
    
    // Actualizar estado
    this.updateActiveTab(tab);
    this.updateFilters(tab);
    
    // Tu lógica existente
    const selectedTab = tab.dataset.tab;
    console.log('Tab seleccionado:', selectedTab);
  }

  animateTransition(tab) {
    // Animación del indicador
    const tabRect = tab.getBoundingClientRect();
    const containerRect = tab.parentElement.getBoundingClientRect();
    const newX = tabRect.left - containerRect.left;

    this.indicator.animate([
      { transform: `translateX(${this.indicator.offsetLeft}px) scaleX(${this.indicator.offsetWidth / tabRect.width})` },
      { transform: `translateX(${newX}px) scaleX(1)` }
    ], {
      duration: 300,
      easing: 'ease-in-out'
    });

    // Efecto de ripple
    const ripple = document.createElement('div');
    ripple.style.cssText = `
      position: absolute;
      background: rgba(56, 189, 248, 0.2);
      border-radius: 50%;
      transform: translate(-50%, -50%);
      pointer-events: none;
      animation: rippleEffect 500ms;
    `;
    
    tab.appendChild(ripple);
    setTimeout(() => ripple.remove(), 500);
  }

  updateActiveTab(tab) {
    this.tabs.forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    this.activeTab = tab;
  }

  updateFilters(tab) {
    this.typesFilter = new Set(tab.dataset.types.split(','));
    this.applyFilters();
  }

  applyFilters() {
    this.allMarkers.forEach(marker => {
      if (!marker.element) return; // 🚨 Previene el error
  
      const shouldShow = this.typesFilter.has(marker.type);
      marker.element.style.display = shouldShow ? 'block' : 'none';
      marker.element.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
  
      if (shouldShow) {
        marker.element.style.opacity = '1';
        marker.element.style.transform = 'translateY(0)';
      } else {
        marker.element.style.opacity = '0';
        marker.element.style.transform = 'translateY(10px)';
      }
    });
  }
}

// Inicialización
document.addEventListener('DOMContentLoaded', () => {
  // Espera a que los marcadores se creen primero
  const tabManager = new TabManager(allMarkers); 
});
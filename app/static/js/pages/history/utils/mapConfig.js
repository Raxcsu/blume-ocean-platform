// CONFIGURACIÓN Y INICIALIZACIÓN DEL MAPA
const mapConfig = {
  // Inicializar el mapa y retornar una promesa
  initMap() {
    return new Promise((resolve) => {
      mapboxgl.accessToken = window.MAPBOX_TOKEN;
      
      const map = new mapboxgl.Map({
        container: 'blume-map',
        style: 'mapbox://styles/mapbox/dark-v11',
        center: [-77.05, -12.05],
        zoom: 4.5,
        attributionControl: false,
        maxBounds: [
          [-85, -18.5],
          [-68, -0.1],
        ],
      });

      // Resolver la promesa cuando el mapa esté listo
      map.on('load', () => {
        // Configurar observador para redimensionar el mapa
        this.setupMapResize(map);
        resolve(map);
      });
    });
  },

  // Configurar redimensionamiento automático del mapa
  setupMapResize(map) {
    // Observer para detectar cambios en el tamaño del contenedor
    const resizeObserver = new ResizeObserver(() => {
      // Pequeño delay para asegurar que el CSS se haya aplicado
      setTimeout(() => {
        map.resize();
      }, 100);
    });

    // Observar el contenedor del mapa
    const mapContainer = document.getElementById('blume-map');
    if (mapContainer) {
      resizeObserver.observe(mapContainer);
    }

    // También observar el contenedor principal para detectar cambios en el sidebar
    const mainContent = document.querySelector('.main-content');
    if (mainContent) {
      resizeObserver.observe(mainContent);
    }

    // Observer para detectar cambios en las clases del body/html (sidebar oculto)
    const mutationObserver = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (mutation.type === 'attributes' && 
            (mutation.attributeName === 'class' || mutation.attributeName === 'style')) {
          setTimeout(() => {
            map.resize();
            console.log('🔄 Mapa redimensionado por cambio en el layout');
          }, 200);
        }
      });
    });

    // Observar cambios en el body y elementos principales
    mutationObserver.observe(document.body, {
      attributes: true,
      attributeFilter: ['class', 'style']
    });

    const appWrapper = document.querySelector('.app-wrapper');
    if (appWrapper) {
      mutationObserver.observe(appWrapper, {
        attributes: true,
        attributeFilter: ['class', 'style']
      });
    }

    // Redimensionar cuando cambie el tamaño de la ventana
    window.addEventListener('resize', () => {
      setTimeout(() => {
        map.resize();
      }, 100);
    });

    console.log('📏 Configurado redimensionamiento automático del mapa');
  },

  // Configuración de bounds del mapa
  bounds: [
    [-85, -18.5],
    [-68, -0.1],
  ],

  // Centro predeterminado
  defaultCenter: [-77.05, -12.05],
  defaultZoom: 4.5
};

// Registrar módulo en el namespace global
if (window.BlumeHistory) {
  window.BlumeHistory.modules.mapConfig = mapConfig;
  console.log('📦 Módulo mapConfig cargado');
}

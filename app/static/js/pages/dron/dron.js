// ===============================================
// 1. CARRUSEL y LOGICA DE ESPECIES (DOMContentLoaded)
// ===============================================
document.addEventListener('DOMContentLoaded', () => {

    /****************************************************************
     *  Funcion de renderizado de video
     ****************************************************************/
    function renderVideo(){
        const camaraLista = document.getElementById('camara-lista');
        if (!camaraLista) return; // Si no existe, abortamos

        camaraLista.innerHTML = ''; // Limpiar contenido previo

        const rutas = [
            '/static/videos/camera1.mp4',
            '/static/videos/camera2.mp4',
            '/static/videos/camera3.mp4',
            '/static/videos/camera4.mp4',
            '/static/videos/camera5.mp4',
        ];

        rutas.forEach(
            (url) => {
              const item = document.createElement('div');
              item.className = 'camera-item';

              item.innerHTML = `
              <div class="video-wrapper loading">
                <div class="loader-spinner"></div>
                <video controls preload="metadata" autoplay muted loop playsinline class="video-player">
                  <source src="${url}" type="video/mp4">
                  Tu navegador no soporta video HTML5.
                </video>
              </div>
              `;

              const video = item.querySelector('video');
              video.addEventListener('loadeddata', () => {
                // Una vez que el video se ha cargado, quitamos la clase de loading
                item.querySelector('.video-wrapper').classList.remove('loading');
              });

              // Añadir el item al contenedor
              camaraLista.appendChild(item);
            }
        );

        desplazamiento = 0; // Reiniciar desplazamiento al renderizar nuevos videos
        camaraLista.style.transform = `translateX(0px)`; // Reiniciar transformación
    }


    /****************************************************************
     * 1. VARIABLES GLOBALES PARA EL CARRUSEL
     ****************************************************************/
    const camaraLista = document.getElementById('camara-lista');
    const botonPrev = document.querySelector('.carousel-button.prev');
    const botonNext = document.querySelector('.carousel-button.next');
    const tooltipContainer = document.querySelector('.tooltip-container');
    const picker = flatpickr("#filtro-fecha", {
      dateFormat: "d/m/Y",
      locale: "es",
      allowInput: false,
      clickOpens: true
    });

    // También abre el calendario al hacer clic en el icono
    document.getElementById('calendar-trigger')?.addEventListener('click', () => {
      picker.open();
    });

    if (tooltipContainer) {
        tooltipContainer.addEventListener('click', (e) => {
          e.stopPropagation();
          tooltipContainer.classList.add('active');
          setTimeout(() => {
            tooltipContainer.classList.remove('active');
          }, 3000);
        });
    
        document.addEventListener('click', (e) => {
          if (!tooltipContainer.contains(e.target)) {
            tooltipContainer.classList.remove('active');
          }
        });
    }

    if (!camaraLista) return; // Si no existe, abortamos
  
    let desplazamiento = 0;
    const anchoItem = camaraLista.querySelector('.camera-item').offsetWidth + 8;
  
    /****************************************************************
     * 2. GENERAR 4 PLACEHOLDERS POR DEFECTO
     ****************************************************************/
    function inicializarPlaceholders() {
      const existentes = camaraLista.querySelectorAll('.camera-item').length;
      const faltantes = Math.max(4 - existentes, 0);
      for (let i = 0; i < faltantes; i++) {
        const item = document.createElement('div');
        item.className = 'camera-item';
        item.innerHTML = `<div class="video-placeholder">Video no disponible</div>`;
        camaraLista.appendChild(item);
      }
    }
    inicializarPlaceholders();
    renderVideo(); // Renderizar los videos al cargar la página
  
    /****************************************************************
     * 3. FUNCIONALIDAD DEL CARRUSEL
     ****************************************************************/
    function actualizarCarrusel(direccion) {
      const item = camaraLista.querySelector('.camera-item');
      if (!item) return; // Si no hay items, abortamos
      const anchoItem = item.offsetWidth + 8;
      const totalItems = camaraLista.querySelectorAll('.camera-item').length;
      const maxDesplazamiento = (totalItems * anchoItem) - (anchoItem * 4);
  
      if (direccion === 'next') {
        desplazamiento = Math.min(desplazamiento + anchoItem, maxDesplazamiento);
      } else if (direccion === 'prev') {
        desplazamiento = Math.max(desplazamiento - anchoItem, 0);
      }
  
      camaraLista.style.transform = `translateX(-${desplazamiento}px)`;
    }
  
    botonNext.addEventListener('click', () => actualizarCarrusel('next'));
    botonPrev.addEventListener('click', () => actualizarCarrusel('prev'));
  
    /****************************************************************
     * 4. LÓGICA DE ESPECIES (renderEspecieInfo)
     ****************************************************************/
    function renderEspecieInfo(tipo) {
      const contenedor = document.getElementById('especie-datos');
      if (!contenedor) return;
      contenedor.innerHTML = '';
      const data = {
        pinguinos: [
          { nombre: "Colonia A", cantidad: 120 },
          { nombre: "Colonia B", cantidad: 85 }
        ],
        nutrias: [
          { nombre: "Grupo Norte", cantidad: 40 },
          { nombre: "Grupo Sur", cantidad: 60 }
        ]
      };

      const backgroundMap = {
        pinguinos: "url('/static/images/especies/pinguino.png')",
        nutrias: "url('/static/images/especies/nutria-de-mar.png')"
      };

      
      if (data[tipo]) {
        data[tipo].forEach(item => {
          const div = document.createElement('div');
          div.className = 'species-card-inner';
          div.style.setProperty('--bg-img', backgroundMap[tipo]); // personalizado
    
          div.style.setProperty('background-image', backgroundMap[tipo]);
          div.style.setProperty('background-repeat', 'no-repeat');
          div.style.setProperty('background-position', 'bottom right');
          div.style.setProperty('background-size', '48px');
    
          div.innerHTML = `
            <div class="text-sm">${item.nombre}</div>
            <div class="text-xs">${item.cantidad} individuos</div>
          `;
          contenedor.appendChild(div);
        });
      } else {
        contenedor.innerHTML = '<p>No hay datos disponibles para esta especie.</p>';
      }
    }
  
    const selector = document.getElementById('selector-especie');
    if (selector) {
      renderEspecieInfo(selector.value);
      selector.addEventListener('change', (e) => renderEspecieInfo(e.target.value));
    }
  });
  
  
  
  // ===============================================
  // 2. MAPBOX + ResizeObserver (window.onload)
  // ===============================================
  window.addEventListener('load', () => {
    // 2.1. Inicializar Mapbox
    mapboxgl.accessToken = MAPBOX_TOKEN;
    window.dron_map = new mapboxgl.Map({
      container: 'mapbox-view',
      style: 'mapbox://styles/mapbox/satellite-v9',
      center: [-77.194887, -11.820089],
      zoom: 12,
      pitch: 0,
      bearing: 0,
      attributionControl: false
    });
  
    // 2.2. Al cargarse el estilo, ocultar capas de tipo "symbol"
    // Esperar a que el estilo esté completamente cargado
  window.dron_map.on('style.load', () => {
    const layers = window.dron_map.getStyle().layers;
    layers.forEach(layer => {
      if (layer.type === 'symbol') {
        window.dron_map.setLayoutProperty(layer.id, 'visibility', 'none');
      }
    });

    // Solo ahora añadimos la fuente y la capa
    const geoJsonUrl = '/static/data/monitoreo_ancon.geojson';
    window.dron_map.addSource('zonas-source', {
      type: 'geojson',
      data: geoJsonUrl
    });

    window.dron_map.addLayer({
      id: 'zonas-fill',
      source: 'zonas-source',
      type: 'fill',
      paint: {
        'fill-color': [
                        'match',
                        ['get', 'Name'],
                        'AreaIslas', '#4275ff',
                        'AreaEstudioPrevio', '#57b6ae',
                        '#1c2b38'
                      ],
        'fill-opacity': 0.5
        }
      });
    });
  
    // 2.3. Forzar un primer resize tras un breve timeout
    setTimeout(() => {
      if (window.dron_map && typeof window.dron_map.resize === 'function') {
        window.dron_map.resize();
      }
    }, 50);
  
    // 2.4. Configurar ResizeObserver para que cada vez que #map-container
    // cambie de tamaño (por opening/closing sidebar, redimensionar ventana, etc.),
    // llamemos a dron_map.resize() de inmediato.
    const mapContainer = document.getElementById('mapbox-view');
    if (window.ResizeObserver && mapContainer) {
      const observer = new ResizeObserver(entries => {
        for (let entry of entries) {
          if (window.dron_map && typeof window.dron_map.resize === 'function') {
            window.dron_map.resize();
          }
        }
      });
      observer.observe(mapContainer);
    }
  
    // 2.5. Evento click en el mapa para actualizar coordenadas y área
    window.dron_map.on('click', (e) => {
      const { lat, lng } = e.lngLat;
      const latElem = document.getElementById('latitud-info');
      const lngElem = document.getElementById('longitud-info');
      const areaElem = document.getElementById('area-zona');
  
      if (latElem) latElem.textContent = lat.toFixed(6);
      if (lngElem) lngElem.textContent = lng.toFixed(6);
      if (areaElem) areaElem.textContent = (Math.random() * 100).toFixed(2);
  
    });

    // ===============================================================
    // 3.1  CLICK EN POLÍGONO  ➜  ÁREA + FOTO DE LA ZONA
    // ===============================================================
    window.dron_map.on('click', 'zonas-fill', (e) => {
      const feature  = e.features[0];
      const areaKm2  = (turf.area(feature) / 1e6).toFixed(2);
    
      // 1) Texto de área
      document.getElementById('area-zona').textContent = areaKm2;
    
      // 2) Centrar el mapa en la zona clickeada (opcional pero útil)
      const bounds = new mapboxgl.LngLatBounds();
      feature.geometry.coordinates[0].forEach(coord => bounds.extend(coord));
      window.dron_map.fitBounds(bounds, { padding: 20 });
    
      // 3) Esperar a que el mapa termine de renderizar
      window.dron_map.once('idle', () => {
        const dataUrl = window.dron_map.getCanvas().toDataURL();
        document.getElementById('zona-preview').innerHTML = `
          <img src="${dataUrl}" alt="Vista de la zona" class="zona-snapshot"/>
        `;
      });
    });

  });
  
let allMarkers = [];

document.addEventListener('DOMContentLoaded', function () {
  mapboxgl.accessToken = MAPBOX_TOKEN;

  const initialView = {
    center: [-77.05, -12.05],
    zoom: 4.5,
    pitch: 0,
    bearing: 0,
    maxBounds: [[-85.0, -18.5], [-68.0, -0.1]]
  };

  const map = new mapboxgl.Map({
    container: 'map-container',
    style: 'mapbox://styles/mapbox/navigation-night-v1',
    ...initialView,
    attributionControl: false
  });

  window.mainMapInstance = map;

  let currentFocusedCoords = null;
  let popupOpen = false;

  const ICONOS_TIPO = {
    Planta: '/static/images/markers/processingPlant.png',
    Puerto: '/static/images/markers/port.png',
    Embarcación: '/static/images/markers/vessel.png',
    Oficina: '/static/images/markers/office.png'
  };

  const flyToInitialView = () => {
    map.flyTo({
      ...initialView,
      speed: 1.8,
      curve: 1.4,
      easing(t) {
        return t * (2 - t);
      }
    });
    currentFocusedCoords = null;
    popupOpen = false;
  };

  const createPopupContent = (item, tipo, color) => {
    const getSpecificContent = () => {
      if (item.extra) {
        const entries = Object.entries(item.extra).map(([key, value]) => `
          <div class="flex items-center justify-between gap-x-4 py-1 border-b border-gray-100">
            <span class="text-sm text-gray-500 whitespace-nowrap">${key}</span>
            <span class="text-sm font-medium text-darkblue break-words text-right flex-1">${value}</span>
          </div>
        `).join('');
        return `<div class="px-3 py-2 space-y-1">${entries}</div>`;
      }
      return `<div class="px-3 py-2 text-sm text-gray-400 italic">Sin información adicional</div>`;
    };
  
    const iconClass = {
      'Embarcación': 'fa-ship',
      'Planta': 'fa-industry',
      'Puerto': 'fa-anchor',
      'Oficina': 'fa-building'
    }[tipo] || 'fa-map-marker-alt';
  
    return `
      <div class="popup-card w-full max-w-full font-gelion text-[14px] max-w-[450px] bg-white rounded-xl shadow-xl border border-gray-200 animate-fade-in">
        
        <!-- Header -->
        <div class="popup-header bg-[${color}22] text-darkblue px-4 py-2 flex justify-between items-center">
          <div class="flex items-center gap-2">
            <i class="fas ${iconClass} text-[16px] text-[${color}]"></i>
            <h3 class="text-sm font-semibold">${item.nombre || 'Sin nombre'}</h3>
          </div>
        </div>
  
        <!-- Empresa Info -->
        ${item.empresa || item.empresa_ruc || item.empresa_desc ? `
          <div class="bg-gray-50 px-4 py-2 space-y-1 border-b border-gray-100">
            ${item.empresa ? `<div class="text-sm font-semibold text-darkblue flex items-center gap-1">
              <i class="fas fa-building text-gray-600"></i> ${item.empresa}
            </div>` : ''}
            ${item.empresa_ruc ? `<div class="text-xs text-gray-500 pl-5">RUC: ${item.empresa_ruc}</div>` : ''}
            ${item.empresa_desc ? `<div class="text-xs text-gray-500 pl-5 italic">${item.empresa_desc}</div>` : ''}
          </div>
        ` : ''}
  
        <!-- Extra Data -->
        <div class="popup-body bg-white divide-y divide-gray-100">
          ${getSpecificContent()}
        </div>
  
        <!-- Footer -->
        <div class="popup-footer px-4 py-2 text-xs text-gray-500 bg-gray-50 border-t border-gray-100">
          <i class="fas fa-clock mr-1"></i> Actualización no disponible
        </div>
      </div>
    `;
  };
  
  
  

  const createMarker = (item, mapInstance = map) => {
    const tipo = item.tipo || 'Otro';
    const color = item.color || '#57b6ae';
    if (!item.lat || !item.lon) return;
  
    const iconUrl = ICONOS_TIPO[tipo] || '/static/images/markers/default-marker.png';
  
    const container = document.createElement('div');
    container.style.position = 'absolute';
    container.style.width = '44px';
    container.style.height = '44px';
    container.style.pointerEvents = 'auto';
    container.style.zIndex = '0';
  
    const el = document.createElement('div');
    el.className = 'marker-inner';
    el.style.backgroundImage = `url(${iconUrl})`;
    el.style.width = '36px';
    el.style.height = '36px';
    el.style.position = 'absolute';
    el.style.left = '4px';
    el.style.top = '4px';
    el.style.backgroundSize = 'cover';
    el.style.border = `3px solid ${color}`;
    el.style.borderRadius = '50%';
    el.style.cursor = 'pointer';
    el.style.transition = 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)';
    el.style.transformOrigin = 'bottom center';
    el.style.willChange = 'transform, filter';
    el.style.backfaceVisibility = 'hidden';
    el.style.transform = 'translateZ(0)';
  
    container.appendChild(el);
  
    const popup = new mapboxgl.Popup({
      offset: {
        'bottom': [0, -50],
        'top': [0, 10],
        'left': [25, 0],
        'right': [-25, 0]
      },
      anchor: 'bottom',
      closeOnClick: false,
      className: 'custom-popup',
      maxWidth: '450px'
    }).setHTML(createPopupContent(item, tipo, color));
  
    const marker = new mapboxgl.Marker({
      element: container,
      anchor: 'center',
      offset: [0, -18]
    })
      .setLngLat([item.lon, item.lat])
      .setPopup(popup)
      .addTo(mapInstance); // ✅ usar instancia pasada
  
    let isHovering = false;
    const updateZIndex = () => {
      container.style.zIndex = isHovering || popup.isOpen() ? '1000' : '0';
    };
  
    el.addEventListener('mouseenter', () => {
      isHovering = true;
      el.style.transform = 'scale(1.15) translateY(-5px)';
      el.style.filter = `drop-shadow(0 5px 8px ${color}90)`;
      updateZIndex();
    });
  
    el.addEventListener('mouseleave', () => {
      isHovering = false;
      el.style.transform = 'scale(1) translateY(0)';
      el.style.filter = 'none';
      updateZIndex();
    });
  
    el.addEventListener('click', (e) => {
      e.stopPropagation();
  
      const isFocused = currentFocusedCoords?.[0] === item.lon && currentFocusedCoords?.[1] === item.lat;
      const isZoomed = mapInstance.getZoom() >= 12.5;
  
      if (!isFocused) {
        mapInstance.flyTo({
          center: [item.lon, item.lat],
          zoom: 14,
          speed: 1.6,
          curve: 1.4
        });
  
        currentFocusedCoords = [item.lon, item.lat];
  
        el.style.transform = 'scale(1.05) translateY(-3px)';
        setTimeout(() => el.style.transform = 'scale(1) translateY(0)', 300);
      } else if (isZoomed) {
        forceOpenPopup(popup, el);
      } else {
        mapInstance.once('moveend', () => {
          if (mapInstance.getZoom() >= 12.5) {
            forceOpenPopup(popup, el);
          }
        });
        mapInstance.flyTo({
          center: [item.lon, item.lat],
          zoom: 14,
          speed: 1.2,
          curve: 1.3
        });
      }
    });
  
    popup.on('open', () => {
      requestAnimationFrame(() => {
        const popupElement = document.querySelector('.mapboxgl-popup-content');
        if (!popupElement) return;
        const card = popupElement.querySelector('.popup-card');
        if (!card) return;
        card.classList.remove('animate-fade-in');
        void card.offsetWidth;
        card.classList.add('animate-fade-in');
      });
    });
  
    popup.on('close', () => {
      el.style.transform = 'scale(1) translateY(0)';
      el.style.filter = 'none';
      updateZIndex();
    });
  
    return { instance: marker, element: container };
  };
  

  function initMarkers(mapInstance = map, markers = MARKERS) {
    markers.forEach(item => {
      const markerData = createMarker(item, mapInstance);
      allMarkers.push({
        marker: markerData.instance,
        element: markerData.element,
        type: item.tipo
      });
    });
  
    if (typeof TabManager !== 'undefined') {
      new TabManager(allMarkers);
    }
  }
  window.createMarker = createMarker;
  initMarkers();

  function applyTypeFilter(selectedTypes) {
    allMarkers.forEach(({ element, type }) => {
      const isVisible = selectedTypes.includes(type);
      element.style.display = isVisible ? 'block' : 'none';
    });
  }
  
  // Suponiendo que los botones tienen data-types="Oficina,Planta"
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const tipos = btn.dataset.types.split(',');
      applyTypeFilter(tipos);
    });
  });

  map.on('dblclick', (e) => {
    e.preventDefault();
    flyToInitialView();
  });

  map.on('zoomstart', () => {
    if (map.getZoom() > initialView.zoom) return;
    map.flyTo({
      zoom: initialView.zoom,
      speed: 1.8,
      curve: 1.4
    });
  });

  map.on('click', () => {
    document.querySelectorAll('.mapboxgl-popup').forEach(p => p.remove());
  });

   // Cambiar el estilo del mapa cuando se selecciona una nueva opción
   const styleSelector = document.getElementById('style-selector');
   styleSelector.addEventListener('change', (e) => {
     map.setStyle(e.target.value);
   });

   function forceOpenPopup(popup, markerElement) {
    // Cierra todos los demás popups primero
    document.querySelectorAll('.mapboxgl-popup').forEach(p => p.remove());
  
    // Luego añade este
    popup.addTo(map);
  
    if (markerElement) {
      markerElement.style.transform = 'scale(1.15) translateY(-5px)';
      markerElement.style.filter = `drop-shadow(0 5px 12px ${markerElement.style.borderColor}90)`;
    }
  }
  

   const regionCenters = {
    "Tumbes": [-80.45, -3.6],
    "Piura": [-80.6, -5.1],
    "Lambayeque": [-79.8, -6.7],
    "La Libertad": [-78.9, -8.1],  
    "Lima": [-77.0, -12.05],
    "Ica": [-75.75, -14.1],
    "Arequipa": [-71.5, -16.4],
    "Moquegua": [-70.8, -17.2],
    "Tacna": [-70.2, -18.1],
    "Ancash": [-77.6, -9.4],
    "Callao": [-77.15047, -12.06381],
  };
  
  function flyToRegion(regionName) {
    const coords = regionCenters[regionName];
    if (!coords) return;

    const customZoom = regionName === 'Callao' ? 12.5 : 7.5;

    map.flyTo({
      center: coords,
      zoom: customZoom,
      speed: 1.8,
      curve: 1.4
    });
  }

  document.querySelectorAll('.region-tag').forEach(tag => {
    tag.addEventListener('click', () => {
      const region = tag.dataset.region;
      flyToRegion(region);
    });
  });


  function highlightRegion(regionName) {
    const geoSource = 'region-source';
    const upperRegionName = regionName.toUpperCase(); // 🔥 importante
  
    if (!map.getSource(geoSource)) {
      map.addSource(geoSource, {
        type: 'geojson',
        data: geoJsonUrl
      });
  
      map.addLayer({
        id: 'region-highlight',
        source: geoSource,
        type: 'fill',
        paint: {
          'fill-color': '#4275ff',
          'fill-opacity': 0.3
        },
        filter: ['==', 'NOMBDEP', upperRegionName]
      });
    } else {
      map.setFilter('region-highlight', ['==', 'NOMBDEP', upperRegionName]);
    }
  }
  
  document.querySelectorAll('.region-tag').forEach(tag => {
    tag.addEventListener('click', () => {
      const region = tag.dataset.region;
      flyToRegion(region);
      highlightRegion(region);
    });
  });

  function renderEmpresas() {
    const empresasUnicas = {};
  
    // Agrupar empresas
    MARKERS.forEach(marker => {
      const nombre = marker.empresa;
      const color = marker.color || '#57b6ae';
      if (nombre && !empresasUnicas[nombre]) {
        empresasUnicas[nombre] = { nombre, color };
      }
    });
  
    const container = document.getElementById('carousel-track');
    container.innerHTML = ''; // limpiamos
  
    // Añadir mensaje "sin resultados" otra vez
    const noResultsMsg = document.createElement('p');
    noResultsMsg.id = 'no-results-msg';
    noResultsMsg.className = 'text-sm text-gray-500 px-4 hidden';
    noResultsMsg.innerText = 'No se encontraron empresas.';
    container.appendChild(noResultsMsg);
  
    Object.values(empresasUnicas).forEach(({ nombre, color }) => {
      const card = document.createElement('div');
      card.className = 'empresa-card bg-white border border-gray-200 rounded-xl shadow transition overflow-hidden';
  
      card.innerHTML = `
        <div class="flex justify-between items-center px-4 py-3 cursor-pointer hover:bg-gray-50" data-toggle>
          <div>
            <div class="font-semibold text-darkblue">${nombre}</div>
            <div class="text-sm text-gray-500">Ver detalles</div>
          </div>
          <div class="w-4 h-4 rounded-full" style="background:${color}"></div>
        </div>
        <div class="empresa-details hidden border-t border-gray-100 px-4 py-2 max-h-[240px] overflow-y-auto space-y-3"></div>
      `;
  
      const toggle = card.querySelector('[data-toggle]');
      const details = card.querySelector('.empresa-details');
  
      toggle.addEventListener('click', () => {
        details.classList.toggle('hidden');
      });
  
      const relacionadas = MARKERS.filter(e => e.empresa === nombre);
      relacionadas.forEach(ent => {
        const entityCard = document.createElement('div');
        entityCard.className = 'flex items-center justify-between gap-2 px-2 py-1 bg-gray-50 rounded hover:bg-gray-100';
  
        entityCard.innerHTML = `
          <div class="flex items-center gap-2">
            <img src="${ICONOS_TIPO[ent.tipo] || '/static/images/markers/default-marker.png'}" class="w-5 h-5" />
            <div class="text-sm text-darkblue">${ent.nombre || 'Sin nombre'}</div>
          </div>
          <div class="text-xs text-gray-400">${ent.tipo}</div>
        `;
  
        entityCard.addEventListener('click', () => {
          map.flyTo({ center: [ent.lon, ent.lat], zoom: 14, speed: 1.6 });
        });
  
        details.appendChild(entityCard);
      });
  
      container.appendChild(card);
    });
  }
  
  
  document.getElementById('search-empresa').addEventListener('input', function () {
    const term = this.value.toLowerCase();
    const cards = document.querySelectorAll('#carousel-track > .empresa-card');
    const noResults = document.getElementById('no-results-msg');
  
    let visibles = 0;
  
    cards.forEach(card => {
      const nombreEmpresa = card.querySelector('.font-semibold')?.textContent.toLowerCase() || '';
      const match = nombreEmpresa.includes(term);
      card.classList.toggle('hidden', !match);
      if (match) visibles++;
    });
  
    noResults.classList.toggle('hidden', visibles > 0);
  });
  
  
  renderEmpresas();  

  function getActiveMap() {
    return window.customMapInstance && !document.getElementById('custom-map-container')?.classList.contains('hidden')
      ? window.customMapInstance
      : window.mainMapInstance;
  }
  

  document.getElementById('btn-zoom-out')?.addEventListener('click', () => {
    const activeMap = getActiveMap();
    if (!activeMap) return;
  
    const currentZoom = activeMap.getZoom();
    const newZoom = Math.max(currentZoom - 1.5, 4.5); // límite inferior
  
    activeMap.flyTo({
      zoom: newZoom,
      speed: 1.2,
      curve: 1.3
    });
  });
  
  
});

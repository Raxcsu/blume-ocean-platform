function getCookie(name) {
  let cookieValue = null;
  if (document.cookie && document.cookie !== '') {
    const cookies = document.cookie.split(';');
    for (let i = 0; i < cookies.length; i++) {
      const cookie = cookies[i].trim();
      // Busca el inicio de la cookie
      if (cookie.substring(0, name.length + 1) === name + '=') {
        cookieValue = decodeURIComponent(cookie.substring(name.length + 1));
        break;
      }
    }
  }
  return cookieValue;
}

function abrirModalMarcador({ lat, lon, icon, modo = 'crear', data = {}, onGuardar }) {
  const modal = document.getElementById('modal-info-marcador');
  const tipoInput = document.getElementById('tipo-entidad');
  const nombreInput = document.getElementById('nombre-entidad');
  const rucInput = document.getElementById('ruc-entidad');

  // Prellenar si es modo edición
  if (modo === 'editar' && data) {
    tipoInput.value = data.entity_type || 'Planta';
    nombreInput.value = data.label || '';
    rucInput.value = data.extra_data?.ruc || '';
  } else {
    tipoInput.value = 'Planta';
    nombreInput.value = '';
    rucInput.value = '';
  }

  modal.classList.remove('hidden');

  const cancelar = () => {
    modal.classList.add('hidden');
  };

  document.querySelectorAll('#btn-cancelar-modal').forEach(btn =>
    btn.onclick = cancelar
  );

  document.getElementById('btn-confirmar-marcador').onclick = () => {
    const payload = {
      lat,
      lon,
      icon,
      entity_type: tipoInput.value,
      label: nombreInput.value.trim(),
      extra_data: {
        ruc: rucInput.value.trim(),
        icon: icon
      }
    };

    cancelar();
    if (typeof onGuardar === 'function') {
      onGuardar(payload);
    }
  };
}

document.addEventListener('DOMContentLoaded', () => {
  let selectedBaseMap = null;
  let currentMapConfigId = null;
  let selectedIconPath = null;


  // Interfaz: mostrar panel de personalización
  const btnPersonalizar = document.getElementById('btn-customize-map');
  const btnVolver = document.getElementById('btn-volver-general');
  const sidebarGeneral = document.getElementById('sidebar-general');
  const sidebarPersonalizar = document.getElementById('sidebar-personalizar');

  let puntosGuardados = [];
  let puntoTemporal = null;

    // Selector de íconos
  const iconSelector = document.getElementById('icon-selector');

  // Carrusel de íconos
  const btnPrev = document.getElementById('btn-icon-prev');
  const btnNext = document.getElementById('btn-icon-next');

  let iconScroll = 0;

  
  document.getElementById('style-selector')?.addEventListener('change', (e) => {
    const newStyle = e.target.value;
  
    if (window.customMapInstance) {
      window.customMapInstance.setStyle(newStyle);
    } else if (window.mainMapInstance) {
      window.mainMapInstance.setStyle(newStyle);
    }
  });
  
  let marcadoresCreados = [];

  function renderListaMarcadores() {

    const contenedor = document.getElementById('lista-marcadores-personales');
    contenedor.innerHTML = '<h3 class="text-sm font-semibold text-darkblue mb-2"> Marcadores Personalizados</h3>';

    marcadoresCreados.forEach((m, index) => {
      const div = document.createElement('div');
      div.className = 'flex justify-between items-center bg-gray-50 border rounded px-2 py-1 hover:bg-gray-100 cursor-pointer';

      div.innerHTML = `
        <div class="flex items-center gap-2 cursor-pointer">
        <img src="/static/images/icons/${m.icon}" class="w-5 h-5 object-contain" />
        <div class="text-sm text-darkblue font-medium">${m.label || 'Punto ' + (index + 1)}</div>
        </div>
        <div class="flex items-center gap-2">
          <button title="Editar marcador" class="btn-editar text-blue-600 hover:text-blue-800">
            <i class="fas fa-edit"></i>
          </button>
          <button title="Eliminar marcador" class="btn-eliminar text-red-600 hover:text-red-800">
            <i class="fas fa-trash-alt"></i>
          </button>
        </div>
      `;
      // Zoom al hacer clic en el bloque izquierdo
    div.querySelector('div.flex.items-center').addEventListener('click', () => {
      window.customMapInstance.flyTo({
        center: [m.lon, m.lat],
        zoom: 14,
        speed: 1.3
      });
    });

    // Botón editar
    div.querySelector('.btn-editar').addEventListener('click', () => {
      abrirModalMarcador({
        lat: m.lat,
        lon: m.lon,
        icon: m.icon,
        modo: 'editar',
        data: m,
        onGuardar: (actualizado) => {
          Object.assign(m, actualizado);  // Actualiza local
          renderListaMarcadores();        // Redibuja
        }
      });
    });

    // Botón eliminar
    div.querySelector('.btn-eliminar').addEventListener('click', () => {
      if (!confirm("¿Deseas eliminar este marcador?")) return;
      m.marker.remove();
      marcadoresCreados = marcadoresCreados.filter(x => x !== m);
      renderListaMarcadores();
    });

    contenedor.appendChild(div);
      
    });

  }


  btnNext?.addEventListener('click', () => {
    iconScroll += 100;
    iconSelector.scrollTo({ left: iconScroll, behavior: 'smooth' });
  });

  btnPrev?.addEventListener('click', () => {
    iconScroll = Math.max(iconScroll - 100, 0);
    iconSelector.scrollTo({ left: iconScroll, behavior: 'smooth' });
  });

  // Selector de íconos
  iconSelector.querySelectorAll('img').forEach(img => {
    img.addEventListener('click', () => {
      selectedIconPath = img.dataset.icon;

      iconSelector.querySelectorAll('img').forEach(i => {
        i.classList.remove('ring-2', 'ring-blue-500', 'border-blue-500');
        i.classList.add('border-transparent');
      });

      img.classList.remove('border-transparent');
      img.classList.add('ring-2', 'ring-blue-500', 'border-blue-500');
    });
  });


  if (iconSelector) {
    iconSelector.querySelectorAll('img').forEach(img => {
      img.addEventListener('click', () => {
        selectedIconPath = img.dataset.icon;

        // Quitar selección previa
        iconSelector.querySelectorAll('img').forEach(i => {
          i.classList.remove('ring-2', 'ring-blue-500');
        });

        // Marcar ícono seleccionado
        img.classList.add('ring-2', 'ring-blue-500');
      });
    });
  }

  if (btnPersonalizar) {
    btnPersonalizar.addEventListener('click', () => {
      sidebarGeneral.classList.add('hidden');
      sidebarPersonalizar.classList.remove('hidden');
    });
  }

  if (btnVolver) {
    btnVolver.addEventListener('click', () => {
      sidebarPersonalizar.classList.add('hidden');
      sidebarGeneral.classList.remove('hidden');
  
      // Mostrar mapa original y ocultar personalizado
      document.getElementById('custom-map-container')?.classList.add('hidden');
      document.getElementById('map-container')?.classList.remove('hidden');
  
      // Opcional: destruir el mapa personalizado
      if (window.customMapInstance) {
        window.customMapInstance.remove();
        window.customMapInstance = null;
      }

      limpiarListaMarcadores();
    });
  }

  // Carrusel de mapas
  const carousel = document.getElementById('carousel-maps');
  const track = carousel.querySelector('div.flex');
  let scrollAmount = 0;

  document.getElementById('btn-next-map')?.addEventListener('click', () => {
    scrollAmount += 120;
    track.style.transform = `translateX(-${scrollAmount}px)`;
  });

  document.getElementById('btn-prev-map')?.addEventListener('click', () => {
    scrollAmount = Math.max(scrollAmount - 120, 0);
    track.style.transform = `translateX(-${scrollAmount}px)`;
  });

  // Selección de mapa base
  document.querySelectorAll('#carousel-maps [data-map-id]').forEach(card => {
    card.addEventListener('click', () => {
      const mapId = card.dataset.mapId;
      selectedBaseMap = mapId;

      document.querySelectorAll('#carousel-maps [data-map-id]').forEach(el =>
        el.classList.remove('ring-2', 'ring-blue-500', 'border-blue-400')
      );
      card.classList.add('ring-2', 'ring-blue-500', 'border-blue-400');

      if (mapId === 'blank') {
        console.log('Mapa en blanco seleccionado');
        // Aquí puedes limpiar el mapa si deseas
        return;
      }

      if (mapId === 'general') {
        console.log('Mapa general seleccionado');
        return;
      }

      const center = card.dataset.center;
      const zoom = parseFloat(card.dataset.zoom);
      const style = card.dataset.style;

      if (center && zoom && style) {
        const [lat, lon] = center.split(',').map(Number);
        if (window.mainMapInstance) {
          window.mainMapInstance.setCenter([lon, lat]);
          window.mainMapInstance.setZoom(zoom);
          window.mainMapInstance.setStyle(style);
        }
      }
    });
  });

  const defaultMapConfig = {
    center: [-77.05, -12.05],
    zoom: 4.5,
    pitch: 0,
    bearing: 0,
    style: 'mapbox://styles/mapbox/streets-v12',
    container: 'custom-map-container',
    attributionControl: false,
    maxBounds: [[-85.0, -18.5], [-68.0, -0.1]]
  };

  document.getElementById('btn-crear-mapa')?.addEventListener('click', async () => {
    const name = document.getElementById('map-name-input').value.trim();
    if (!name || !selectedBaseMap) return alert('Selecciona tipo de mapa y asigna un nombre.');
  
    const selectedStyle = document.getElementById('style-selector')?.value || defaultMapConfig.style;
  
    // Mostrar contenedor antes de crear el mapa
    document.getElementById('custom-map-container')?.classList.remove('hidden');
    document.getElementById('map-container')?.classList.add('hidden');
  
    // Crear nuevo mapa
    const customMap = new mapboxgl.Map({
      ...defaultMapConfig,
      style: selectedStyle
    });
  
    window.customMapInstance = customMap;

    // ocultamos el panel de creación de mapa
    document.getElementById('config-map')?.classList.add('hidden');
    // mostramos el panel de edición de mapa
    document.getElementById('map-tools-section')?.classList.remove('hidden');
  
    // Asegurar render correcto
    customMap.on('load', async () => {
      customMap.resize();
  
      const center = customMap.getCenter();
      const zoom = customMap.getZoom();
  
      const res = await fetch('/crear-mapa/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRFToken': getCookie('csrftoken'),
        },
        body: JSON.stringify({
          name,
          base: selectedBaseMap,
          center_lat: center.lat,
          center_lon: center.lng,
          zoom,
          style: selectedStyle
        })
      });
  
      const data = await res.json();
      window.currentMapConfigId = data.id;
      insertarMapaEnCarrusel(data);
      
      
      // Renderizar marcadores si el backend los devolvió
      if (Array.isArray(data.markers)) {
        // Limpia antiguos si es necesario
        allMarkers = [];
  
        data.markers.forEach(markerData => {
          const m = window.createMarker(markerData, customMap);
          allMarkers.push({
            marker: m.instance,
            element: m.element,
            type: markerData.tipo
          });
        });
  
        if (typeof TabManager !== 'undefined') {
          new TabManager(allMarkers); // Filtros aplicables
        }
      }
      activarCapturaCoordenadas(customMap);
    });
  });
  
  function insertarMapaEnCarrusel(data) {
    const track = document.querySelector('#carousel-maps > .flex');
    if (!track) return;
  
    const div = document.createElement('div');
    div.className = 'relative w-[90px] aspect-square rounded-xl border border-gray-300 bg-white text-xs text-center flex items-center justify-center cursor-pointer hover:border-blue-500 hover:ring-2 hover:ring-blue-300 transition group';
    div.dataset.mapId = data.id;
    div.dataset.center = `${data.center[0]},${data.center[1]}`;
    div.dataset.style = data.style;
    div.dataset.zoom = data.zoom;
  
    div.innerHTML = `
      ${data.name.length > 10 ? data.name.slice(0, 10) + '…' : data.name}
      <button class="absolute top-1 right-1 bg-red-600 text-white text-[10px] px-[5px] py-[2px] rounded-full opacity-0 group-hover:opacity-100 transition"
        onclick="eliminarMapa(event, ${data.id})"
        title="Eliminar mapa">✕</button>
    `;
  
    // Insertarlo al inicio del track
    track.insertBefore(div, track.querySelector('#map-option-blank'));
  
    // Marcar como seleccionado
    document.querySelectorAll('#carousel-maps [data-map-id]').forEach(el =>
      el.classList.remove('ring-2', 'ring-blue-500', 'border-blue-400')
    );
    div.classList.add('ring-2', 'ring-blue-500', 'border-blue-400');
  
    // Activar evento de selección del nuevo mapa
    div.addEventListener('click', () => {
      selectedBaseMap = data.id;
  
      document.querySelectorAll('#carousel-maps [data-map-id]').forEach(el =>
        el.classList.remove('ring-2', 'ring-blue-500', 'border-blue-400')
      );
      div.classList.add('ring-2', 'ring-blue-500', 'border-blue-400');
  
      // Si lo quieres cargar directamente como nuevo mapa:
      // cargarMapaPersonalizado(data);
    });
  }
  
  // ➕ Agregar marcador
  document.getElementById('btnAgregarMarcador')?.addEventListener('click', () => {
    const lat = parseFloat(document.getElementById('latitud-input')?.value);
    const lon = parseFloat(document.getElementById('longitud-input')?.value);
  
    if (!window.currentMapConfigId) return alert("Primero crea un mapa.");
    if (isNaN(lat) || isNaN(lon)) return alert("Ubicación inválida.");
    if (!selectedIconPath) return alert("Selecciona un ícono.");
  
    abrirModalMarcador({
      lat,
      lon,
      icon: selectedIconPath,
      modo: 'crear',
      onGuardar: async (datosMarcador) => {
        const res = await fetch('/agregar-marcador/', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': getCookie('csrftoken')
          },
          body: JSON.stringify({
            ...datosMarcador,
            map_id: window.currentMapConfigId
          })
        });
  
        const data = await res.json();
        if (!res.ok) return alert(data.error || "Error al guardar.");
  
        const el = document.createElement('img');
        el.src = `/static/images/icons/${data.icon}`;
        el.className = 'w-8 h-8 object-contain';
  
        const marker = new mapboxgl.Marker({
          element: el,
          anchor: 'bottom',   // ←  punta inferior en la coordenada
          offset: [0, -2]     // ←  ajuste fino (‑2 px) opcional
        })
        .setLngLat([parseFloat(data.lon), parseFloat(data.lat)])
        .addTo(window.customMapInstance);
  
        marcadoresCreados.push({
          ...data,
          marker
        });
  
        renderListaMarcadores();
      }
    });
  });

  function limpiarListaMarcadores() {
    marcadoresCreados.forEach(m => m.marker.remove());
    marcadoresCreados = [];
    const contenedor = document.getElementById('lista-marcadores-personales');
    if (contenedor) contenedor.innerHTML = '';
  }  

 
  // Eliminar mapa
  window.eliminarMapa = function (e, mapId) {
    e.stopPropagation();
    if (!confirm("¿Eliminar este mapa?")) return;
  
    fetch(`/eliminar-mapa/${mapId}/`, {
      method: 'POST',
      headers: { 'X-CSRFToken': getCookie('csrftoken') }
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          // Eliminar del carrusel
          document.querySelector(`[data-map-id="${mapId}"]`)?.remove();
  
          // Si es el mapa activo
          const seEliminoMapaActivo = window.currentMapConfigId == mapId;
  
          if (seEliminoMapaActivo) {
            window.currentMapConfigId = null;
          
            // Eliminar mapa personalizado
            if (window.customMapInstance) {
              window.customMapInstance.remove();
              window.customMapInstance = null;
            }
          
            // Ocultar contenedor personalizado
            document.getElementById('custom-map-container')?.classList.add('hidden');
          
            // Mostrar contenedor del mapa base
            const baseContainer = document.getElementById('map-container');
            baseContainer?.classList.remove('hidden');

            //  Limpiar inputs de coordenadas
            document.getElementById('latitud-input').value = '';
            document.getElementById('longitud-input').value = '';

            //  Ocultar herramientas del mapa
            document.getElementById('map-tools-section')?.classList.add('hidden');

            // Vaciar lista de puntos
            puntosGuardados = [];
            renderListaPuntos();
            
            //  Limpiar lista de marcadores
            limpiarListaMarcadores();

            //  Remover marcadores temporales del mapa
            document.querySelectorAll('.mapboxgl-marker').forEach(m => {
              if (m.parentNode?.id === 'custom-map-container') {
                m.remove();
              }
            });

            // Esta línea es CRÍTICA para que Mapbox repinte correctamente
            if (window.mainMapInstance) {
              window.mainMapInstance.resize();
            }
          
            // Restaurar paneles
            document.getElementById('sidebar-personalizar')?.classList.add('hidden');
            document.getElementById('sidebar-general')?.classList.remove('hidden');
          }
        } else {
          alert("Error al eliminar el mapa.");
        }
      });
  };

  const btnCrear = document.getElementById('btn-opcion-crear');
  const btnEditar = document.getElementById('btn-opcion-editar');
  
  const panelCrear = document.getElementById('panel-crear-mapa');
  const panelEditar = document.getElementById('panel-editar-mapa');
  
  btnCrear?.addEventListener('click', () => {
    panelCrear.classList.remove('hidden');
    panelEditar.classList.add('hidden');
    
    btnCrear.classList.add('bg-green-600', 'text-white');
    btnEditar.classList.remove('bg-green-600', 'text-white');
    btnEditar.classList.add('text-darkblue', 'border', 'border-gray-300');
  });
  
  btnEditar?.addEventListener('click', () => {
    panelEditar.classList.remove('hidden');
    panelCrear.classList.add('hidden');
  
    btnEditar.classList.add('bg-green-600', 'text-white');
    btnCrear.classList.remove('bg-green-600', 'text-white');
    btnCrear.classList.add('text-darkblue', 'border', 'border-gray-300');
  });
  
  // Mostrar coordenadas dinámicamente mientras el mouse se mueve sobre el mapa personalizado

  
  function activarCapturaCoordenadas(map) {
    const latInput = document.getElementById('latitud-input');
    const lonInput = document.getElementById('longitud-input');
  
    if (!latInput || !lonInput) {
      console.warn('❗ Inputs de coordenadas no encontrados');
      return;
    }
  
    // Captura lat/lon en movimiento
    map.on('mousemove', (e) => {
      if (!window.bloquearCoords) {
        const { lng, lat } = e.lngLat;
        latInput.value = lat.toFixed(6);
        lonInput.value = lng.toFixed(6);
      }
    });
  
    map.on('click', (e) => {
      if (!window.currentMapConfigId) return;
    
      const { lng, lat } = e.lngLat;
    
      // Actualizar inputs de coordenadas
      document.getElementById('latitud-input').value = lat.toFixed(6);
      document.getElementById('longitud-input').value = lng.toFixed(6);
    
      console.log('Latitud:', lat);
      console.log('Longitud:', lng);
      // Guardar punto temporal
      puntoTemporal = {
        id: Date.now(),
        lat: parseFloat(lat.toFixed(6)),
        lon: parseFloat(lng.toFixed(6))
      };
    
      // ⚠️ Si ya había un popup abierto, cerrarlo
      if (window.currentPopup) {
        window.currentPopup.remove();
      }
    
      // Crear popup
      const popup = new mapboxgl.Popup()
        .setLngLat([lng, lat])
        .setHTML(`
          <div class="font-gelion text-[13px] text-gray-700 p-2 rounded-md">
            <div class="mb-2">
              <i class="fas fa-map-marker-alt text-blue-500 mr-2"></i>
              ¿Deseas guardar este punto?
            </div>
            <button id="popup-save"
              class="w-full mt-1 bg-green-600 hover:bg-green-700 text-white py-1.5 px-3 rounded-md text-xs transition">
              Guardar punto
            </button>
          </div>
        `)
        .addTo(map);
    
      window.currentPopup = popup; // Guardar referencia
    
      // ⏳ Esperar un ciclo de DOM antes de asignar evento al botón
      setTimeout(() => {
        const saveBtn = document.getElementById('popup-save');
        if (!saveBtn) return;
    
        saveBtn.addEventListener('click', () => {

          dibujarPuntoTemporal(puntoTemporal);
          console.log(puntoTemporal);
          puntosGuardados.push(puntoTemporal);
          renderListaPuntos();
          popup.remove();
          puntoTemporal = null;
        });
      }, 200);
    });
    
  }

  function resaltarMarcador(marker) {
    const el = marker.getElement();
    el.classList.add('ring-2', 'ring-[#57b6ae]', 'ring-offset-2', 'transition');
  
    // Elimina el efecto después de un tiempo o cuando selecciones otro
    setTimeout(() => {
      el.classList.remove('ring-2', 'ring-[#57b6ae]', 'ring-offset-2');
    }, 1000);
  }

  function dibujarPuntoTemporal(punto) {
    const container = document.createElement('div');
    container.className = 'custom-marker'; // Usa solo CSS
  
    const marker = new mapboxgl.Marker({
      element: container,
      anchor: 'center',
      offset: [0, 0] // Asegura que el centro sea estable
    })
    .setLngLat([punto.lon, punto.lat])
    .addTo(window.customMapInstance);
  
    punto.marker = marker;
  }
  

  // Confirmar guardar punto
  document.getElementById('confirm-save')?.addEventListener('click', () => {
    if (!puntoTemporal) return;

    dibujarPuntoTemporal(puntoTemporal);
    puntosGuardados.push(puntoTemporal);
    renderListaPuntos();

    document.getElementById('popup-confirm')?.classList.add('hidden');
    puntoTemporal = null;
    window.bloquearCoords = false;
  });

  // Cancelar guardar
  document.getElementById('cancel-save')?.addEventListener('click', () => {
    document.getElementById('popup-confirm')?.classList.add('hidden');
    puntoTemporal = null;
    window.bloquearCoords = false;
  });


  function renderListaPuntos () {
    const ul   = document.getElementById('lista-puntos');
    const msg  = document.getElementById('no-points-msg');
    const cnt  = document.getElementById('puntos-count');
  
    ul.innerHTML = '';
    cnt.textContent = `${puntosGuardados.length} ${puntosGuardados.length === 1 ? 'ítem' : 'ítems'}`;
  
    if (!puntosGuardados.length) {
      msg.classList.remove('hidden');
      return;
    }
    msg.classList.add('hidden');
  
    puntosGuardados.forEach((p, i) => {
      const li = document.createElement('li');
      li.className =
        'rounded-xl border border-gray-200 bg-white shadow-sm hover:shadow-md ' +
        'transition cursor-pointer overflow-hidden group';
  
      const nombre = p.nombre || `Punto ${i + 1}`;
  
      li.innerHTML = `
        <!-- FILA SUPERIOR -------------------------------------------------- -->
        <div class="flex items-center justify-between px-4 py-2 bg-[#57b6ae0f] group-hover:bg-[#57b6ae1f]">
          <span class="font-gelion font-medium text-darkblue text-sm truncate">${nombre}</span>
          <div class="flex items-center gap-3 shrink-0">
            <button class="expand-btn text-gray-400 hover:text-darkblue text-xs">
              <i class="fas fa-chevron-down"></i>
            </button>
            <button class="delete-btn text-red-600 hover:text-red-800 text-xs">
              <i class="fas fa-trash-alt"></i>
            </button>
          </div>
        </div>
  
        <!-- DETALLES ------------------------------------------------------- -->
        <div class="details hidden bg-gray-50 border-t border-gray-100 px-4 py-2 text-xs text-darkblue space-y-1">
          <div class="flex justify-between">
            <span>Latitud:</span><span class="font-semibold">${parseFloat(p.lat).toFixed(6)}</span>
          </div>
          <div class="flex justify-between">
            <span>Longitud:</span><span class="font-semibold">${parseFloat(p.lon).toFixed(6)}</span>
          </div>
        </div>
      `;
  
      /* ▸ Expandir/colapsar */
      const details   = li.querySelector('.details');
      li.querySelector('.expand-btn').onclick = e => {
        e.stopPropagation();
        details.classList.toggle('hidden');
        e.currentTarget.firstElementChild.classList.toggle('fa-chevron-down');
        e.currentTarget.firstElementChild.classList.toggle('fa-chevron-up');
      };
  
      /* ▸ Copia coords + resalta */
      li.onclick = () => {
        document.getElementById('latitud-input').value = p.lat;
        document.getElementById('longitud-input').value = p.lon;
      
        //  Efecto visual en inputs
        ['latitud-input', 'longitud-input'].forEach(id => {
          const inpt = document.getElementById(id);
          inpt.classList.add('ring-2', 'ring-primary-500');
          setTimeout(() => inpt.classList.remove('ring-2', 'ring-primary-500'), 1000);
        });
      
        //  Limpia efectos previos
        puntosGuardados.forEach(pt => {
          pt.marker?.getElement().classList.remove('pulse-marker', 'highlight-animation');
        });
      
    
        //  Zoom y centrado
        window.customMapInstance?.flyTo({
          center: [p.lon, p.lat],
          zoom: 13.5,
          speed: 1.3,
          curve: 1.4
        });
      };
      
  
      /* ▸ Eliminar */
      li.querySelector('.delete-btn').onclick = e => {
        e.stopPropagation();
        p.marker?.remove();
        puntosGuardados = puntosGuardados.filter(pt => pt.id !== p.id);
        renderListaPuntos();
      };
  
      ul.appendChild(li);
    });
  }

  document.querySelectorAll('#carousel-edicion [data-map-id]').forEach(card => {
    card.addEventListener('click', async () => {
  
      document.querySelectorAll('#carousel-edicion [data-map-id]').forEach(el =>
        el.classList.remove('selected-map')
      );
  
      document.querySelectorAll('.selected-check').forEach(el => el.classList.add('hidden'));
      card.querySelector('.selected-check')?.classList.remove('hidden');
  
      
      //  Marcar este como seleccionado
      card.classList.add('selected-map');
  
      const mapId = card.dataset.mapId;
      const center = card.dataset.center?.split(',').map(Number);
      const zoom = parseFloat(card.dataset.zoom);
      const style = card.dataset.style;
  
      if (!mapId || !center || !zoom || !style) return;
  
      // Limpia mapa anterior si había
      if (window.customMapInstance) {
        window.customMapInstance.remove();
        window.customMapInstance = null;
      }
  
      // Mostrar contenedor de mapa personalizado
      document.getElementById('custom-map-container')?.classList.remove('hidden');
      document.getElementById('map-container')?.classList.add('hidden');
  
      // Crear mapa nuevo
      const map = new mapboxgl.Map({
        container: 'custom-map-container',
        center: [center[1], center[0]], // lon, lat
        zoom: zoom,
        style: style,
        pitch: 0,
        bearing: 0,
        attributionControl: false,
        maxBounds: [[-85.0, -18.5], [-68.0, -0.1]]
      });
  
      window.customMapInstance = map;
      window.currentMapConfigId = mapId;
  
      // Esperar que cargue
      map.on('load', async () => {
        const res = await fetch(`/obtener-marcadores/${mapId}/`);
        const data = await res.json();
      
        console.log('Marcadores recibidos:', data); 
      
        if (Array.isArray(data)) {
          marcadoresCreados.forEach(m => m.marker.remove());
          marcadoresCreados = [];
      
          data.forEach(m => {
            if (!m.lat || !m.lon || !m.icon) return;
      
            const el = document.createElement('img');
            el.src = `/static/images/icons/${m.icon}`;
            el.className = 'w-8 h-8 object-contain';
      
            const marker = new mapboxgl.Marker({
              element: el,
              anchor: 'bottom',
              offset: [0, -2]
            })
              .setLngLat([parseFloat(m.lon), parseFloat(m.lat)])
              .addTo(map);
      
            marcadoresCreados.push({ ...m, marker });
          });
      
          renderListaMarcadores();
        }
      
        activarCapturaCoordenadas(map);
        map.resize(); // <-- mejor aquí, cuando todo ya está montado
      });
    });
  });
  
  
  
});




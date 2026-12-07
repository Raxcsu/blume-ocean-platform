// MÓDULO PRINCIPAL DE EVENTOS Y COORDINACIÓN
const main = {
  // Inicializar toda la aplicación
  async init() {
    try {
      // Inicializar mapa
      const map = await mapConfig.initMap();
      window.mapInstance = map;

      // Cargar datos iniciales
      await this.loadInitialData(map);

      // Configurar eventos de UI
      this.setupUIEvents(map);

      // Inicializar carga de archivos
      fileUpload.init();

      console.log('Historia page initialized successfully');

    } catch (error) {
      console.error('Error initializing history page:', error);
    }
  },

  // Cargar datos iniciales
  async loadInitialData(map) {
    // Cargar Blume Grid
    await blumeGrid.loadBlumeGrid(map, utils);

    // Cargar embarcaciones
    await this.loadAndDisplayVessels(map);

    // Cargar puntos de empresa
    await this.loadAndDisplayCompanyPoints(map);
  },

  // Cargar y mostrar embarcaciones en mapa y sidebar
  async loadAndDisplayVessels(map) {
    try {
      console.log('🚢 Cargando embarcaciones...');
      const vessels = await business.loadVessels();
      
      if (vessels.length === 0) {
        console.log('⚠️ No se encontraron embarcaciones');
        return;
      }

      // Convertir a GeoJSON las embarcaciones con coordenadas
      const vesselsGeoJSON = {
        type: 'FeatureCollection',
        features: vessels.filter(vessel => vessel.lat && vessel.lon).map(vessel => ({
          type: 'Feature',
          geometry: {
            type: 'Point',
            coordinates: [vessel.lon, vessel.lat] // API devuelve lat/lon
          },
          properties: {
            id: vessel.id,
            name: vessel.name,
            company: vessel.company_name || vessel.company || 'N/A',
            type: vessel.type || 'N/A',
            status: vessel.status || 'Activo'
          }
        }))
      };

      console.log('🗺️ Embarcaciones con coordenadas:', vesselsGeoJSON.features.length);

      if (vesselsGeoJSON.features.length > 0) {
        // Agregar al mapa
        utils.addGeoJSON(map, 'vessels', vesselsGeoJSON, false);

        // Cargar ícono de embarcación
        if (!map.hasImage('vessel-icon')) {
          const canvas = document.createElement('canvas');
          canvas.width = 28;
          canvas.height = 28;
          const ctx = canvas.getContext('2d');
          
          // Dibujar fondo con gradiente azul más elegante
          const gradient = ctx.createRadialGradient(14, 14, 0, 14, 14, 14);
          gradient.addColorStop(0, '#3498db');
          gradient.addColorStop(1, '#2980b9');
          
          ctx.fillStyle = gradient;
          ctx.beginPath();
          ctx.arc(14, 14, 12, 0, 2 * Math.PI);
          ctx.fill();
          
          // Sombra sutil interna
          ctx.shadowColor = 'rgba(0,0,0,0.3)';
          ctx.shadowBlur = 2;
          ctx.shadowOffsetY = 1;

          // Dibujar barco más detallado
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1;
          ctx.shadowColor = 'transparent';
          
          // Casco principal del barco
          ctx.beginPath();
          ctx.moveTo(8, 17);
          ctx.lineTo(20, 17);
          ctx.lineTo(19, 20);
          ctx.lineTo(9, 20);
          ctx.closePath();
          ctx.fill();
          
          // Superestructura
          ctx.fillRect(12, 15, 4, 2);
          
          // Mástil principal
          ctx.fillRect(13.5, 10, 1, 7);
          
          // Antena/mástil secundario
          ctx.fillRect(15.5, 12, 0.5, 3);

          const vesselIcon = {
            'width': 28,
            'height': 28,
            'data': new Uint8Array(ctx.getImageData(0, 0, 28, 28).data)
          };
          
          map.addImage('vessel-icon', vesselIcon);
        }

        // Capa de embarcaciones con íconos personalizados
        map.addLayer({
          id: 'vessels-layer',
          type: 'symbol',
          source: 'vessels',
          layout: {
            'icon-image': 'vessel-icon',
            'icon-size': 0.9,
            'icon-allow-overlap': true
          }
        });

        // Capa separada para etiquetas de embarcaciones (más control)
        map.addLayer({
          id: 'vessels-labels',
          type: 'symbol',
          source: 'vessels',
          layout: {
            'text-field': ['get', 'name'],
            'text-font': ['Open Sans Regular', 'Arial Unicode MS Regular'],
            'text-offset': [0, 2],
            'text-anchor': 'top',
            'text-size': 10,
            'text-optional': true,
            'text-max-width': 10,
            'text-line-height': 1.2
          },
          paint: {
            'text-color': '#2c3e50',
            'text-opacity': [
              'interpolate',
              ['exponential', 2],
              ['zoom'],
              8, 0,    // Ocultar en zoom bajo
              10, 1    // Mostrar en zoom alto
            ]
          }
        });

        // Popup para embarcaciones (en ambas capas)
        ['vessels-layer', 'vessels-labels'].forEach(layerId => {
          map.on('click', layerId, (e) => {
            const props = e.features[0].properties;
            const [lon, lat] = e.features[0].geometry.coordinates;
            
            new mapboxgl.Popup()
              .setLngLat([lon, lat])
              .setHTML(`
                <div class="p-3 text-sm">
                  <h4 class="font-medium text-blue-600">${props.name}</h4>
                  <p><strong>Empresa:</strong> ${props.company}</p>
                  <p><strong>Tipo:</strong> ${props.type}</p>
                  <p><strong>Estado:</strong> ${props.status}</p>
                  <p class="text-xs text-gray-500 mt-1">
                    Lat: ${lat.toFixed(4)}, Lon: ${lon.toFixed(4)}
                  </p>
                </div>
              `)
              .addTo(map);
          });

          // Cursor pointer
          map.on('mouseenter', layerId, () => {
            map.getCanvas().style.cursor = 'pointer';
          });

          map.on('mouseleave', layerId, () => {
            map.getCanvas().style.cursor = '';
          });
        });
      }

      // Mostrar en sidebar
      business.formatDisplayData(vessels, 'vessels');
      console.log('✅ Embarcaciones cargadas');

    } catch (error) {
      console.error('Error loading vessels:', error);
    }
  },

  // Cargar y mostrar puntos de empresa
  async loadAndDisplayCompanyPoints(map) {
    try {
      console.log('📍 Cargando puntos de empresa...');
      const rawCompanyPoints = await business.getCompanyPoints();
      
      console.log('🔍 Datos raw de puntos:', rawCompanyPoints);

      // Mostrar en sidebar
      business.formatDisplayData(rawCompanyPoints, 'points');

      if (rawCompanyPoints && rawCompanyPoints.length > 0) {
        // Los puntos ya vienen como Features de GeoJSON, simplemente crear la colección
        const companyPointsGeoJSON = {
          type: 'FeatureCollection',
          features: rawCompanyPoints.filter(feature => 
            feature.type === 'Feature' && 
            feature.geometry && 
            feature.geometry.coordinates
          )
        };

        console.log('🗺️ Puntos de empresa para el mapa:', companyPointsGeoJSON);

        if (companyPointsGeoJSON.features.length > 0) {
          utils.addGeoJSON(map, 'company-points', companyPointsGeoJSON, false);

          // Cargar ícono de punto de captura si no existe
          if (!map.hasImage('capture-point-icon')) {
            const canvas = document.createElement('canvas');
            canvas.width = 20;
            canvas.height = 20;
            const ctx = canvas.getContext('2d');
            
            // Crear gradiente radial simple y elegante
            const gradient = ctx.createRadialGradient(10, 10, 0, 10, 10, 8);
            gradient.addColorStop(0, '#ff6b6b');
            gradient.addColorStop(0.7, '#e74c3c');
            gradient.addColorStop(1, '#c0392b');
            
            // Dibujar círculo principal
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(10, 10, 8, 0, 2 * Math.PI);
            ctx.fill();
            
            // Punto central brillante
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(10, 10, 2, 0, 2 * Math.PI);
            ctx.fill();

            const captureIcon = {
              'width': 20,
              'height': 20,
              'data': new Uint8Array(ctx.getImageData(0, 0, 20, 20).data)
            };
            
            map.addImage('capture-point-icon', captureIcon);
          }

          // Capa de puntos de captura con parpadeo elegante
          map.addLayer({
            id: 'company-points-layer',
            type: 'circle',
            source: 'company-points',
            paint: {
              'circle-radius': [
                'interpolate',
                ['linear'],
                ['get', 'captures', ['get', 'properties']],
                0, 6,
                10, 8,
                50, 12
              ],
              'circle-color': '#e74c3c',
              'circle-opacity': [
                'interpolate',
                ['linear'],
                ['*', ['sin', ['*', ['get', 'id'], 0.1]], 0.3],
                -0.3, 0.6,
                0.3, 1.0
              ],
              'circle-stroke-width': 1,
              'circle-stroke-color': '#c0392b',
              'circle-stroke-opacity': 0.8
            }
          });

        // Popup para puntos de empresa
        map.on('click', 'company-points-layer', (e) => {
          const props = e.features[0].properties;
          const [lon, lat] = e.features[0].geometry.coordinates;
          
          new mapboxgl.Popup()
            .setLngLat([lon, lat])
            .setHTML(`
              <div class="p-3 text-sm">
                <h4 class="font-medium text-red-600">Punto de Captura</h4>
                <p><strong>Empresa:</strong> ${props.company}</p>
                <p><strong>Capturas:</strong> ${props.captures || 0}</p>
                <p class="text-xs text-gray-500 mt-1">
                  Lat: ${lat.toFixed(4)}, Lon: ${lon.toFixed(4)}
                </p>
              </div>
            `)
            .addTo(map);
        });

        // Cursor pointer
        map.on('mouseenter', 'company-points-layer', () => {
          map.getCanvas().style.cursor = 'pointer';
        });

        map.on('mouseleave', 'company-points-layer', () => {
          map.getCanvas().style.cursor = '';
        });

        console.log('✅ Puntos de empresa cargados:', companyPointsGeoJSON.features.length);
        } else {
          console.log('⚠️ No se encontraron puntos de empresa válidos');
        }
      } else {
        console.log('⚠️ No se recibieron puntos de empresa');
      }

    } catch (error) {
      console.error('❌ Error loading company points:', error);
    }
  },

  // Configurar eventos de UI
  setupUIEvents(map) {
    // Selector de empresa
    const companySelect = document.getElementById('companySelect');
    companySelect?.addEventListener('change', async (e) => {
      const companyId = e.target.value;
      await this.handleCompanyChange(map, companyId);
    });

    // Navegación por tabs
    document.querySelectorAll('[data-tab]').forEach(tab => {
      tab.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        
        // Buscar el elemento con data-tab más cercano
        const tabElement = e.target.closest('[data-tab]');
        const tabName = tabElement ? tabElement.dataset.tab : null;
        
        console.log('🖱️ Click en tab:', tabName, 'elemento:', e.target.tagName);
        
        if (tabName) {
          this.switchTab(tabName);
        } else {
          console.warn('⚠️ No se pudo determinar el tab clickeado');
        }
      });
    });

    // Activar tab de puntos por defecto (después de un pequeño delay para asegurar que el DOM esté listo)
    setTimeout(() => {
      this.switchTab('points');
    }, 100);

    // Filtros de fecha
    const startDate = document.getElementById('startDate');
    const endDate = document.getElementById('endDate');
    const applyFilters = document.getElementById('applyFilters');

    applyFilters?.addEventListener('click', () => {
      this.applyDateFilters(map, startDate.value, endDate.value);
    });

    // Botones de acción principales
    const clearData = document.getElementById('clearData');
    const exportData = document.getElementById('exportData');

    clearData?.addEventListener('click', () => this.clearAllData(map));
    exportData?.addEventListener('click', () => this.exportData());

    // Botones de agregar
    const addVesselBtn = document.getElementById('add-vessel-btn');
    const addPointBtn = document.getElementById('add-point-btn');

    addVesselBtn?.addEventListener('click', () => this.showVesselModal());
    addPointBtn?.addEventListener('click', () => this.showPointModal());
  },

  // Manejar cambio de empresa
  async handleCompanyChange(map, companyId) {
    try {
      // Cargar puntos de la empresa
      const points = await business.getCompanyPoints(companyId);
      this.displayCompanyPoints(map, points);

      // Cargar embarcaciones de la empresa
      const vessels = await business.loadVessels(companyId);
      business.formatDisplayData(vessels, 'vessels');

      // Actualizar datos mostrados
      business.formatDisplayData(points, 'points');

    } catch (error) {
      console.error('Error handling company change:', error);
    }
  },

  // Mostrar puntos de empresa en el mapa
  displayCompanyPoints(map, points) {
    // Remover capa anterior si existe
    if (map.getLayer('company-points')) {
      map.removeLayer('company-points');
    }
    if (map.getSource('company-points')) {
      map.removeSource('company-points');
    }

    if (points.length === 0) return;

    // Crear GeoJSON
    const geojson = {
      type: 'FeatureCollection',
      features: points.map(point => ({
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: [point.longitude, point.latitude]
        },
        properties: point
      }))
    };

    // Añadir al mapa
    utils.addGeoJSON(map, 'company-points', geojson, false);

    map.addLayer({
      id: 'company-points',
      type: 'circle',
      source: 'company-points',
      paint: {
        'circle-radius': 6,
        'circle-color': '#3498db',
        'circle-opacity': 0.8,
        'circle-stroke-width': 1,
        'circle-stroke-color': '#2980b9'
      }
    });

    // Evento click en puntos de empresa
    map.on('click', 'company-points', (e) => {
      const props = e.features[0].properties;
      const [lon, lat] = e.features[0].geometry.coordinates;
      
      new mapboxgl.Popup()
        .setLngLat([lon, lat])
        .setHTML(`
          <div class="p-3 text-sm">
            <h4 class="font-medium">${props.company_name}</h4>
            <p>Lat: ${lat.toFixed(4)}</p>
            <p>Lon: ${lon.toFixed(4)}</p>
            <p>Fecha: ${new Date(props.date).toLocaleDateString()}</p>
          </div>
        `)
        .addTo(map);
    });
  },

  // Cambiar tab activo
  switchTab(tabName) {
    console.log(`📱 Cambiando a tab: ${tabName}`);
    
    if (!tabName) {
      console.error('❌ Tab name es undefined o vacío');
      return;
    }

    // Remover clases activas de todos los tabs
    document.querySelectorAll('[data-tab]').forEach(tab => {
      tab.classList.remove('border-[#57b6ae]', 'text-[#57b6ae]', 'bg-[#f0fdfa]');
      tab.classList.add('border-transparent', 'text-gray-500', 'bg-transparent');
    });

    // Ocultar todos los contenidos
    document.querySelectorAll('[data-content]').forEach(content => {
      content.classList.add('hidden');
      console.log(`🙈 Ocultando contenido: ${content.dataset.content}`);
    });

    // Activar tab seleccionado
    const activeTab = document.querySelector(`[data-tab="${tabName}"]`);
    const activeContent = document.querySelector(`[data-content="${tabName}"]`);

    if (activeTab && activeContent) {
      activeTab.classList.add('border-[#57b6ae]', 'text-[#57b6ae]', 'bg-[#f0fdfa]');
      activeTab.classList.remove('border-transparent', 'text-gray-500', 'bg-transparent');
      activeContent.classList.remove('hidden');
      
      // Inicializar módulo SST si es el tab SST
      if (tabName === 'sst') {
        setTimeout(() => {
          console.log('🌡️ Inicializando módulo SST...');
          
          // Verificar si el módulo SST existe
          if (typeof SSTHeatmap !== 'undefined') {
            // Crear instancia si no existe
            if (!window.sstModule) {
              window.sstModule = new SSTHeatmap(window.mapInstance);
            }
            
            // Inicializar si no está inicializado
            if (!window.sstModule.initialized) {
              window.sstModule.init();
            }
            
            console.log('✅ Módulo SST inicializado');
          } else {
            console.error('❌ SSTHeatmap no está disponible');
          }
          
          // Verificar e inicializar ZoneSelector
          if (typeof ZoneSelector !== 'undefined') {
            // Crear instancia si no existe
            if (!window.zoneSelector) {
              window.zoneSelector = new ZoneSelector();
            }
            
            // Inicializar si no está inicializado
            if (!window.zoneSelector.initialized) {
              window.zoneSelector.init();
              window.zoneSelector.initialized = true;
            }
            
            console.log('✅ ZoneSelector inicializado');
          } else {
            console.error('❌ ZoneSelector no está disponible');
          }
        }, 100);
      }
      
      console.log(`✅ Tab activado: ${tabName}`);
      console.log(`👁️ Contenido mostrado: ${activeContent.id}`);
    } else {
      console.error(`❌ No se encontró tab o contenido para: ${tabName}`);
      console.log('🔍 Tabs disponibles:', Array.from(document.querySelectorAll('[data-tab]')).map(t => t.dataset.tab));
      console.log('🔍 Contenidos disponibles:', Array.from(document.querySelectorAll('[data-content]')).map(c => c.dataset.content));
    }
  },

  // Aplicar filtros de fecha
  async applyDateFilters(map, startDate, endDate) {
    try {
      const companyId = document.getElementById('companySelect').value;
      
      // Obtener datos y filtrar por fecha
      let points = await business.getCompanyPoints(companyId);
      let vessels = await business.loadVessels(companyId);

      if (startDate && endDate) {
        points = business.filterByDateRange(points, startDate, endDate);
        vessels = business.filterByDateRange(vessels, startDate, endDate);
      }

      // Actualizar mapa y datos
      this.displayCompanyPoints(map, points);
      business.formatDisplayData(points, 'points');
      business.formatDisplayData(vessels, 'vessels');

    } catch (error) {
      console.error('Error applying date filters:', error);
    }
  },

  // Limpiar todos los datos
  clearAllData(map) {
    // Limpiar capas de empresa
    if (map.getLayer('company-points')) {
      map.removeLayer('company-points');
    }
    if (map.getSource('company-points')) {
      map.removeSource('company-points');
    }

    // Limpiar contenido
    ['points', 'vessels'].forEach(type => {
      const container = document.getElementById(`${type}Content`);
      if (container) {
        container.innerHTML = '<p class="text-gray-500">No hay datos</p>';
      }
    });

    // Reset selectores
    document.getElementById('companySelect').value = '';
    document.getElementById('startDate').value = '';
    document.getElementById('endDate').value = '';
  },

  // Exportar datos
  exportData() {
    const companyId = document.getElementById('companySelect').value;
    const startDate = document.getElementById('startDate').value;
    const endDate = document.getElementById('endDate').value;

    let url = '/api/export-data/?format=csv';
    
    if (companyId) url += `&company_id=${companyId}`;
    if (startDate) url += `&start_date=${startDate}`;
    if (endDate) url += `&end_date=${endDate}`;

    window.open(url, '_blank');
  },

  // ===== FUNCIONES DE NAVEGACIÓN Y GESTIÓN =====

  // Volar a una ubicación específica en el mapa
  flyToLocation(lat, lon) {
    if (window.mapInstance && lat && lon) {
      window.mapInstance.flyTo({
        center: [lon, lat],
        zoom: 12,
        duration: 1000
      });
    }
  },

  // ===== FUNCIONES DE EMBARCACIONES =====

  // Editar embarcación
  async editVessel(vesselId) {
    try {
      const response = await fetch(`/api/vessels/${vesselId}/`, {
        headers: { 'X-CSRFToken': window.CSRF_TOKEN }
      });
      
      if (!response.ok) {
        throw new Error('Error al cargar datos de la embarcación');
      }
      
      const vessel = await response.json();
      this.showVesselModal(vessel);
    } catch (error) {
      console.error('Error editing vessel:', error);
      alert('Error al cargar los datos de la embarcación');
    }
  },

  // Eliminar embarcación
  async deleteVessel(vesselId) {
    if (!confirm('¿Estás seguro de que quieres eliminar esta embarcación?')) {
      return;
    }

    try {
      const response = await fetch(`/api/vessels/${vesselId}/`, {
        method: 'DELETE',
        headers: { 'X-CSRFToken': window.CSRF_TOKEN }
      });

      if (response.ok) {
        alert('Embarcación eliminada exitosamente');
        // Recargar datos
        await this.loadAndDisplayVessels(window.mapInstance);
      } else {
        throw new Error('Error al eliminar la embarcación');
      }
    } catch (error) {
      console.error('Error deleting vessel:', error);
      alert('Error al eliminar la embarcación');
    }
  },

  // Mostrar modal de embarcación (para crear/editar)
  showVesselModal(vessel = null) {
    const isEdit = vessel !== null;
    const title = isEdit ? 'Editar Embarcación' : 'Nueva Embarcación';
    
    const modalHTML = `
      <div id="vessel-modal" class="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50">
        <div class="bg-white rounded-lg shadow-xl max-w-md w-full mx-4">
          <div class="px-6 py-4 border-b border-gray-200">
            <h3 class="text-lg font-medium text-gray-900">${title}</h3>
          </div>
          <form id="vessel-form" class="px-6 py-4 space-y-4">
            <div>
              <label class="block text-sm font-medium text-gray-700">Nombre</label>
              <input type="text" id="vessel-name" class="mt-1 block w-full border-gray-300 rounded-md shadow-sm" 
                     value="${vessel?.name || ''}" required>
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700">IMO Number</label>
              <input type="text" id="vessel-imo" class="mt-1 block w-full border-gray-300 rounded-md shadow-sm" 
                     value="${vessel?.imo_number || ''}" required>
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700">Especie</label>
              <input type="text" id="vessel-especie" class="mt-1 block w-full border-gray-300 rounded-md shadow-sm" 
                     value="${vessel?.especie || ''}">
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700">Capacidad (toneladas)</label>
              <input type="number" id="vessel-capacity" class="mt-1 block w-full border-gray-300 rounded-md shadow-sm" 
                     value="${vessel?.capacity_tons || ''}">
            </div>
            <div class="grid grid-cols-2 gap-4">
              <div>
                <label class="block text-sm font-medium text-gray-700">Latitud</label>
                <input type="number" step="any" id="vessel-lat" class="mt-1 block w-full border-gray-300 rounded-md shadow-sm" 
                       value="${vessel?.lat || ''}">
              </div>
              <div>
                <label class="block text-sm font-medium text-gray-700">Longitud</label>
                <input type="number" step="any" id="vessel-lon" class="mt-1 block w-full border-gray-300 rounded-md shadow-sm" 
                       value="${vessel?.lon || ''}">
              </div>
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700">Estado</label>
              <select id="vessel-status" class="mt-1 block w-full border-gray-300 rounded-md shadow-sm">
                <option value="en puerto" ${vessel?.status === 'en puerto' ? 'selected' : ''}>En Puerto</option>
                <option value="navegando" ${vessel?.status === 'navegando' ? 'selected' : ''}>Navegando</option>
                <option value="pescando" ${vessel?.status === 'pescando' ? 'selected' : ''}>Pescando</option>
              </select>
            </div>
          </form>
          <div class="px-6 py-4 border-t border-gray-200 flex justify-end space-x-3">
            <button type="button" onclick="main.closeVesselModal()" 
                    class="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50">
              Cancelar
            </button>
            <button type="button" onclick="main.saveVessel(${vessel?.id || 'null'})" 
                    class="px-4 py-2 bg-blue-600 border border-transparent rounded-md text-sm font-medium text-white hover:bg-blue-700">
              ${isEdit ? 'Actualizar' : 'Crear'}
            </button>
          </div>
        </div>
      </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', modalHTML);
  },

  // Cerrar modal de embarcación
  closeVesselModal() {
    const modal = document.getElementById('vessel-modal');
    if (modal) {
      modal.remove();
    }
  },

  // Guardar embarcación
  async saveVessel(vesselId) {
    const formData = {
      name: document.getElementById('vessel-name').value,
      imo_number: document.getElementById('vessel-imo').value,
      especie: document.getElementById('vessel-especie').value,
      capacity_tons: document.getElementById('vessel-capacity').value || null,
      lat: document.getElementById('vessel-lat').value || null,
      lon: document.getElementById('vessel-lon').value || null,
      status: document.getElementById('vessel-status').value
    };

    try {
      const url = vesselId ? `/api/vessels/${vesselId}/` : '/api/vessels/';
      const method = vesselId ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method: method,
        headers: {
          'Content-Type': 'application/json',
          'X-CSRFToken': window.CSRF_TOKEN
        },
        body: JSON.stringify(formData)
      });

      if (response.ok) {
        alert(vesselId ? 'Embarcación actualizada exitosamente' : 'Embarcación creada exitosamente');
        this.closeVesselModal();
        // Recargar datos
        await this.loadAndDisplayVessels(window.mapInstance);
      } else {
        throw new Error('Error al guardar la embarcación');
      }
    } catch (error) {
      console.error('Error saving vessel:', error);
      alert('Error al guardar la embarcación');
    }
  },

  // ===== FUNCIONES DE PUNTOS DE CAPTURA =====

  // Mostrar modal de punto de captura
  showPointModal(point = null) {
    const isEdit = point !== null;
    const title = isEdit ? 'Editar Punto de Captura' : 'Nuevo Punto de Captura';
    
    const modalHTML = `
      <div id="point-modal" class="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50">
        <div class="bg-white rounded-lg shadow-xl max-w-md w-full mx-4">
          <div class="px-6 py-4 border-b border-gray-200">
            <h3 class="text-lg font-medium text-gray-900">${title}</h3>
          </div>
          <form id="point-form" class="px-6 py-4 space-y-4">
            <div class="grid grid-cols-2 gap-4">
              <div>
                <label class="block text-sm font-medium text-gray-700">Latitud</label>
                <input type="number" step="any" id="point-lat" class="mt-1 block w-full border-gray-300 rounded-md shadow-sm" 
                       value="${point?.lat || ''}" required>
              </div>
              <div>
                <label class="block text-sm font-medium text-gray-700">Longitud</label>
                <input type="number" step="any" id="point-lon" class="mt-1 block w-full border-gray-300 rounded-md shadow-sm" 
                       value="${point?.lon || ''}" required>
              </div>
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700">Número de Capturas</label>
              <input type="number" id="point-captures" class="mt-1 block w-full border-gray-300 rounded-md shadow-sm" 
                     value="${point?.capture_count || 0}" min="0">
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700">Notas</label>
              <textarea id="point-notes" rows="3" class="mt-1 block w-full border-gray-300 rounded-md shadow-sm" 
                        placeholder="Información adicional sobre este punto...">${point?.metadata?.notes || ''}</textarea>
            </div>
          </form>
          <div class="px-6 py-4 border-t border-gray-200 flex justify-end space-x-3">
            <button type="button" onclick="main.closePointModal()" 
                    class="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50">
              Cancelar
            </button>
            <button type="button" onclick="main.savePoint(${point?.id || 'null'})" 
                    class="px-4 py-2 bg-green-600 border border-transparent rounded-md text-sm font-medium text-white hover:bg-green-700">
              ${isEdit ? 'Actualizar' : 'Crear'}
            </button>
          </div>
        </div>
      </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', modalHTML);
  },

  // Cerrar modal de punto
  closePointModal() {
    const modal = document.getElementById('point-modal');
    if (modal) {
      modal.remove();
    }
  },

  // Guardar punto de captura
  async savePoint(pointId) {
    const formData = {
      lat: parseFloat(document.getElementById('point-lat').value),
      lon: parseFloat(document.getElementById('point-lon').value),
      metadata: {
        captures: parseInt(document.getElementById('point-captures').value) || 0,
        notes: document.getElementById('point-notes').value
      }
    };

    try {
      const url = pointId ? `/api/company-points/${pointId}/` : '/api/company-points/';
      const method = pointId ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method: method,
        headers: {
          'Content-Type': 'application/json',
          'X-CSRFToken': window.CSRF_TOKEN
        },
        body: JSON.stringify(formData)
      });

      if (response.ok) {
        alert(pointId ? 'Punto actualizado exitosamente' : 'Punto creado exitosamente');
        this.closePointModal();
        // Recargar datos
        await this.loadAndDisplayCompanyPoints(window.mapInstance);
      } else {
        throw new Error('Error al guardar el punto');
      }
    } catch (error) {
      console.error('Error saving point:', error);
      alert('Error al guardar el punto de captura');
    }
  },

  // Editar punto de captura
  async editPoint(pointId) {
    try {
      const response = await fetch(`/api/company-points/${pointId}/`, {
        headers: { 'X-CSRFToken': window.CSRF_TOKEN }
      });
      
      if (!response.ok) {
        throw new Error('Error al cargar datos del punto');
      }
      
      const point = await response.json();
      this.showPointModal(point);
    } catch (error) {
      console.error('Error editing point:', error);
      alert('Error al cargar los datos del punto');
    }
  },

  // Eliminar punto de captura
  async deletePoint(pointId) {
    if (!confirm('¿Estás seguro de que quieres eliminar este punto de captura?')) {
      return;
    }

    try {
      const response = await fetch(`/api/company-points/${pointId}/`, {
        method: 'DELETE',
        headers: { 'X-CSRFToken': window.CSRF_TOKEN }
      });

      if (response.ok) {
        alert('Punto eliminado exitosamente');
        // Recargar datos
        await this.loadAndDisplayCompanyPoints(window.mapInstance);
      } else {
        throw new Error('Error al eliminar el punto');
      }
    } catch (error) {
      console.error('Error deleting point:', error);
      alert('Error al eliminar el punto de captura');
    }
  }
};

// Función global para mostrar modal de metadata
window.showMetadataModal = function(metadata) {
  // Crear modal si no existe
  let modal = document.getElementById('metadata-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'metadata-modal';
    modal.className = 'fixed inset-0 bg-black bg-opacity-50 z-50 hidden';
    modal.innerHTML = `
      <div class="flex items-center justify-center min-h-screen p-4">
        <div class="modal-content bg-white rounded-lg shadow-xl overflow-hidden">
          <div class="px-4 py-3 border-b border-gray-200 flex justify-between items-center">
            <h3 class="text-base font-semibold text-gray-900">Metadata del Punto</h3>
            <button onclick="window.hideMetadataModal()" class="text-gray-400 hover:text-gray-600">
              <i data-lucide="x" class="w-4 h-4"></i>
            </button>
          </div>
          <div class="p-4">
            <pre id="metadata-content" class="bg-gray-50 p-3 rounded text-xs font-mono"></pre>
          </div>
          <div class="px-4 py-3 border-t border-gray-200 flex justify-end">
            <button onclick="window.hideMetadataModal()" class="px-3 py-1.5 bg-gray-500 hover:bg-gray-600 text-white text-sm rounded">
              Cerrar
            </button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
  }

  // Mostrar metadata formateada
  const content = document.getElementById('metadata-content');
  content.textContent = JSON.stringify(metadata, null, 2);
  
  // Mostrar modal
  modal.classList.remove('hidden');
  
  // Reinicializar iconos de Lucide
  if (window.lucide) lucide.createIcons();
};

window.hideMetadataModal = function() {
  const modal = document.getElementById('metadata-modal');
  if (modal) {
    modal.classList.add('hidden');
  }
};

// Cerrar modal con ESC
document.addEventListener('keydown', function(e) {
  if (e.key === 'Escape') {
    window.hideMetadataModal();
  }
});

// Registrar módulo en el namespace global
if (window.BlumeHistory) {
  window.BlumeHistory.modules.main = main;
  console.log('📦 Módulo main cargado');
}

// Inicializar cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', () => {
  console.log('🚀 DOM cargado, inicializando aplicación...');
  main.init();
  
  // Inicializar iconos de Lucide
  if (typeof lucide !== 'undefined') {
    lucide.createIcons();
    console.log('✨ Iconos Lucide inicializados');
  }
});

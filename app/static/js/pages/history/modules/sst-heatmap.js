/**
 * Módulo SST Heatmap
 * Maneja la funcionalidad de mapas de calor de temperatura superficial del mar
 */
class SSTHeatmap {
  constructor(mapInstance) {
    this.map = mapInstance;
    this.currentData = null;
    this.zoneSelection = {
      active: false,
      bounds: null,
      modal: null
    };
    this.initialized = false;
    this.isClearing = false; // Bandera para prevenir bucles infinitos
  }

  /**
   * Inicializar el módulo SST
   */
  init() {
    if (this.initialized) return;
    
    console.log('Inicializando módulo SST Heatmap');
    
    this.setupUI();
    this.setupEventListeners();
    this.loadAvailableYears();
    
    this.initialized = true;
  }

  /**
   * Configurar interfaz de usuario
   */
  setupUI() {
    const loadBtn = document.getElementById('sst-load-btn');
    const yearSelector = document.getElementById('sst-year-selector');
    const yearLoading = document.getElementById('sst-year-loading');
    
    if (loadBtn) {
      loadBtn.disabled = true;
      loadBtn.className = 'w-full bg-gray-400 text-white px-3 py-1.5 rounded text-xs font-medium cursor-not-allowed';
      loadBtn.innerHTML = `
        <div class="flex items-center justify-center space-x-1">
          <div class="animate-spin rounded-full h-3 w-3 border border-white border-t-transparent"></div>
          <span>Preparando...</span>
        </div>
      `;
    }
    
    if (yearSelector) {
      yearSelector.disabled = true;
      yearSelector.innerHTML = '<option value="">Cargando...</option>';
    }
    
    if (yearLoading) {
      yearLoading.classList.remove('hidden');
    }
  }

  /**
   * Configurar eventos
   */
  setupEventListeners() {
    const loadBtn = document.getElementById('sst-load-btn');
    const clearBtn = document.getElementById('sst-clear-btn');
    const selectZoneBtn = document.getElementById('sst-select-zone-btn');
    const clearZoneBtn = document.getElementById('sst-clear-zone-btn');
    
    if (loadBtn) {
      loadBtn.addEventListener('click', () => this.loadData());
    }
    
    if (clearBtn) {
      clearBtn.addEventListener('click', () => this.clearAllData());
    }
    
    if (selectZoneBtn) {
      selectZoneBtn.addEventListener('click', () => this.openZoneSelector());
    }
    
    if (clearZoneBtn) {
      clearZoneBtn.addEventListener('click', () => this.clearZoneSelection());
    }
  }

  /**
   * Cargar años disponibles
   */
  loadAvailableYears() {
    // Array estático optimizado
    const availableYears = [1981, 1982, 1983, 1984, 1985];
    
    setTimeout(() => {
      const yearSelector = document.getElementById('sst-year-selector');
      const yearLoading = document.getElementById('sst-year-loading');
      const loadBtn = document.getElementById('sst-load-btn');
      
      if (yearLoading) {
        yearLoading.classList.add('hidden');
      }
      
      if (yearSelector) {
        yearSelector.innerHTML = '<option value="">Todos los años</option>';
        yearSelector.disabled = false;
        
        availableYears.forEach(year => {
          const option = document.createElement('option');
          option.value = year;
          option.textContent = year;
          yearSelector.appendChild(option);
        });
        
        yearSelector.value = 1981;
      }
      
      if (loadBtn) {
        loadBtn.disabled = false;
        loadBtn.className = 'w-full bg-blue-600 text-white px-3 py-1.5 rounded text-xs font-medium hover:bg-blue-700 transition-colors';
        loadBtn.innerHTML = `
          <div class="flex items-center justify-center space-x-1">
            <i data-lucide="thermometer" class="w-3 h-3"></i>
            <span>Cargar</span>
          </div>
        `;
        
        // Reinicializar iconos Lucide
        if (typeof lucide !== 'undefined') {
          lucide.createIcons();
        }
      }
      
      console.log(`${availableYears.length} años cargados`);
    }, 300);
  }

  /**
   * Cargar datos SST
   */
  async loadData() {
    const year = document.getElementById('sst-year-selector')?.value;
    const month = document.getElementById('sst-month-selector')?.value;
    
    console.log('🚀 Iniciando carga SST. Año:', year, 'Mes:', month);
    
    // Limpiar datos anteriores inmediatamente
    this.clearAllData();
    
    let url = '/api/sst-heatmap/';
    const params = new URLSearchParams();
    
    if (year) params.append('year', year);
    if (month) params.append('month', month);
    
    if (params.toString()) {
      url += '?' + params.toString();
    }
    
    // Agregar timestamp para evitar caché
    params.append('_t', Date.now().toString());
    url += (url.includes('?') ? '&' : '?') + params.toString();
    
    const loadingElement = document.getElementById('sst-loading');
    const loadBtn = document.getElementById('sst-load-btn');
    
    try {
      if (loadingElement) loadingElement.classList.remove('hidden');
      if (loadBtn) {
        loadBtn.disabled = true;
        loadBtn.innerHTML = `
          <div class="flex items-center justify-center space-x-1">
            <div class="animate-spin rounded-full h-3 w-3 border border-white border-t-transparent"></div>
            <span>Cargando</span>
          </div>
        `;
      }
      
      console.log('Fetching datos desde:', url);
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      const data = await response.json();
      console.log('Datos SST recibidos:', data);
      
      // Debug: Verificar estructura de datos
      if (data.features && data.features.length > 0) {
        console.log('🔍 DEBUG - Primera feature completa:', data.features[0]);
        console.log('🔍 DEBUG - Properties de primera feature:', data.features[0].properties);
        console.log('🔍 DEBUG - Metadatos completos:', data.metadata);
        
        // Verificar campos de temperatura específicamente
        const tempField = data.features[0].properties.temperature;
        const tempCelsius = data.features[0].properties.temp_celsius;
        const tempFormatted = data.features[0].properties.temp_formatted;
        
        console.log('🌡️ DEBUG - Campos de temperatura encontrados:', {
          temperature: tempField,
          temp_celsius: tempCelsius,
          temp_formatted: tempFormatted,
          year: data.features[0].properties.year,
          month: data.features[0].properties.month
        });
      }
      
      if (loadingElement) loadingElement.classList.add('hidden');
      
      if (data.features && data.features.length > 0) {
        console.log('Renderizando', data.features.length, 'features');
        this.renderHeatmap(data);
      } else {
        console.warn('No hay datos SST disponibles');
      }
      
    } catch (error) {
      console.error('Error cargando SST:', error);
      if (loadingElement) loadingElement.classList.add('hidden');
    } finally {
      if (loadBtn) {
        loadBtn.disabled = false;
        loadBtn.innerHTML = `
          <div class="flex items-center justify-center space-x-1">
            <i data-lucide="thermometer" class="w-3 h-3"></i>
            <span>Cargar</span>
          </div>
        `;
      }
    }
  }

  /**
   * Renderizar mapa de calor
   */
  renderHeatmap(data) {
    if (!this.map) return;
    
    console.log('🔄 Iniciando renderizado de mapa de calor...');
    console.log('Datos recibidos:', data.features?.length, 'features');
    
    // Verificar que los datos son válidos
    if (!data || !data.features || data.features.length === 0) {
      console.error('❌ Datos SST inválidos o vacíos');
      return;
    }
    
    // Limpiar completamente antes de renderizar nuevos datos
    console.log('🧹 Limpiando datos anteriores...');
    this.clearData();
    
    // Pausa más larga para asegurar limpieza completa
    setTimeout(() => {
      this.doRenderHeatmap(data);
    }, 200);
  }

  /**
   * Realizar el renderizado real del mapa de calor
   */
  doRenderHeatmap(data) {
    if (!this.map) return;
    
    console.log('🎨 Iniciando renderizado real...');
    this.currentData = data;
    
    const stats = data.metadata.statistics;
    const tempMin = stats.min;
    const tempMax = stats.max;
    const tempRange = tempMax - tempMin;
    
    console.log(`📊 Estadísticas de temperatura:`, {
      min: tempMin,
      max: tempMax,
      range: tempRange,
      avg: stats.avg
    });
    
    // Verificar algunos valores de temperatura de ejemplo
    const sampleTemps = data.features.slice(0, 10).map(f => ({
      temp: f.properties.temperature,
      type: typeof f.properties.temperature,
      coords: f.geometry.coordinates
    }));
    console.log('🌡️ Muestra de temperaturas:', sampleTemps);
    
    // Validar que todos los valores de temperatura son numéricos
    const invalidTemps = data.features.filter(f => 
      typeof f.properties.temperature !== 'number' || 
      isNaN(f.properties.temperature)
    );
    
    if (invalidTemps.length > 0) {
      console.warn(`⚠️ Encontrados ${invalidTemps.length} valores de temperatura inválidos`);
      console.log('Ejemplos de valores inválidos:', invalidTemps.slice(0, 3));
    }
    
    console.log(`🗺️ Renderizando ${data.features.length} puntos SST`);
    
    // Optimización para zoom bajo
    const currentZoom = this.map.getZoom();
    let dataToRender = data;
    
    if (currentZoom < 6 && data.features.length > 10000) {
      const step = Math.ceil(data.features.length / 5000);
      dataToRender = {
        ...data,
        features: data.features.filter((_, index) => index % step === 0)
      };
    }
    
    // Validar rango de temperatura válido
    if (tempRange <= 0) {
      console.error('❌ Rango de temperatura inválido:', {tempMin, tempMax, tempRange});
      alert('Error: Los datos de temperatura parecen estar corruptos. Intenta recargar.');
      return;
    }
    
    // Limpiar datos antes de agregar nuevos
    if (this.map.getSource('sst-heatmap')) {
      this.map.removeSource('sst-heatmap');
      console.log('🗑️ Fuente anterior removida');
    }
    
    // Agregar fuente
    console.log('📍 Agregando nueva fuente de datos...');
    this.map.addSource('sst-heatmap', {
      type: 'geojson',
      data: dataToRender
    });
    
    // Color expression - usar campo correcto de temperatura con mayor precisión
    const colorExpression = [
      'interpolate',
      ['linear'],
      ['get', 'temperature'],
      tempMin, '#000080',                    // Azul muy oscuro (más frío)
      tempMin + tempRange * 0.125, '#0066ff', // Azul
      tempMin + tempRange * 0.25, '#00ccff',  // Cian
      tempMin + tempRange * 0.375, '#00ffcc', // Verde-cian
      tempMin + tempRange * 0.5, '#00ff66',   // Verde (medio)
      tempMin + tempRange * 0.625, '#66ff00', // Verde-amarillo
      tempMin + tempRange * 0.75, '#ffcc00',  // Amarillo
      tempMin + tempRange * 0.875, '#ff6600', // Naranja
      tempMax, '#ff0000'                      // Rojo intenso (más caliente)
    ];
    
    console.log('🎨 Expresión de color configurada para rango:', `${tempMin.toFixed(4)}°C - ${tempMax.toFixed(4)}°C`);
    
    // Debug detallado de distribución de temperaturas
    const tempDistribution = this.analyzeTemperatureDistribution(data.features);
    console.log('📊 Distribución de temperaturas:', tempDistribution);
    
    // Verificar que la expresión de color tenga sentido
    console.log('🎨 Puntos de color:', {
      'Azul muy oscuro (mín)': tempMin.toFixed(4),
      'Azul (12.5%)': (tempMin + tempRange * 0.125).toFixed(4),
      'Cian (25%)': (tempMin + tempRange * 0.25).toFixed(4),
      'Verde-cian (37.5%)': (tempMin + tempRange * 0.375).toFixed(4),
      'Verde (50%)': (tempMin + tempRange * 0.5).toFixed(4),
      'Verde-amarillo (62.5%)': (tempMin + tempRange * 0.625).toFixed(4),
      'Amarillo (75%)': (tempMin + tempRange * 0.75).toFixed(4),
      'Naranja (87.5%)': (tempMin + tempRange * 0.875).toFixed(4),
      'Rojo (máx)': tempMax.toFixed(4)
    });
    
    // Capas
    this.addHeatmapLayers(colorExpression, tempMin, tempMax, tempRange);
    this.setupPopups();
    this.updateStatistics(stats);
  }

  /**
   * Agregar capas del mapa de calor
   */
  addHeatmapLayers(colorExpression, tempMin, tempMax, tempRange) {
    // Puntos
    this.map.addLayer({
      id: 'sst-points',
      type: 'circle',
      source: 'sst-heatmap',
      paint: {
        'circle-radius': [
          'interpolate',
          ['exponential', 2],
          ['zoom'],
          4, 1,
          6, 2,
          8, 3,
          10, 4,
          12, 6,
          14, 8
        ],
        'circle-color': colorExpression,
        'circle-opacity': [
          'interpolate',
          ['linear'],
          ['zoom'],
          4, 0.6,
          8, 0.8,
          12, 0.9
        ],
        'circle-stroke-width': [
          'interpolate',
          ['linear'],
          ['zoom'],
          8, 0,
          10, 0.5,
          12, 1
        ],
        'circle-stroke-color': '#ffffff',
        'circle-stroke-opacity': 0.8
      }
    });
    
    // Heatmap
    this.map.addLayer({
      id: 'sst-heatmap-layer',
      type: 'heatmap',
      source: 'sst-heatmap',
      maxzoom: 8,
      paint: {
        'heatmap-weight': [
          'interpolate',
          ['linear'],
          ['get', 'temperature'],
          tempMin, 0.1,
          tempMax, 1
        ],
        'heatmap-intensity': [
          'interpolate',
          ['linear'],
          ['zoom'],
          4, 0.8,
          7, 1,
          8, 0.5
        ],
        'heatmap-color': [
          'interpolate',
          ['linear'],
          ['heatmap-density'],
          0, 'rgba(0, 102, 255, 0)',
          0.1, 'rgba(0, 102, 255, 0.6)',
          0.3, 'rgba(0, 204, 255, 0.7)',
          0.5, 'rgba(0, 255, 102, 0.8)',
          0.7, 'rgba(255, 204, 0, 0.9)',
          1, 'rgba(255, 51, 0, 1)'
        ],
        'heatmap-radius': [
          'interpolate',
          ['linear'],
          ['zoom'],
          4, 20,
          6, 25,
          8, 15
        ],
        'heatmap-opacity': [
          'interpolate',
          ['linear'],
          ['zoom'],
          4, 0.9,
          7, 0.7,
          8, 0.2
        ]
      }
    });
  }

  /**
   * Configurar popups
   */
  setupPopups() {
    // Crear un popup reutilizable para hover
    this.hoverPopup = new mapboxgl.Popup({
      closeButton: false,
      closeOnClick: false,
      className: 'sst-hover-popup'
    });
    
    // Variables para controlar el hover
    this.hoverTimeout = null;
    this.isHovering = false;

    // Click popup (detallado)
    this.map.on('click', 'sst-points', (e) => {
      const coordinates = e.features[0].geometry.coordinates.slice();
      const props = e.features[0].properties;
      
      new mapboxgl.Popup()
        .setLngLat(coordinates)
        .setHTML(`
          <div class="p-3 text-sm">
            <h4 class="font-semibold mb-2">Temperatura del Mar</h4>
            <div class="space-y-1">
              <div><strong>Temperatura:</strong> ${props.temperature ? props.temperature.toFixed(4) : 'N/A'}°C</div>
              <div><strong>Fecha:</strong> ${props.month || 'N/A'}/${props.year || 'N/A'}</div>
              <div><strong>Coordenadas:</strong></div>
              <div class="text-xs text-gray-500 ml-2">
                Lat: ${coordinates[1].toFixed(6)}<br>
                Lon: ${coordinates[0].toFixed(6)}
              </div>
              <div class="text-xs text-gray-400 mt-2">
                ID: ${props.id} | Punto: ${props.point_id}
              </div>
            </div>
          </div>
        `)
        .addTo(this.map);
    });

    // Hover popup con delay para evitar parpadeo
    this.map.on('mouseenter', 'sst-points', (e) => {
      // Cancelar cualquier timeout pendiente
      if (this.hoverTimeout) {
        clearTimeout(this.hoverTimeout);
        this.hoverTimeout = null;
      }
      
      this.map.getCanvas().style.cursor = 'pointer';
      this.isHovering = true;
      
      const coordinates = e.features[0].geometry.coordinates.slice();
      const props = e.features[0].properties;
      
      // Mostrar popup inmediatamente
      this.hoverPopup
        .setLngLat(coordinates)
        .setHTML(`${props.temperature ? props.temperature.toFixed(3) : 'N/A'}°C`)
        .addTo(this.map);
    });

    this.map.on('mouseleave', 'sst-points', () => {
      this.isHovering = false;
      this.map.getCanvas().style.cursor = '';
      
      // Agregar delay antes de ocultar el popup
      this.hoverTimeout = setTimeout(() => {
        if (!this.isHovering) {
          this.hoverPopup.remove();
        }
      }, 100); // 100ms de delay
    });

    // También manejar cuando el mouse entra al popup
    this.map.on('mousemove', 'sst-points', (e) => {
      if (this.hoverTimeout) {
        clearTimeout(this.hoverTimeout);
        this.hoverTimeout = null;
      }
      
      // Actualizar posición del popup si es necesario
      const coordinates = e.features[0].geometry.coordinates.slice();
      const props = e.features[0].properties;
      
      this.hoverPopup
        .setLngLat(coordinates)
        .setHTML(`${props.temperature ? props.temperature.toFixed(3) : 'N/A'}°C`);
    });
  }

  /**
   * Actualizar estadísticas
   */
  updateStatistics(stats) {
    // Usar más decimales para mejor precisión en la visualización
    document.getElementById('sst-min').textContent = `${stats.min.toFixed(3)}°C`;
    document.getElementById('sst-max').textContent = `${stats.max.toFixed(3)}°C`;
    document.getElementById('sst-avg').textContent = `${stats.avg.toFixed(3)}°C`;
    document.getElementById('sst-count').textContent = stats.count.toLocaleString();
    document.getElementById('sst-stats')?.classList.remove('hidden');
    document.getElementById('sst-legend')?.classList.remove('hidden');
    
    console.log('📊 Estadísticas actualizadas:', {
      min: stats.min.toFixed(6),
      max: stats.max.toFixed(6),
      avg: stats.avg.toFixed(6),
      count: stats.count
    });
  }

  /**
   * Limpiar datos (método interno)
   */
  clearData() {
    if (!this.map) return;
    
    console.log('🧹 Iniciando limpieza completa de datos...');
    
    // Limpiar timeouts de hover
    if (this.hoverTimeout) {
      clearTimeout(this.hoverTimeout);
      this.hoverTimeout = null;
    }
    
    // Limpiar hover popup
    if (this.hoverPopup) {
      this.hoverPopup.remove();
    }
    
    this.isHovering = false;
    
    // Lista completa de capas que pueden existir
    const layersToRemove = [
      'sst-heatmap-layer', 
      'sst-points',
      'sst-zone-circles',
      'sst-zone-cold-extreme',
      'sst-zone-hot-extreme',
      'zone-highlight',
      'zone-selection-corners', 
      'zone-selection-border', 
      'zone-selection-fill'
    ];
    
    // Lista completa de sources que pueden existir
    const sourcesToRemove = [
      'sst-heatmap',
      'sst-zone-data',
      'zone-highlight',
      'zone-selection'
    ];
    
    // Remover todas las capas primero
    layersToRemove.forEach(layerId => {
      try {
        if (this.map.getLayer(layerId)) {
          this.map.removeLayer(layerId);
          console.log(`✅ Removida capa: ${layerId}`);
        }
      } catch (error) {
        console.warn(`⚠️ Error removiendo capa ${layerId}:`, error);
      }
    });
    
    // Esperar un momento antes de remover sources
    setTimeout(() => {
      // Remover todas las fuentes
      sourcesToRemove.forEach(sourceId => {
        try {
          if (this.map.getSource(sourceId)) {
            this.map.removeSource(sourceId);
            console.log(`✅ Removida fuente: ${sourceId}`);
          }
        } catch (error) {
          console.warn(`⚠️ Error removiendo fuente ${sourceId}:`, error);
        }
      });
    }, 50);
    
    // Limpiar referencia de datos
    this.currentData = null;
    
    // Ocultar UI de estadísticas
    document.getElementById('sst-stats')?.classList.add('hidden');
    document.getElementById('sst-legend')?.classList.add('hidden');
    
    console.log('✅ Limpieza de datos completada');
  }

  /**
   * Abrir selector de zona
   */
  openZoneSelector() {
    console.log('🗺️ Abriendo selector de zona...');
    
    // Verificar que ZoneSelector esté disponible
    if (typeof window.zoneSelector === 'undefined' || !window.zoneSelector) {
      console.error('❌ ZoneSelector no está disponible');
      alert('Error: El selector de zona no está disponible');
      return;
    }
    
    // Abrir el selector con callback
    window.zoneSelector.open((bounds) => {
      console.log('📍 Zona seleccionada:', bounds);
      this.handleZoneSelection(bounds);
    });
  }

  /**
   * Manejar selección de zona
   */
  handleZoneSelection(bounds) {
    console.log('🎯 Procesando selección de zona:', bounds);
    
    if (!bounds) {
      console.warn('⚠️ Bounds no válidos:', bounds);
      alert('Error: No se pudo obtener las coordenadas de la zona seleccionada.');
      return;
    }
    
    if (!this.currentData || !this.currentData.features || this.currentData.features.length === 0) {
      console.warn('⚠️ No hay datos SST disponibles');
      alert('No hay datos SST cargados. Por favor, carga datos primero.');
      return;
    }

    console.log('📊 Filtrando datos en zona:', {
      north: bounds.north,
      south: bounds.south,
      west: bounds.west,
      east: bounds.east,
      totalFeatures: this.currentData.features.length
    });

    // Filtrar datos SST dentro de la zona
    const filteredData = this.currentData.features.filter(feature => {
      const coords = feature.geometry.coordinates;
      const lat = coords[1];
      const lon = coords[0];
      
      const inZone = lat >= bounds.south &&
                     lat <= bounds.north &&
                     lon >= bounds.west &&
                     lon <= bounds.east;
      
      return inZone;
    });

    console.log(`📊 Encontrados ${filteredData.length} puntos en la zona seleccionada de ${this.currentData.features.length} totales`);

    if (filteredData.length === 0) {
      alert(`No se encontraron puntos de temperatura en la zona seleccionada.\n\nZona: ${bounds.north.toFixed(4)}, ${bounds.west.toFixed(4)} a ${bounds.south.toFixed(4)}, ${bounds.east.toFixed(4)}`);
      return;
    }

    // Limpiar mapa completamente
    console.log('🧹 Limpiando mapa para mostrar solo zona seleccionada...');
    this.clearHeatmap();
    
    // Renderizar solo los datos de la zona con colores optimizados
    this.renderZoneHeatmap(filteredData, bounds);
    
    // Hacer zoom a la zona
    this.zoomToZone(bounds);
    
    // Calcular y mostrar estadísticas específicas de la zona
    const stats = this.calculateZoneStats(filteredData);
    this.displayZoneStats(stats);
    
    // Destacar el borde de la zona en el mapa principal
    this.highlightZoneOnMap(bounds);
    
    // Actualizar información
    this.updateDataInfo(`Zona seleccionada: ${filteredData.length} de ${this.currentData.features.length} puntos`);
    
    console.log('✅ Análisis de zona completado');
  }

  /**
   * Calcular estadísticas de la zona
   */
  calculateZoneStats(data) {
    const temperatures = data.map(feature => feature.properties.temperature);
    
    const min = Math.min(...temperatures);
    const max = Math.max(...temperatures);
    const avg = temperatures.reduce((sum, temp) => sum + temp, 0) / temperatures.length;
    
    return {
      min: min.toFixed(4),
      max: max.toFixed(4), 
      avg: avg.toFixed(4),
      count: data.length,
      // Valores numéricos para cálculos
      minValue: min,
      maxValue: max,
      avgValue: avg
    };
  }

  /**
   * Mostrar estadísticas de zona
   */
  displayZoneStats(stats) {
    const statsContainer = document.getElementById('sst-zone-stats');
    const placeholder = document.getElementById('sst-zone-placeholder');
    
    if (statsContainer && placeholder) {
      // Mostrar estadísticas
      statsContainer.classList.remove('hidden');
      placeholder.classList.add('hidden');
      
      // Actualizar valores
      document.getElementById('zone-min').textContent = `${stats.min}°C`;
      document.getElementById('zone-max').textContent = `${stats.max}°C`;
      document.getElementById('zone-avg').textContent = `${stats.avg}°C`;
      document.getElementById('zone-count').textContent = stats.count;
      
      console.log('📊 Estadísticas de zona mostradas:', stats);
    }
  }

  /**
   * Destacar zona en el mapa principal (opcional)
   */
  highlightZoneOnMap(bounds) {
    if (!this.map) return;
    
    try {
      // Remover highlight anterior si existe
      if (this.map.getLayer('zone-highlight')) {
        this.map.removeLayer('zone-highlight');
      }
      if (this.map.getSource('zone-highlight')) {
        this.map.removeSource('zone-highlight');
      }
      
      // Crear polígono de la zona
      const zonePolygon = {
        type: 'Feature',
        geometry: {
          type: 'Polygon',
          coordinates: [[
            [bounds.west, bounds.north],
            [bounds.east, bounds.north],
            [bounds.east, bounds.south],
            [bounds.west, bounds.south],
            [bounds.west, bounds.north]
          ]]
        }
      };
      
      // Agregar al mapa
      this.map.addSource('zone-highlight', {
        type: 'geojson',
        data: zonePolygon
      });
      
      this.map.addLayer({
        id: 'zone-highlight',
        type: 'line',
        source: 'zone-highlight',
        paint: {
          'line-color': '#00ff00',
          'line-width': 3,
          'line-dasharray': [2, 2]
        }
      });
      
      console.log('🎯 Zona destacada en el mapa principal');
    } catch (error) {
      console.error('❌ Error destacando zona:', error);
    }
  }

  /**
   * Limpiar selección de zona
   */
  clearZoneSelection() {
    console.log('🧹 Limpiando selección de zona...');
    
    // Prevenir bucles infinitos
    if (this.isClearing) {
      console.log('⚠️ Ya se está limpiando, evitando bucle infinito');
      return;
    }
    
    this.isClearing = true;
    
    if (this.map) {
      // Remover todas las capas de zona
      const layersToRemove = [
        'zone-highlight',
        'zone-selection-corners', 
        'zone-selection-border', 
        'zone-selection-fill',
        'sst-zone-circles',
        'sst-zone-cold-extreme',
        'sst-zone-hot-extreme'
      ];
      
      layersToRemove.forEach(layerId => {
        if (this.map.getLayer(layerId)) {
          this.map.removeLayer(layerId);
        }
      });
      
      // Remover sources de zona
      const sourcesToRemove = ['zone-highlight', 'zone-selection', 'sst-zone-data'];
      sourcesToRemove.forEach(sourceId => {
        if (this.map.getSource(sourceId)) {
          this.map.removeSource(sourceId);
        }
      });
    }
    
    // Ocultar estadísticas y mostrar placeholder
    const statsContainer = document.getElementById('sst-zone-stats');
    const placeholder = document.getElementById('sst-zone-placeholder');
    
    if (statsContainer) {
      statsContainer.classList.add('hidden');
    }
    
    if (placeholder) {
      placeholder.classList.remove('hidden');
    }
    
    // Limpiar valores de estadísticas
    const statElements = ['zone-min', 'zone-max', 'zone-avg', 'zone-count'];
    statElements.forEach(id => {
      const element = document.getElementById(id);
      if (element) element.textContent = '--';
    });
    
    console.log('✅ Selección de zona limpiada');
  }

  /**
   * Dibujar zona en el mapa principal
   */
  drawZoneOnMap(bounds) {
    if (!this.map) return;
    
    this.clearZoneSelection();
    
    const [west, south, east, north] = bounds;
    
    const coords = [
      [west, south],  // SW
      [east, south],  // SE
      [east, north],  // NE
      [west, north],  // NW
      [west, south]   // Close
    ];
    
    const zoneGeoJSON = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          geometry: {
            type: 'Polygon',
            coordinates: [coords]
          }
        },
        // Esquinas como puntos
        {
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [west, south] }
        },
        {
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [east, south] }
        },
        {
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [east, north] }
        },
        {
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [west, north] }
        }
      ]
    };
    
    // Agregar fuente
    this.map.addSource('zone-selection', {
      type: 'geojson',
      data: zoneGeoJSON
    });
    
    // Capas de visualización
    this.map.addLayer({
      id: 'zone-selection-fill',
      type: 'fill',
      source: 'zone-selection',
      filter: ['==', '$type', 'Polygon'],
      paint: {
        'fill-color': '#3b82f6',
        'fill-opacity': 0.15
      }
    });
    
    this.map.addLayer({
      id: 'zone-selection-border',
      type: 'line',
      source: 'zone-selection',
      filter: ['==', '$type', 'Polygon'],
      paint: {
        'line-color': '#3b82f6',
        'line-width': 2,
        'line-dasharray': [5, 5],
        'line-opacity': 0.8
      }
    });
    
    this.map.addLayer({
      id: 'zone-selection-corners',
      type: 'circle',
      source: 'zone-selection',
      filter: ['==', '$type', 'Point'],
      paint: {
        'circle-radius': 4,
        'circle-color': '#3b82f6',
        'circle-stroke-width': 2,
        'circle-stroke-color': '#ffffff',
        'circle-opacity': 0.9
      }
    });
    
    this.zoneSelection.bounds = bounds;
    console.log('Zona dibujada en el mapa');
  }

  /**
   * Centrar el mapa en la zona
   */
  centerMapOnZone(bounds) {
    if (!this.map) return;
    
    const [west, south, east, north] = bounds;
    
    // Calcular centro y zoom apropiado
    const centerLng = (west + east) / 2;
    const centerLat = (south + north) / 2;
    
    // Calcular zoom basado en el tamaño de la zona
    const lngDiff = Math.abs(east - west);
    const latDiff = Math.abs(north - south);
    const maxDiff = Math.max(lngDiff, latDiff);
    
    let zoom = 8; // zoom por defecto
    if (maxDiff > 10) zoom = 5;
    else if (maxDiff > 5) zoom = 6;
    else if (maxDiff > 2) zoom = 7;
    else if (maxDiff > 1) zoom = 8;
    else if (maxDiff > 0.5) zoom = 9;
    else zoom = 10;
    
    // Animar hacia la zona
    this.map.flyTo({
      center: [centerLng, centerLat],
      zoom: zoom,
      duration: 2000,
      essential: true
    });
    
    console.log(`Mapa centrado en zona: [${centerLng.toFixed(3)}, ${centerLat.toFixed(3)}] zoom: ${zoom}`);
  }

  /**
   * Analizar zona seleccionada
   */
  analyzeZone(bounds) {
    if (!this.currentData) {
      console.log('No hay datos SST cargados para analizar');
      return;
    }
    
    const [west, south, east, north] = bounds;
    
    const pointsInZone = this.currentData.features.filter(feature => {
      const [lng, lat] = feature.geometry.coordinates;
      return lng >= west && lng <= east && lat >= south && lat <= north;
    });
    
    if (pointsInZone.length === 0) {
      console.warn('No hay puntos en la zona seleccionada');
      document.getElementById('sst-zone-stats')?.classList.add('hidden');
      return;
    }
    
    // Usar el campo correcto para temperatura
    const temperatures = pointsInZone.map(f => {
      return parseFloat(f.properties.temperature);
    }).filter(temp => !isNaN(temp));
    
    if (temperatures.length === 0) {
      console.warn('No se encontraron temperaturas válidas en la zona');
      document.getElementById('sst-zone-stats')?.classList.add('hidden');
      return;
    }
    
    const stats = {
      min: Math.min(...temperatures),
      max: Math.max(...temperatures),
      avg: temperatures.reduce((a, b) => a + b, 0) / temperatures.length,
      count: temperatures.length
    };
    
    // Actualizar UI
    const minEl = document.getElementById('zone-min');
    const maxEl = document.getElementById('zone-max');
    const avgEl = document.getElementById('zone-avg');
    const countEl = document.getElementById('zone-count');
    const statsEl = document.getElementById('sst-zone-stats');
    
    if (minEl) minEl.textContent = `${stats.min.toFixed(1)}°C`;
    if (maxEl) maxEl.textContent = `${stats.max.toFixed(1)}°C`;
    if (avgEl) avgEl.textContent = `${stats.avg.toFixed(1)}°C`;
    if (countEl) countEl.textContent = stats.count.toLocaleString();
    if (statsEl) statsEl.classList.remove('hidden');
    
    console.log('Zona analizada:', stats);
    console.log(`Zona: ${temperatures.length} puntos válidos de ${pointsInZone.length} totales`);
  }

  /**
   * Renderizar mapa de calor solo para la zona seleccionada
   */
  renderZoneHeatmap(data, bounds) {
    if (!this.map || !data || data.length === 0) return;

    console.log(`🗺️ Renderizando ${data.length} puntos en zona seleccionada`);

    // Calcular rango de temperatura ESPECÍFICO de la zona para máximo contraste
    const temperatures = data.map(feature => feature.properties.temperature);
    const minTemp = Math.min(...temperatures);
    const maxTemp = Math.max(...temperatures);
    const tempRange = maxTemp - minTemp;
    
    console.log(`🌡️ Rango de temperatura ESPECÍFICO de la zona:`, {
      min: minTemp.toFixed(4),
      max: maxTemp.toFixed(4),
      range: tempRange.toFixed(4),
      totalPoints: data.length
    });

    // Si el rango es muy pequeño, expandirlo ligeramente para mejor visualización
    let adjustedMin = minTemp;
    let adjustedMax = maxTemp;
    let adjustedRange = tempRange;
    
    if (tempRange < 0.1) {
      const padding = Math.max(0.05, tempRange * 0.1);
      adjustedMin = minTemp - padding;
      adjustedMax = maxTemp + padding;
      adjustedRange = adjustedMax - adjustedMin;
      console.log(`🔧 Rango expandido para mejor visualización: ${adjustedMin.toFixed(4)} - ${adjustedMax.toFixed(4)}`);
    }

    // Crear features con temperatura normalizada ESPECÍFICA de la zona
    const features = data.map(feature => ({
      ...feature,
      properties: {
        ...feature.properties,
        // Normalizar temperatura SOLO basada en el rango de la zona
        normalizedTemp: adjustedRange > 0 ? (feature.properties.temperature - adjustedMin) / adjustedRange : 0.5,
        // Mantener temperatura original para referencia
        originalTemp: feature.properties.temperature,
        zoneMin: adjustedMin,
        zoneMax: adjustedMax
      }
    }));

    // Crear source de datos para la zona
    const sourceId = 'sst-zone-data';
    if (this.map.getSource(sourceId)) {
      this.map.removeSource(sourceId);
    }

    this.map.addSource(sourceId, {
      type: 'geojson',
      data: {
        type: 'FeatureCollection',
        features: features
      }
    });

    // Capa principal con colores optimizados para la zona
    const layerId = 'sst-zone-circles';
    if (this.map.getLayer(layerId)) {
      this.map.removeLayer(layerId);
    }

    this.map.addLayer({
      id: layerId,
      type: 'circle',
      source: sourceId,
      paint: {
        'circle-radius': [
          'interpolate',
          ['linear'],
          ['zoom'],
          4, 4,
          8, 8,
          12, 16
        ],
        'circle-color': [
          'interpolate',
          ['linear'],
          ['get', 'normalizedTemp'],
          0, '#000080',      // Azul muy oscuro (más frío en la zona)
          0.125, '#0066ff',  // Azul
          0.25, '#00ccff',   // Cian
          0.375, '#00ffcc',  // Verde-cian
          0.5, '#00ff66',    // Verde (medio)
          0.625, '#66ff00',  // Verde-amarillo
          0.75, '#ffcc00',   // Amarillo
          0.875, '#ff6600',  // Naranja
          1, '#ff0000'       // Rojo intenso (más caliente en la zona)
        ],
        'circle-opacity': 0.9,
        'circle-stroke-width': [
          'interpolate',
          ['linear'],
          ['zoom'],
          4, 1,
          8, 2,
          12, 3
        ],
        'circle-stroke-color': [
          'case',
          ['<', ['get', 'normalizedTemp'], 0.3], '#ffffff', // Borde blanco para fríos
          '#000000' // Borde negro para calientes
        ],
        'circle-stroke-opacity': 0.8
      }
    });

    // Agregar efectos especiales para temperaturas extremas de la zona
    this.addExtremeTemperatureEffects(sourceId, adjustedMin, adjustedMax);

    // ⭐ IMPORTANTE: Agregar hover a la zona seleccionada
    this.setupZoneHoverEvents(layerId);

    // Actualizar leyenda con los rangos específicos de la zona
    this.updateLegend(adjustedMin, adjustedMax);

    console.log('✅ Mapa de calor de zona renderizado con escala específica');
  }

  /**
   * Configurar eventos hover para zonas seleccionadas
   */
  setupZoneHoverEvents(layerId) {
    console.log(`🎯 Configurando hover events para capa: ${layerId}`);

    // Click popup (detallado) para zonas
    this.map.on('click', layerId, (e) => {
      const coordinates = e.features[0].geometry.coordinates.slice();
      const props = e.features[0].properties;
      
      new mapboxgl.Popup()
        .setLngLat(coordinates)
        .setHTML(`
          <div class="p-3 text-sm">
            <h4 class="font-semibold mb-2">📍 Zona Seleccionada</h4>
            <div class="space-y-1">
              <div><strong>Temperatura:</strong> ${props.temperature ? props.temperature.toFixed(4) : 'N/A'}°C</div>
              <div><strong>Fecha:</strong> ${props.month || 'N/A'}/${props.year || 'N/A'}</div>
              <div><strong>Rango Zona:</strong> ${props.zoneMin ? props.zoneMin.toFixed(2) : 'N/A'}°C - ${props.zoneMax ? props.zoneMax.toFixed(2) : 'N/A'}°C</div>
              <div><strong>Coordenadas:</strong></div>
              <div class="text-xs text-gray-500 ml-2">
                Lat: ${coordinates[1].toFixed(6)}<br>
                Lon: ${coordinates[0].toFixed(6)}
              </div>
              <div class="text-xs text-blue-600 mt-2">
                🎯 Punto en zona específica
              </div>
            </div>
          </div>
        `)
        .addTo(this.map);
    });

    // Hover popup para zonas
    this.map.on('mouseenter', layerId, (e) => {
      // Cancelar cualquier timeout pendiente
      if (this.hoverTimeout) {
        clearTimeout(this.hoverTimeout);
        this.hoverTimeout = null;
      }
      
      this.map.getCanvas().style.cursor = 'pointer';
      this.isHovering = true;
      
      const coordinates = e.features[0].geometry.coordinates.slice();
      const props = e.features[0].properties;
      
      // Mostrar popup con diseño específico para zona
      this.hoverPopup
        .setLngLat(coordinates)
        .setHTML(`
          <div class="text-center">
            <div class="font-bold text-blue-400">🎯 ZONA</div>
            <div class="font-bold">${props.temperature ? props.temperature.toFixed(3) : 'N/A'}°C</div>
          </div>
        `)
        .addTo(this.map);
    });

    this.map.on('mouseleave', layerId, () => {
      this.isHovering = false;
      this.map.getCanvas().style.cursor = '';
      
      // Agregar delay antes de ocultar el popup
      this.hoverTimeout = setTimeout(() => {
        if (!this.isHovering) {
          this.hoverPopup.remove();
        }
      }, 100);
    });

    // Actualizar popup al mover mouse
    this.map.on('mousemove', layerId, (e) => {
      if (this.hoverTimeout) {
        clearTimeout(this.hoverTimeout);
        this.hoverTimeout = null;
      }
      
      const coordinates = e.features[0].geometry.coordinates.slice();
      const props = e.features[0].properties;
      
      this.hoverPopup
        .setLngLat(coordinates)
        .setHTML(`
          <div class="text-center">
            <div class="font-bold text-blue-400">🎯 ZONA</div>
            <div class="font-bold">${props.temperature ? props.temperature.toFixed(3) : 'N/A'}°C</div>
          </div>
        `);
    });
  }

  /**
   * Agregar efectos para temperaturas extremas
   */
  addExtremeTemperatureEffects(sourceId, minTemp, maxTemp) {
    const tempRange = maxTemp - minTemp;
    if (tempRange <= 0) return;

    // Capa para temperaturas muy frías (10% más frías)
    const coldLayerId = 'sst-zone-cold-extreme';
    if (this.map.getLayer(coldLayerId)) {
      this.map.removeLayer(coldLayerId);
    }

    this.map.addLayer({
      id: coldLayerId,
      type: 'circle',
      source: sourceId,
      filter: ['<', ['get', 'normalizedTemp'], 0.1],
      paint: {
        'circle-radius': [
          'interpolate',
          ['linear'],
          ['zoom'],
          4, 6,
          8, 10,
          12, 18
        ],
        'circle-color': '#0066ff',
        'circle-opacity': 0.4,
        'circle-stroke-width': 3,
        'circle-stroke-color': '#ffffff',
        'circle-stroke-opacity': 0.9
      }
    });

    // Capa para temperaturas muy calientes (10% más calientes)
    const hotLayerId = 'sst-zone-hot-extreme';
    if (this.map.getLayer(hotLayerId)) {
      this.map.removeLayer(hotLayerId);
    }

    this.map.addLayer({
      id: hotLayerId,
      type: 'circle',
      source: sourceId,
      filter: ['>', ['get', 'normalizedTemp'], 0.9],
      paint: {
        'circle-radius': [
          'interpolate',
          ['linear'],
          ['zoom'],
          4, 6,
          8, 10,
          12, 18
        ],
        'circle-color': '#ff3300',
        'circle-opacity': 0.5,
        'circle-stroke-width': 3,
        'circle-stroke-color': '#ffff00',
        'circle-stroke-opacity': 1.0
      }
    });
  }

  /**
   * Hacer zoom a la zona seleccionada
   */
  zoomToZone(bounds) {
    if (!this.map) return;

    console.log('🔍 Haciendo zoom a la zona seleccionada:', bounds);

    // Crear bounds de Mapbox
    const mapboxBounds = new mapboxgl.LngLatBounds(
      [bounds.west, bounds.south],
      [bounds.east, bounds.north]
    );

    // Hacer zoom con padding
    this.map.fitBounds(mapboxBounds, {
      padding: 80,
      maxZoom: 10,
      duration: 1500
    });
  }

  /**
   * Limpiar solo el mapa de calor (mantener otros datos)
   */
  clearHeatmap() {
    if (!this.map) return;
    
    const layersToRemove = [
      'sst-heatmap-layer', 
      'sst-points', 
      'sst-zone-circles',
      'sst-zone-cold-extreme',
      'sst-zone-hot-extreme'
    ];
    
    layersToRemove.forEach(layerId => {
      if (this.map.getLayer(layerId)) {
        this.map.removeLayer(layerId);
      }
    });
    
    const sourcesToRemove = ['sst-heatmap', 'sst-zone-data'];
    sourcesToRemove.forEach(sourceId => {
      if (this.map.getSource(sourceId)) {
        this.map.removeSource(sourceId);
      }
    });
    
    console.log('Mapa de calor limpiado');
  }

  /**
   * Actualizar leyenda con nuevos rangos
   */
  updateLegend(minTemp, maxTemp) {
    const legendContainer = document.getElementById('sst-legend');
    const minElement = document.getElementById('legend-min');
    const maxElement = document.getElementById('legend-max');
    
    if (legendContainer) {
      legendContainer.classList.remove('hidden');
    }
    
    if (minElement) {
      minElement.textContent = `${minTemp.toFixed(1)}°C`;
    }
    
    if (maxElement) {
      maxElement.textContent = `${maxTemp.toFixed(1)}°C`;
    }
    
    console.log(`📊 Leyenda actualizada: ${minTemp.toFixed(1)}°C - ${maxTemp.toFixed(1)}°C`);
  }

  /**
   * Actualizar información de datos
   */
  updateDataInfo(message) {
    const infoElement = document.getElementById('sst-data-info');
    if (infoElement) {
      infoElement.textContent = message;
    }
  }

  /**
   * Limpiar todos los datos (método para usar desde botones)
   */
  clearAllData() {
    console.log('🧹 Limpiando todos los datos SST...');
    
    // Limpiar datos principales
    this.clearData();
    
    // Limpiar selección de zona
    this.clearZoneSelection();
    
    console.log('✅ Todos los datos SST limpiados');
  }

  /**
   * Método de ejemplo para exportar datos
   */
  async exportData() {
    if (!this.currentData || !this.currentData.features || this.currentData.features.length === 0) {
      alert('No hay datos para exportar. Asegúrate de que los datos SST estén cargados y visibles en el mapa.');
      return;
    }
    
    // Transformar datos a formato CSV
    const csvRows = [];
    const headers = ['Longitud', 'Latitud', 'Temperatura', 'Fecha', 'Hora'];
    csvRows.push(headers.join(','));
    
    this.currentData.features.forEach(feature => {
      const props = feature.properties;
      const coords = feature.geometry.coordinates;
      const row = [
        coords[0].toFixed(6),
        coords[1].toFixed(6),
        props.temperature !== undefined ? props.temperature.toFixed(4) : 'N/A',
        `${props.year || 'N/A'}-${props.month || 'N/A'}`,
        'N/A'
      ];
      csvRows.push(row.join(','));
    });
    
    const csvString = csvRows.join('\n');
    
    // Crear archivo Blob y descargar
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.setAttribute('href', url);
    a.setAttribute('download', `datos_sst_${new Date().toISOString().slice(0, 10)}.csv`);
    a.style.visibility = 'hidden';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    
    console.log('Datos exportados a CSV');
  }

  /**
   * Analizar distribución de temperaturas para debugging
   */
  analyzeTemperatureDistribution(features) {
    const temps = features.map(f => f.properties.temperature).filter(t => !isNaN(t)).sort((a, b) => a - b);
    
    if (temps.length === 0) return { error: 'No hay temperaturas válidas' };
    
    const min = temps[0];
    const max = temps[temps.length - 1];
    const median = temps[Math.floor(temps.length / 2)];
    const q1 = temps[Math.floor(temps.length * 0.25)];
    const q3 = temps[Math.floor(temps.length * 0.75)];
    
    // Contar puntos en diferentes rangos
    const range = max - min;
    const buckets = {
      'Muy frío (0-20%)': temps.filter(t => t <= min + range * 0.2).length,
      'Frío (20-40%)': temps.filter(t => t > min + range * 0.2 && t <= min + range * 0.4).length,
      'Medio (40-60%)': temps.filter(t => t > min + range * 0.4 && t <= min + range * 0.6).length,
      'Cálido (60-80%)': temps.filter(t => t > min + range * 0.6 && t <= min + range * 0.8).length,
      'Muy cálido (80-100%)': temps.filter(t => t > min + range * 0.8).length
    };
    
    return {
      count: temps.length,
      min: min.toFixed(4),
      max: max.toFixed(4),
      median: median.toFixed(4),
      q1: q1.toFixed(4),
      q3: q3.toFixed(4),
      range: range.toFixed(4),
      buckets: buckets,
      // Ejemplos de temperaturas
      samples: temps.slice(0, 10).map(t => t.toFixed(4))
    };
  }
}

// Exportar para uso global
window.SSTHeatmap = SSTHeatmap;

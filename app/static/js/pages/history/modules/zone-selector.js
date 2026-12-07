/**
 * Módulo Zone Selector
 * Maneja la selección interactiva de zonas en un modal con mapa
 */
class ZoneSelector {
  constructor() {
    this.modal = null;
    this.map = null;
    this.selection = {
      active: false,
      startPoint: null,
      currentBounds: null
    };
    this.onZoneSelected = null;
    this.currentTab = 'map';
  }

  /**
   * Inicializar el selector de zona
   */
  init() {
    console.log('Inicializando Zone Selector...');
    this.setupModal();
    this.setupEventListeners();
    console.log('Zone Selector inicializado');
  }

  /**
   * Configurar modal
   */
  setupModal() {
    this.modal = document.getElementById('zone-selection-modal');
    if (!this.modal) {
      console.error('Modal de selección de zona no encontrado');
      return;
    }
    console.log('Modal encontrado');
  }

  /**
   * Configurar eventos
   */
  setupEventListeners() {
    console.log('🔧 Configurando eventos del modal...');
    
    const closeBtn = document.getElementById('close-zone-modal');
    const cancelBtn = document.getElementById('cancel-zone-selection');
    const applyBtn = document.getElementById('apply-zone-selection');
    const loadPeruBtn = document.getElementById('load-peru-zone');
    const manualTabBtn = document.getElementById('manual-coordinates-tab');
    const mapTabBtn = document.getElementById('map-selection-tab');

    // Eventos de botones
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        console.log('🚪 Cerrando modal...');
        this.close();
      });
    }
    
    if (cancelBtn) {
      cancelBtn.addEventListener('click', () => {
        console.log('❌ Cancelando selección...');
        this.close();
      });
    }
    
    if (applyBtn) {
      applyBtn.addEventListener('click', () => {
        console.log('✅ Aplicando selección...');
        this.applySelection();
      });
    }
    
    if (loadPeruBtn) {
      loadPeruBtn.addEventListener('click', () => {
        console.log('🇵🇪 Cargando zona de Perú...');
        this.loadPeruCoordinates();
      });
    }

    // Eventos de tabs
    if (manualTabBtn) {
      manualTabBtn.addEventListener('click', () => {
        console.log('📝 Cambiando a tab manual...');
        this.switchTab('manual');
      });
    }
    
    if (mapTabBtn) {
      mapTabBtn.addEventListener('click', () => {
        console.log('🗺️ Cambiando a tab mapa...');
        this.switchTab('map');
      });
    }

    // Cerrar con ESC
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.modal && !this.modal.classList.contains('hidden')) {
        console.log('⌨️ ESC presionado, cerrando modal...');
        this.close();
      }
    });

    // Cerrar clickeando fuera
    if (this.modal) {
      this.modal.addEventListener('click', (e) => {
        if (e.target === this.modal) {
          console.log('🖱️ Click fuera del modal, cerrando...');
          this.close();
        }
      });
    }

    console.log('✅ Eventos configurados');
  }

  /**
   * Abrir modal
   */
  open(callback) {
    console.log('🚀 Abriendo modal de selección de zona...');
    this.onZoneSelected = callback;
    
    if (this.modal) {
      this.modal.classList.remove('hidden');
      this.switchTab('map'); // Abrir en tab de mapa por defecto
      
      // Inicializar iconos Lucide en el modal
      setTimeout(() => {
        if (typeof lucide !== 'undefined') {
          lucide.createIcons();
        }
      }, 100);
      
      console.log('✅ Modal abierto');
    } else {
      console.error('❌ No se puede abrir el modal');
    }
  }

  /**
   * Cerrar modal
   */
  close() {
    console.log('🚪 Cerrando modal...');
    
    if (this.modal) {
      this.modal.classList.add('hidden');
    }
    
    this.destroyMap();
    this.resetSelection();
    console.log('✅ Modal cerrado');
  }

  /**
   * Cambiar entre tabs
   */
  switchTab(tabName) {
    console.log(`📋 Cambiando a tab: ${tabName}`);
    this.currentTab = tabName;
    
    const manualTab = document.getElementById('manual-coordinates-tab');
    const mapTab = document.getElementById('map-selection-tab');
    const manualContent = document.getElementById('manual-coordinates-content');
    const mapContent = document.getElementById('map-selection-content');

    // Reset tab states
    if (manualTab) {
      manualTab.classList.remove('bg-blue-100', 'text-blue-700', 'border-blue-300');
      manualTab.classList.add('text-gray-500', 'hover:text-gray-700');
    }
    
    if (mapTab) {
      mapTab.classList.remove('bg-blue-100', 'text-blue-700', 'border-blue-300');
      mapTab.classList.add('text-gray-500', 'hover:text-gray-700');
    }

    // Hide all content
    if (manualContent) manualContent.classList.add('hidden');
    if (mapContent) mapContent.classList.add('hidden');

    if (tabName === 'manual') {
      if (manualTab) {
        manualTab.classList.add('bg-blue-100', 'text-blue-700', 'border-blue-300');
        manualTab.classList.remove('text-gray-500', 'hover:text-gray-700');
      }
      if (manualContent) {
        manualContent.classList.remove('hidden');
      }
      this.destroyMap(); // Destruir mapa cuando no se usa
    } else {
      if (mapTab) {
        mapTab.classList.add('bg-blue-100', 'text-blue-700', 'border-blue-300');
        mapTab.classList.remove('text-gray-500', 'hover:text-gray-700');
      }
      if (mapContent) {
        mapContent.classList.remove('hidden');
      }
      // Esperar un poco antes de inicializar el mapa
      setTimeout(() => {
        this.initMap();
      }, 100);
    }
    
    console.log(`✅ Tab ${tabName} activado`);
  }

  /**
   * Inicializar mapa en el modal
   */
  initMap() {
    if (this.map) {
      console.log('⚠️ Mapa ya inicializado');
      return;
    }

    const container = document.getElementById('zone-map-container');
    const loadingIndicator = document.getElementById('zone-map-loading');
    
    if (!container) {
      console.error('❌ Contenedor del mapa no encontrado');
      return;
    }

    console.log('🗺️ Inicializando mapa en modal...');
    
    // Mostrar indicador de carga
    if (loadingIndicator) {
      loadingIndicator.classList.remove('hidden');
    }

    try {
      // Configurar token de Mapbox
      if (!window.MAPBOX_TOKEN) {
        throw new Error('MAPBOX_TOKEN no disponible');
      }
      
      mapboxgl.accessToken = window.MAPBOX_TOKEN;

      this.map = new mapboxgl.Map({
        container: 'zone-map-container',
        style: 'mapbox://styles/mapbox/satellite-v9',
        center: [-77.05, -12.05],
        zoom: 5,
        attributionControl: false,
        maxBounds: [[-85, -18.5], [-68, -0.1]],
        // Deshabilitar interacciones de navegación durante la selección
        dragPan: true,
        scrollZoom: true,
        boxZoom: false,
        dragRotate: false,
        keyboard: false,
        doubleClickZoom: false,
        touchZoomRotate: false
      });

      this.map.on('load', () => {
        console.log('✅ Mapa del modal cargado');
        
        // Ocultar indicador de carga
        if (loadingIndicator) {
          loadingIndicator.classList.add('hidden');
        }
        
        this.setupMapInteraction();
      });

      this.map.on('error', (e) => {
        console.error('❌ Error en el mapa del modal:', e);
        
        // Ocultar indicador de carga en caso de error
        if (loadingIndicator) {
          loadingIndicator.classList.add('hidden');
        }
      });

    } catch (error) {
      console.error('❌ Error inicializando mapa:', error);
      
      // Ocultar indicador de carga en caso de error
      if (loadingIndicator) {
        loadingIndicator.classList.add('hidden');
      }
    }
  }

  /**
   * Configurar interacciones del mapa MEJORADO
   */
  setupMapInteraction() {
    if (!this.map) return;

    console.log('🎯 Configurando interacciones del mapa mejorado...');

    // Variables para la selección
    this.drawingMode = 'rectangle'; // 'rectangle' o 'polygon'
    this.drawingPoints = [];
    this.isDrawing = false;
    
    const canvas = this.map.getCanvas();
    canvas.style.cursor = 'crosshair';

    // Agregar controles de modo de dibujo
    this.addDrawingModeControls();

    // Configurar eventos según el modo
    this.setupMouseEvents();
    this.setupKeyboardEvents();
  }

  /**
   * Agregar controles para cambiar modo de dibujo
   */
  addDrawingModeControls() {
    const mapContainer = document.getElementById('zone-map-container');
    if (!mapContainer || document.getElementById('drawing-mode-controls')) return;

    const controls = document.createElement('div');
    controls.id = 'drawing-mode-controls';
    controls.className = 'absolute top-4 left-4 bg-white rounded-lg shadow-lg p-3 z-10 border';
    controls.innerHTML = `
      <div class="text-xs font-semibold text-gray-700 mb-2 flex items-center space-x-1">
        <i data-lucide="map" class="w-3 h-3"></i>
        <span>Modo de Selección</span>
      </div>
      <div class="flex space-x-2 mb-3">
        <button id="rectangle-mode-btn" class="px-3 py-1.5 text-xs bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-all font-medium flex items-center space-x-1">
          <i data-lucide="square" class="w-3 h-3"></i>
          <span>Rectángulo</span>
        </button>
        <button id="polygon-mode-btn" class="px-3 py-1.5 text-xs bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300 transition-all font-medium flex items-center space-x-1">
          <i data-lucide="edit-3" class="w-3 h-3"></i>
          <span>Dibujo Libre</span>
        </button>
      </div>
      <div class="text-xs text-gray-600 leading-relaxed" id="mode-instructions">
        <strong>Click y arrastra</strong> para crear un rectángulo rápidamente
      </div>
      <div class="text-xs text-blue-600 mt-2 font-medium flex items-center space-x-1" id="drawing-status">
        <i data-lucide="circle" class="w-2 h-2"></i>
        <span>Listo para dibujar</span>
      </div>
    `;
    
    mapContainer.appendChild(controls);

    // Event listeners
    document.getElementById('rectangle-mode-btn').addEventListener('click', () => {
      this.setDrawingMode('rectangle');
    });

    document.getElementById('polygon-mode-btn').addEventListener('click', () => {
      this.setDrawingMode('polygon');
    });

    // Inicializar iconos Lucide
    setTimeout(() => {
      if (typeof lucide !== 'undefined') {
        lucide.createIcons();
      }
    }, 50);
  }

  /**
   * Cambiar modo de dibujo
   */
  setDrawingMode(mode) {
    this.drawingMode = mode;
    this.cancelCurrentDrawing();
    
    const rectBtn = document.getElementById('rectangle-mode-btn');
    const polyBtn = document.getElementById('polygon-mode-btn');
    const instructions = document.getElementById('mode-instructions');
    const statusSpan = document.querySelector('#drawing-status span');
    
    if (mode === 'rectangle') {
      rectBtn.className = 'px-3 py-1.5 text-xs bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-all font-medium flex items-center space-x-1';
      polyBtn.className = 'px-3 py-1.5 text-xs bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300 transition-all font-medium flex items-center space-x-1';
      instructions.innerHTML = '<strong>Click y arrastra</strong> para crear un rectángulo rápidamente';
      if (statusSpan) statusSpan.textContent = 'Modo Rectángulo - Listo';
    } else {
      rectBtn.className = 'px-3 py-1.5 text-xs bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300 transition-all font-medium flex items-center space-x-1';
      polyBtn.className = 'px-3 py-1.5 text-xs bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-all font-medium flex items-center space-x-1';
      instructions.innerHTML = '<strong>Click</strong> para agregar puntos<br><strong>Doble-click</strong> para terminar (mín. 3 puntos)';
      if (statusSpan) statusSpan.textContent = 'Modo Libre - Listo';
    }
    
    console.log(`Modo cambiado a: ${mode}`);
  }

  /**
   * Configurar eventos del mouse optimizados (SIN PARPADEO)
   */
  setupMouseEvents() {
    // Variables de estado
    let isDragging = false;
    let startPoint = null;
    let mouseMoveThrottle = null;

    const disableMapNavigation = () => {
      this.map.dragPan.disable();
      this.map.scrollZoom.disable();
      this.map.doubleClickZoom.disable();
    };

    const enableMapNavigation = () => {
      this.map.dragPan.enable();
      this.map.scrollZoom.enable();
      this.map.doubleClickZoom.enable();
    };

    // Mouse down - inicio de interacción
    this.map.on('mousedown', (e) => {
      if (e.originalEvent.button !== 0) return; // Solo click izquierdo
      
      e.preventDefault();
      disableMapNavigation();

      if (this.drawingMode === 'rectangle') {
        // Modo rectángulo - inicio de arrastre
        isDragging = true;
        startPoint = e.lngLat;
        this.clearMapSelection();
        this.updateStatus('Arrastrando rectángulo...');
        console.log('Iniciando rectángulo:', startPoint);
        
      } else if (this.drawingMode === 'polygon') {
        // Modo polígono - agregar punto
        this.addPolygonPoint(e.lngLat);
        this.updateStatus(`Punto ${this.drawingPoints.length} agregado`);
        console.log(`Punto ${this.drawingPoints.length}:`, e.lngLat);
      }
    });

    // Mouse move - OPTIMIZADO con throttling
    this.map.on('mousemove', (e) => {
      // Throttle para mejor rendimiento
      if (mouseMoveThrottle) {
        clearTimeout(mouseMoveThrottle);
      }
      
      mouseMoveThrottle = setTimeout(() => {
        if (this.drawingMode === 'rectangle' && isDragging && startPoint) {
          // Actualizar rectángulo OPTIMIZADO
          this.drawSelectionRectangleOptimized(startPoint, e.lngLat);
          
        } else if (this.drawingMode === 'polygon' && this.drawingPoints.length > 0) {
          // Mostrar preview OPTIMIZADO
          this.updatePolygonPreviewOptimized(e.lngLat);
        }
      }, 16); // ~60fps
    });

    // Mouse up - finalización
    this.map.on('mouseup', (e) => {
      if (this.drawingMode === 'rectangle' && isDragging && startPoint) {
        // Finalizar rectángulo
        const bounds = this.calculateBounds(startPoint, e.lngLat);
        this.updateSelection(bounds);
        this.updateStatus('Rectángulo completado');
        
        isDragging = false;
        startPoint = null;
        enableMapNavigation();
        
        console.log('Rectángulo finalizado:', bounds);
      }
    });

    // Doble click - finalizar polígono
    this.map.on('dblclick', (e) => {
      if (this.drawingMode === 'polygon' && this.drawingPoints.length >= 3) {
        e.preventDefault();
        this.finishPolygonDrawing();
        this.updateStatus('Polígono completado');
        enableMapNavigation();
      }
    });

    // Mouse leave - cancelar si sale del mapa
    this.map.getCanvas().addEventListener('mouseleave', () => {
      if (isDragging) {
        isDragging = false;
        startPoint = null;
        this.updateStatus('Selección cancelada');
        enableMapNavigation();
      }
    });
  }

  /**
   * Configurar eventos del teclado
   */
  setupKeyboardEvents() {
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.cancelCurrentDrawing();
        this.updateStatus('Selección cancelada');
      } else if (e.key === 'r' || e.key === 'R') {
        this.setDrawingMode('rectangle');
      } else if (e.key === 'p' || e.key === 'P') {
        this.setDrawingMode('polygon');
      }
    });
  }

  /**
   * Dibujar rectángulo de selección OPTIMIZADO (sin parpadeo)
   */
  drawSelectionRectangleOptimized(start, end) {
    const bounds = this.calculateBounds(start, end);
    const sourceId = 'selection-rectangle';
    
    // Crear rectángulo
    const rectangleCoords = [
      [bounds.west, bounds.north],
      [bounds.east, bounds.north],
      [bounds.east, bounds.south],
      [bounds.west, bounds.south],
      [bounds.west, bounds.north]
    ];

    const rectangleData = {
      type: 'Feature',
      geometry: {
        type: 'Polygon',
        coordinates: [rectangleCoords]
      }
    };

    // Si ya existe la fuente, solo actualizar los datos
    if (this.map.getSource(sourceId)) {
      this.map.getSource(sourceId).setData(rectangleData);
    } else {
      // Crear fuente y capas por primera vez
      this.map.addSource(sourceId, {
        type: 'geojson',
        data: rectangleData
      });

      this.map.addLayer({
        id: 'selection-rectangle-fill',
        type: 'fill',
        source: sourceId,
        paint: {
          'fill-color': '#3b82f6',
          'fill-opacity': 0.2
        }
      });

      this.map.addLayer({
        id: 'selection-rectangle-line',
        type: 'line',
        source: sourceId,
        paint: {
          'line-color': '#3b82f6',
          'line-width': 2,
          'line-dasharray': [2, 2]
        }
      });
    }
  }

  /**
   * Actualizar preview del polígono OPTIMIZADO
   */
  updatePolygonPreviewOptimized(mousePos) {
    if (this.drawingPoints.length === 0) return;

    const sourceId = 'polygon-preview';
    
    // Línea desde el último punto hasta el mouse
    const lastPoint = this.drawingPoints[this.drawingPoints.length - 1];
    const previewCoords = [lastPoint, [mousePos.lng, mousePos.lat]];

    const previewData = {
      type: 'Feature',
      geometry: { type: 'LineString', coordinates: previewCoords }
    };

    // Si ya existe la fuente, solo actualizar los datos
    if (this.map.getSource(sourceId)) {
      this.map.getSource(sourceId).setData(previewData);
    } else {
      // Crear fuente y capa por primera vez
      this.map.addSource(sourceId, {
        type: 'geojson',
        data: previewData
      });

      this.map.addLayer({
        id: 'polygon-preview-line',
        type: 'line',
        source: sourceId,
        paint: {
          'line-color': '#60a5fa',
          'line-width': 1,
          'line-opacity': 0.6,
          'line-dasharray': [8, 8]
        }
      });
    }
  }

  /**
   * Renderizar progreso del polígono OPTIMIZADO
   */
  renderPolygonProgressOptimized() {
    if (this.drawingPoints.length === 0) return;

    const sourceId = 'polygon-progress';
    
    // Crear features
    const features = [];

    // Puntos
    this.drawingPoints.forEach((coords, index) => {
      features.push({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: coords },
        properties: { index, type: 'point' }
      });
    });

    // Líneas conectoras
    if (this.drawingPoints.length > 1) {
      features.push({
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: this.drawingPoints },
        properties: { type: 'line' }
      });
    }

    // Línea de cierre (si hay al menos 3 puntos)
    if (this.drawingPoints.length >= 3) {
      features.push({
        type: 'Feature',
        geometry: { 
          type: 'LineString', 
          coordinates: [this.drawingPoints[this.drawingPoints.length - 1], this.drawingPoints[0]]
        },
        properties: { type: 'closure' }
      });
    }

    const progressData = { type: 'FeatureCollection', features };

    // Si ya existe la fuente, solo actualizar los datos
    if (this.map.getSource(sourceId)) {
      this.map.getSource(sourceId).setData(progressData);
    } else {
      // Crear fuente y capas por primera vez
      this.map.addSource(sourceId, {
        type: 'geojson',
        data: progressData
      });

      // Capa de puntos
      this.map.addLayer({
        id: 'polygon-points',
        type: 'circle',
        source: sourceId,
        filter: ['==', ['get', 'type'], 'point'],
        paint: {
          'circle-radius': 6,
          'circle-color': '#3b82f6',
          'circle-stroke-width': 2,
          'circle-stroke-color': '#ffffff',
          'circle-opacity': 0.9
        }
      });

      // Capa de líneas
      this.map.addLayer({
        id: 'polygon-lines',
        type: 'line',
        source: sourceId,
        filter: ['!=', ['get', 'type'], 'point'],
        paint: {
          'line-color': '#3b82f6',
          'line-width': 2,
          'line-opacity': 0.8,
          'line-dasharray': [
            'case',
            ['==', ['get', 'type'], 'closure'], [4, 4],
            [1, 0]
          ]
        }
      });
    }
  }

  /**
   * Agregar punto al polígono OPTIMIZADO
   */
  addPolygonPoint(lngLat) {
    this.drawingPoints.push([lngLat.lng, lngLat.lat]);
    this.renderPolygonProgressOptimized(); // Usar versión optimizada
  }

  /**
   * Renderizar progreso del polígono (versión original para compatibilidad)
   */
  renderPolygonProgress() {
    if (this.drawingPoints.length === 0) return;

    const sourceId = 'polygon-progress';
    
    // Limpiar fuente anterior
    if (this.map.getSource(sourceId)) {
      this.map.removeSource(sourceId);
    }

    // Limpiar capas anteriores
    ['polygon-points', 'polygon-lines'].forEach(layerId => {
      if (this.map.getLayer(layerId)) {
        this.map.removeLayer(layerId);
      }
    });

    // Crear features
    const features = [];

    // Puntos
    this.drawingPoints.forEach((coords, index) => {
      features.push({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: coords },
        properties: { index, type: 'point' }
      });
    });

    // Líneas conectoras
    if (this.drawingPoints.length > 1) {
      features.push({
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: this.drawingPoints },
        properties: { type: 'line' }
      });
    }

    // Línea de cierre (si hay al menos 3 puntos)
    if (this.drawingPoints.length >= 3) {
      features.push({
        type: 'Feature',
        geometry: { 
          type: 'LineString', 
          coordinates: [this.drawingPoints[this.drawingPoints.length - 1], this.drawingPoints[0]]
        },
        properties: { type: 'closure' }
      });
    }

    this.map.addSource(sourceId, {
      type: 'geojson',
      data: { type: 'FeatureCollection', features }
    });

    // Capa de puntos
    this.map.addLayer({
      id: 'polygon-points',
      type: 'circle',
      source: sourceId,
      filter: ['==', ['get', 'type'], 'point'],
      paint: {
        'circle-radius': 6,
        'circle-color': '#3b82f6',
        'circle-stroke-width': 2,
        'circle-stroke-color': '#ffffff',
        'circle-opacity': 0.9
      }
    });

    // Capa de líneas
    this.map.addLayer({
      id: 'polygon-lines',
      type: 'line',
      source: sourceId,
      filter: ['!=', ['get', 'type'], 'point'],
      paint: {
        'line-color': '#3b82f6',
        'line-width': 2,
        'line-opacity': 0.8,
        'line-dasharray': [
          'case',
          ['==', ['get', 'type'], 'closure'], [4, 4],
          [1, 0]
        ]
      }
    });
  }

  /**
   * Actualizar preview del polígono (usa versión optimizada)
   */
  updatePolygonPreview(mousePos) {
    this.updatePolygonPreviewOptimized(mousePos);
  }

  /**
   * Renderizar progreso del polígono (usa versión optimizada)
   */
  renderPolygonProgress() {
    this.renderPolygonProgressOptimized();
  }

  /**
   * Finalizar dibujo de polígono
   */
  finishPolygonDrawing() {
    if (this.drawingPoints.length < 3) {
      alert('Se necesitan al menos 3 puntos para crear un polígono');
      return false;
    }

    // Calcular bounds del polígono
    const lngs = this.drawingPoints.map(p => p[0]);
    const lats = this.drawingPoints.map(p => p[1]);

    const bounds = {
      west: Math.min(...lngs),
      east: Math.max(...lngs), 
      south: Math.min(...lats),
      north: Math.max(...lats)
    };

    // Dibujar polígono final
    this.drawPolygonSelection();
    this.updateSelection(bounds);

    // Limpiar estado
    this.drawingPoints = [];
    this.clearPolygonProgress();

    return true;
  }

  /**
   * Dibujar selección de polígono final
   */
  drawPolygonSelection() {
    // Cerrar el polígono
    const closedCoords = [...this.drawingPoints, this.drawingPoints[0]];

    const sourceId = 'zone-selection';
    
    if (this.map.getSource(sourceId)) {
      this.map.removeSource(sourceId);
    }

    // Limpiar capas de selección anteriores
    ['zone-selection-fill', 'zone-selection-border', 'zone-selection-corners'].forEach(layerId => {
      if (this.map.getLayer(layerId)) {
        this.map.removeLayer(layerId);
      }
    });

    this.map.addSource(sourceId, {
      type: 'geojson',
      data: {
        type: 'Feature',
        geometry: {
          type: 'Polygon',
          coordinates: [closedCoords]
        }
      }
    });

    // Relleno del polígono
    this.map.addLayer({
      id: 'zone-selection-fill',
      type: 'fill',
      source: sourceId,
      paint: {
        'fill-color': '#3b82f6',
        'fill-opacity': 0.25
      }
    });

    // Borde del polígono
    this.map.addLayer({
      id: 'zone-selection-border',
      type: 'line',
      source: sourceId,
      paint: {
        'line-color': '#3b82f6',
        'line-width': 3,
        'line-opacity': 0.9
      }
    });
  }

  /**
   * Cancelar dibujo actual
   */
  cancelCurrentDrawing() {
    this.drawingPoints = [];
    this.isDrawing = false;
    
    this.clearMapSelection();
    this.clearPolygonProgress();
    
    // Rehabilitar navegación
    this.map.dragPan.enable();
    this.map.scrollZoom.enable();
    this.map.doubleClickZoom.enable();
  }

  /**
   * Limpiar progreso del polígono
   */
  clearPolygonProgress() {
    // Limpiar sources de progreso
    ['polygon-progress', 'polygon-preview'].forEach(sourceId => {
      if (this.map.getSource(sourceId)) {
        this.map.removeSource(sourceId);
      }
    });

    // Limpiar capas de progreso
    ['polygon-points', 'polygon-lines', 'polygon-preview-line'].forEach(layerId => {
      if (this.map.getLayer(layerId)) {
        this.map.removeLayer(layerId);
      }
    });
  }

  /**
   * Actualizar estado en la UI con iconos profesionales
   */
  updateStatus(message) {
    const statusSpan = document.querySelector('#drawing-status span');
    const statusIcon = document.querySelector('#drawing-status i');
    
    if (statusSpan) {
      statusSpan.textContent = message;
    }
    
    // Cambiar icono según el estado
    if (statusIcon) {
      if (message.includes('completado')) {
        statusIcon.setAttribute('data-lucide', 'check-circle');
        statusIcon.className = 'w-2 h-2 text-green-600';
      } else if (message.includes('cancelada')) {
        statusIcon.setAttribute('data-lucide', 'x-circle');
        statusIcon.className = 'w-2 h-2 text-red-600';
      } else if (message.includes('Punto') || message.includes('Arrastrando')) {
        statusIcon.setAttribute('data-lucide', 'circle-dot');
        statusIcon.className = 'w-2 h-2 text-blue-600';
      } else {
        statusIcon.setAttribute('data-lucide', 'circle');
        statusIcon.className = 'w-2 h-2 text-blue-600';
      }
      
      // Reinicializar iconos Lucide
      if (typeof lucide !== 'undefined') {
        lucide.createIcons();
      }
    }
  }

  /**
   * Configurar interacciones del mapa ORIGINAL (mantenido por compatibilidad)
   */
  setupMapInteractionOriginal() {
    if (!this.map) return;

    console.log('🎯 Configurando interacciones del mapa...');

    // Variables para la selección
    let isDragging = false;
    let startCoords = null;
    const canvas = this.map.getCanvas();

    // Cambiar cursor
    canvas.style.cursor = 'crosshair';

    // Deshabilitar temporalmente la navegación del mapa durante la selección
    const disableMapNavigation = () => {
      this.map.dragPan.disable();
      this.map.scrollZoom.disable();
    };

    const enableMapNavigation = () => {
      this.map.dragPan.enable();
      this.map.scrollZoom.enable();
    };

    // Eventos de mouse para selección
    this.map.on('mousedown', (e) => {
      // Verificar si es click izquierdo
      if (e.originalEvent.button !== 0) return;
      
      // Evitar interferencia con controles del mapa
      e.preventDefault();
      
      isDragging = true;
      startCoords = e.lngLat;
      
      // Deshabilitar navegación del mapa
      disableMapNavigation();
      
      // Limpiar selección anterior
      this.clearMapSelection();
      
      console.log('🖱️ Iniciando selección en:', startCoords);
    });

    this.map.on('mousemove', (e) => {
      if (!isDragging || !startCoords) return;
      
      const currentCoords = e.lngLat;
      this.drawSelectionRectangle(startCoords, currentCoords);
    });

    this.map.on('mouseup', (e) => {
      if (!isDragging || !startCoords) return;
      
      const endCoords = e.lngLat;
      isDragging = false;
      
      // Rehabilitar navegación del mapa
      enableMapNavigation();
      
      // Calcular bounds
      const bounds = this.calculateBounds(startCoords, endCoords);
      this.updateSelection(bounds);
      
      console.log('✅ Selección completada:', bounds);
      startCoords = null;
    });

    // Manejar salida del mouse del canvas
    canvas.addEventListener('mouseleave', () => {
      if (isDragging) {
        isDragging = false;
        startCoords = null;
        enableMapNavigation();
        console.log('🖱️ Selección cancelada - mouse fuera del mapa');
      }
    });

    // Agregar instrucciones visuales
    this.addMapInstructions();

    console.log('✅ Interacciones configuradas');
  }

  /**
   * Agregar instrucciones visuales al mapa
   */
  addMapInstructions() {
    // Crear control de instrucciones
    const instructionsControl = document.createElement('div');
    instructionsControl.className = 'mapboxgl-ctrl mapboxgl-ctrl-group';
    instructionsControl.innerHTML = `
      <div class="bg-white p-2 text-xs text-gray-600 max-w-48">
        <div class="font-medium mb-1">🖱️ Cómo seleccionar:</div>
        <div>• Click y arrastra para dibujar</div>
        <div>• Usa Ctrl+scroll para zoom</div>
      </div>
    `;
    
    // Agregar el control al mapa
    this.map.getContainer().appendChild(instructionsControl);
    instructionsControl.style.position = 'absolute';
    instructionsControl.style.top = '10px';
    instructionsControl.style.left = '10px';
    instructionsControl.style.zIndex = '1';
  }

  /**
   * Dibujar rectángulo de selección (usa versión optimizada)
   */
  drawSelectionRectangle(start, end) {
    this.drawSelectionRectangleOptimized(start, end);
  }

  /**
   * Limpiar selección del mapa (mejorado para ambos modos y optimizado)
   */
  clearMapSelection() {
    if (!this.map) return;
    
    // Lista completa de capas que pueden existir
    const layersToRemove = [
      'selection-rectangle-fill', 
      'selection-rectangle-line',
      'zone-selection-fill',
      'zone-selection-border', 
      'zone-selection-corners',
      'polygon-points',
      'polygon-lines',
      'polygon-preview-line'
    ];
    
    // Lista completa de sources que pueden existir
    const sourcesToRemove = [
      'selection-rectangle',
      'zone-selection',
      'polygon-progress',
      'polygon-preview'
    ];
    
    // Remover capas (sin try-catch para mejor rendimiento)
    layersToRemove.forEach(layerId => {
      if (this.map.getLayer(layerId)) {
        this.map.removeLayer(layerId);
      }
    });
    
    // Remover sources
    sourcesToRemove.forEach(sourceId => {
      if (this.map.getSource(sourceId)) {
        this.map.removeSource(sourceId);
      }
    });
    
    // Resetear estado
    this.selection.currentBounds = null;
    
    console.log('Selección de mapa limpiada');
  }

  /**
   * Calcular bounds desde dos puntos
   */
  calculateBounds(start, end) {
    return {
      north: Math.max(start.lat, end.lat),
      south: Math.min(start.lat, end.lat),
      east: Math.max(start.lng, end.lng),
      west: Math.min(start.lng, end.lng)
    };
  }

  /**
   * Actualizar selección en la interfaz
   */
  updateSelection(bounds) {
    this.selection.currentBounds = bounds;
    
    // Actualizar campos de coordenadas
    const latNorthInput = document.getElementById('zone-lat-north');
    const lngWestInput = document.getElementById('zone-lng-west');
    const latSouthInput = document.getElementById('zone-lat-south');
    const lngEastInput = document.getElementById('zone-lng-east');

    if (latNorthInput) latNorthInput.value = bounds.north.toFixed(4);
    if (lngWestInput) lngWestInput.value = bounds.west.toFixed(4);
    if (latSouthInput) latSouthInput.value = bounds.south.toFixed(4);
    if (lngEastInput) lngEastInput.value = bounds.east.toFixed(4);
    
    console.log('📊 Coordenadas actualizadas en la interfaz');
  }

  /**
   * Aplicar selección
   */
  applySelection() {
    console.log('✅ Aplicando selección de zona...');
    
    let bounds = null;
    
    if (this.currentTab === 'manual') {
      // Obtener coordenadas del tab manual
      const manualContent = document.getElementById('manual-coordinates-content');
      if (manualContent) {
        const inputs = manualContent.querySelectorAll('input[type="number"]');
        if (inputs.length >= 4) {
          bounds = {
            north: parseFloat(inputs[0].value) || 0,
            west: parseFloat(inputs[1].value) || 0,
            south: parseFloat(inputs[2].value) || 0,
            east: parseFloat(inputs[3].value) || 0
          };
        }
      }
    } else {
      // Usar bounds del mapa
      bounds = this.selection.currentBounds;
    }
    
    if (bounds && this.onZoneSelected) {
      console.log('📍 Enviando bounds:', bounds);
      this.onZoneSelected(bounds);
      this.close();
    } else {
      console.warn('⚠️ No hay zona seleccionada');
      alert('Por favor, seleccione una zona antes de aplicar');
    }
  }

  /**
   * Cargar coordenadas de Perú
   */
  loadPeruCoordinates() {
    console.log('🇵🇪 Cargando coordenadas de la costa peruana...');
    
    const peruBounds = {
      north: -3.4,
      south: -18.3,
      west: -84.6,
      east: -68.7
    };
    
    if (this.currentTab === 'manual') {
      // Llenar inputs manuales
      const manualContent = document.getElementById('manual-coordinates-content');
      if (manualContent) {
        const inputs = manualContent.querySelectorAll('input[type="number"]');
        if (inputs.length >= 4) {
          inputs[0].value = peruBounds.north;
          inputs[1].value = peruBounds.west;
          inputs[2].value = peruBounds.south;
          inputs[3].value = peruBounds.east;
        }
      }
    } else {
      // Actualizar selección del mapa
      this.updateSelection(peruBounds);
      
      // Dibujar en el mapa si está disponible
      if (this.map) {
        this.drawSelectionRectangle(
          { lat: peruBounds.north, lng: peruBounds.west },
          { lat: peruBounds.south, lng: peruBounds.east }
        );
        
        // Centrar mapa en Perú
        this.map.fitBounds([
          [peruBounds.west, peruBounds.south],
          [peruBounds.east, peruBounds.north]
        ], { padding: 20 });
      }
    }
    
    console.log('✅ Coordenadas de Perú cargadas');
  }

  /**
   * Destruir mapa
   */
  destroyMap() {
    if (this.map) {
      console.log('🗑️ Destruyendo mapa del modal...');
      this.map.remove();
      this.map = null;
    }
    
    // Asegurar que el indicador de carga esté visible para el próximo uso
    const loadingIndicator = document.getElementById('zone-map-loading');
    if (loadingIndicator) {
      loadingIndicator.classList.remove('hidden');
    }
  }

  /**
   * Reset de selección
   */
  resetSelection() {
    this.selection = {
      active: false,
      startPoint: null,
      currentBounds: null
    };
    
    // Limpiar inputs
    const inputs = ['zone-lat-north', 'zone-lng-west', 'zone-lat-south', 'zone-lng-east'];
    inputs.forEach(id => {
      const input = document.getElementById(id);
      if (input) input.value = '';
    });
    
    console.log('🔄 Selección reiniciada');
  }
}

// Registrar en el namespace global
if (typeof window !== 'undefined') {
  window.ZoneSelector = ZoneSelector;
  console.log('📦 ZoneSelector registrado globalmente');
}

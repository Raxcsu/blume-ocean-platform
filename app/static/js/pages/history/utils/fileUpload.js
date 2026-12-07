// MÓDULO DE CARGA DE ARCHIVOS
const fileUpload = {
  // Inicializar dropzone y eventos de archivos
  init() {
    this.setupDropzone();
    this.setupFileInput();
  },

  // Configurar zona de drop
  setupDropzone() {
    const dropzone = document.getElementById('dropzone');
    if (!dropzone) return;

    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
      dropzone.addEventListener(eventName, this.preventDefaults, false);
    });

    ['dragenter', 'dragover'].forEach(eventName => {
      dropzone.addEventListener(eventName, () => dropzone.classList.add('bg-blue-50'), false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
      dropzone.addEventListener(eventName, () => dropzone.classList.remove('bg-blue-50'), false);
    });

    dropzone.addEventListener('drop', this.handleDrop.bind(this), false);
  },

  // Configurar input de archivo
  setupFileInput() {
    const fileInput = document.getElementById('fileInput');
    if (!fileInput) return;

    fileInput.addEventListener('change', (e) => {
      this.handleFiles(e.target.files);
    });
  },

  // Prevenir comportamientos por defecto
  preventDefaults(e) {
    e.preventDefault();
    e.stopPropagation();
  },

  // Manejar drop de archivos
  handleDrop(e) {
    const dt = e.dataTransfer;
    const files = dt.files;
    this.handleFiles(files);
  },

  // Procesar archivos
  handleFiles(files) {
    [...files].forEach(this.processFile.bind(this));
  },

  // Procesar archivo individual
  async processFile(file) {
    // Validar tipo de archivo
    if (!this.isValidFileType(file)) {
      alert('Tipo de archivo no soportado. Use CSV, JSON, KML o shapefile.');
      return;
    }

    // Validar tamaño
    if (file.size > 10 * 1024 * 1024) { // 10MB
      alert('El archivo es demasiado grande. Máximo 10MB.');
      return;
    }

    try {
      this.showProgress(true);
      
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/upload-file/', {
        method: 'POST',
        body: formData,
        headers: {
          'X-CSRFToken': this.getCSRFToken()
        }
      });

      const result = await response.json();
      
      if (response.ok) {
        this.showSuccess(`Archivo ${file.name} cargado exitosamente`);
        this.processFileResult(result);
      } else {
        throw new Error(result.error || 'Error al cargar archivo');
      }

    } catch (error) {
      this.showError(`Error: ${error.message}`);
    } finally {
      this.showProgress(false);
    }
  },

  // Validar tipo de archivo
  isValidFileType(file) {
    const validTypes = [
      'text/csv',
      'application/json',
      'application/vnd.google-earth.kml+xml',
      'application/x-zip-compressed', // shapefile zip
      '.csv', '.json', '.kml', '.zip'
    ];
    
    return validTypes.some(type => 
      file.type === type || file.name.toLowerCase().endsWith(type)
    );
  },

  // Procesar resultado del archivo
  processFileResult(result) {
    if (result.geojson) {
      // Añadir al mapa
      window.mapInstance && this.addFileDataToMap(result.geojson);
    }
    
    if (result.preview) {
      this.showDataPreview(result.preview);
    }
  },

  // Añadir datos del archivo al mapa
  addFileDataToMap(geojson) {
    const map = window.mapInstance;
    if (!map) return;

    const sourceId = `uploaded-data-${Date.now()}`;
    
    map.addSource(sourceId, {
      type: 'geojson',
      data: geojson
    });

    // Capa para puntos
    map.addLayer({
      id: `${sourceId}-points`,
      type: 'circle',
      source: sourceId,
      filter: ['==', '$type', 'Point'],
      paint: {
        'circle-radius': 5,
        'circle-color': '#e74c3c',
        'circle-opacity': 0.8
      }
    });

    // Capa para líneas
    map.addLayer({
      id: `${sourceId}-lines`,
      type: 'line',
      source: sourceId,
      filter: ['==', '$type', 'LineString'],
      paint: {
        'line-color': '#e74c3c',
        'line-width': 2
      }
    });

    // Capa para polígonos
    map.addLayer({
      id: `${sourceId}-polygons`,
      type: 'fill',
      source: sourceId,
      filter: ['==', '$type', 'Polygon'],
      paint: {
        'fill-color': '#e74c3c',
        'fill-opacity': 0.3
      }
    });
  },

  // Mostrar vista previa de datos
  showDataPreview(preview) {
    const container = document.getElementById('dataPreview');
    if (!container) return;

    container.innerHTML = `
      <div class="mt-4 p-4 border rounded-lg bg-gray-50">
        <h4 class="font-medium mb-2">Vista previa de datos:</h4>
        <pre class="text-sm overflow-auto max-h-32">${JSON.stringify(preview, null, 2)}</pre>
      </div>
    `;
  },

  // Obtener CSRF token
  getCSRFToken() {
    return document.querySelector('[name=csrfmiddlewaretoken]')?.value || '';
  },

  // Mostrar progreso
  showProgress(show) {
    const progress = document.getElementById('uploadProgress');
    if (progress) {
      progress.style.display = show ? 'block' : 'none';
    }
  },

  // Mostrar éxito
  showSuccess(message) {
    this.showNotification(message, 'success');
  },

  // Mostrar error
  showError(message) {
    this.showNotification(message, 'error');
  },

  // Mostrar notificación
  showNotification(message, type) {
    const notification = document.createElement('div');
    notification.className = `fixed top-4 right-4 p-4 rounded-lg text-white z-50 ${
      type === 'success' ? 'bg-green-500' : 'bg-red-500'
    }`;
    notification.textContent = message;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
      notification.remove();
    }, 3000);
  }
};

// Registrar módulo en el namespace global
if (window.BlumeHistory) {
  window.BlumeHistory.modules.fileUpload = fileUpload;
  console.log('📦 Módulo fileUpload cargado');
}

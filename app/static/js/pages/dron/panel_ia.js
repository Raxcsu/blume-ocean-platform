document.addEventListener('DOMContentLoaded', () => {

  const input = document.getElementById('ia-input');
  const iaResult = document.getElementById('ia-result');
  const predictButton = document.getElementById('btn-predict');
  const viewButtons = document.querySelectorAll('.view-btn');

  let uploadedFiles = [];
  let processedResults = [];
  let selectedIndex = 0;
  let predictionReady = false;

  input?.addEventListener('change', (e) => {

    uploadedFiles = Array.from(e.target.files).map(file => {
      file.previewUrl = URL.createObjectURL(file);
      return file;
    });

    if (!uploadedFiles.length) return;

    const uploadLabel = document.getElementById('upload-label');
    const uploadStatus = document.querySelector('.upload-status');
    const uploadText = document.querySelector('.upload-text');
    if (uploadText) uploadText.textContent = 'Cambiar archivo(s)';

    if (uploadLabel && uploadStatus) {
        uploadLabel.classList.add('uploaded');
        uploadStatus.textContent = ` (${uploadedFiles.length})`;
    }

    selectedIndex = 0;
    predictionReady = false;
    renderUploadPreview();
    renderInMapContainer(uploadedFiles[selectedIndex]);
    renderCameraIA();
  });

  // --- MANEJAR EL BOTON DE PREDICCIÓN ---
  predictButton?.addEventListener('click', async () => {

    // Validar que haya archivos cargados
    if (!uploadedFiles.length) {
      return alert('Primero selecciona al menos un archivo.');
    }

  try {
        // Creamos un FormData y añadimos los archivos
        const formData = new FormData();

        // Recorremos cada File y lo añadimos al FormData
        for (let file of uploadedFiles) {
          formData.append('files', file);
        }

        // Feedback visual de procesamiento
        iaResult.innerHTML = '<p style="color:#999">Procesando archivos...</p>';
        // Reiniciar estado de predicción
        predictionReady = false;

        // Enviar la solicitud al backend
        const response = await fetch('/api/yolo_predict/', {
          method: 'POST',
          body: formData
        });
        
        // Manejar errores de la respuesta
        if (!response.ok) throw new Error('Error en la predicción.');

        // Convierte la respuesta JSON
        const json = await response.json();
        console.log("Respuesta del backend:", json);

        // Procesar los resultados
        processedResults = json.map((res, index) => {
          console.log(`res.imagen_url [${index}]:`, res.imagen_url);

          // Obtener la URL de la imagen
          const imgUrl = typeof res.imagen_url === 'string' ? res.imagen_url : '';

          // Si fuera un data URI, manejarlo; si no, simplemente usar la URL
          const previewUrl = imgUrl.startsWith('data:') ? imgUrl : imgUrl;

          return {
            name: res.name || `Archivo ${index}`,
            previewUrl,
            type: res.type || 'image',  // asignar un tipo por defecto
            boxes: Array.isArray(res.boxes) ? res.boxes : [],
            num_detecciones: res.num_detecciones || 0,
            error: res.error || null
          };
        });

        selectedIndex = 0;
        predictionReady = true;
        renderResultPreview();
        renderCameraIA();

  } catch (err) {
    iaResult.innerHTML = `<p style="color:red">Error al procesar: ${err.message}</p>`;
  }
});



  viewButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      viewButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      renderResultPreview();
    });
  });

  function renderUploadPreview() {
    iaResult.innerHTML = `<p style="font-size: 0.875rem; color: #6b7280; font-style: italic;">${uploadedFiles.length} archivo(s) cargado(s). Presiona \"Predecir\" para analizarlos.</p>`;
  }

  function renderCameraIA() {
    const cameraIaList = document.getElementById('camara-ia-lista');
    const cameraTitle = document.querySelector('.camera-section .section-title');
    if (!cameraIaList) return;

    cameraIaList.innerHTML = '';
    if (cameraTitle) cameraTitle.textContent = 'Archivos subidos';

    uploadedFiles.forEach((item, i) => {
        const cameraItem = document.createElement('div');
        cameraItem.className = 'camera-item';
        cameraItem.dataset.index = i;
        cameraItem.style.border = i === selectedIndex ? '2px solid #4275ff' : '1px solid #d1d5db';
        cameraItem.style.transition = 'border 0.2s ease';

        const isImage = typeof item.type === 'string' && item.type.startsWith('image/');
        const content = isImage
          ? `<img src="${item.previewUrl}" class="image-preview" />`
          : `<video src="${item.previewUrl}" class="video-player" autoplay loop muted></video>`;

        cameraItem.innerHTML = `<div class="video-wrapper">${content}</div>`;

        cameraItem.addEventListener('click', () => {
        selectedIndex = i;
        updateCameraSelection();
        renderResultPreview();

        // Mostrar predicción si existe
        const result = predictionReady ? processedResults[i] || uploadedFiles[i] : uploadedFiles[i];
        renderInMapContainer(result);
        });

        cameraIaList.appendChild(cameraItem);
    });
    }


  function updateCameraSelection() {
    const items = document.querySelectorAll('#camara-ia-lista .camera-item');
    items.forEach((el, i) => {
      el.style.border = i === selectedIndex ? '2px solid #4275ff' : '1px solid #d1d5db';
    });
  }

  function renderResultPreview() {
    iaResult.innerHTML = '';
    const view = document.querySelector('.view-btn.active')?.dataset.view || 'grid';
    const dataSource = predictionReady ? processedResults : uploadedFiles;

    const container = document.createElement('div');
    container.className = `preview-${view}`;
    container.style.display = view === 'list' ? 'block' : 'flex';
    container.style.flexWrap = 'wrap';
    container.style.gap = '0.75rem';

    dataSource.forEach((item, i) => {
      const wrapper = document.createElement('div');
      wrapper.className = 'preview-item';
      wrapper.style.cursor = 'pointer';
      wrapper.style.border = i === selectedIndex ? '2px solid #4275ff' : '1px solid #e5e7eb';
      wrapper.style.borderRadius = '0.5rem';
      wrapper.style.padding = '0.25rem';
      wrapper.style.background = '#ffffff';
      wrapper.style.transition = 'border 0.2s ease';
      wrapper.style.width = view === 'large' ? '100%' : view === 'grid' ? 'calc(50% - 0.5rem)' : '100%';

      const content = item.type.startsWith('image/')
        ? `<img src="${item.previewUrl}" style="width:100%; object-fit:contain; border-radius: 0.375rem;"/>`
        : `<video src="${item.previewUrl}" controls muted style="width:100%; border-radius: 0.375rem;"></video>`;

      const fileInfo = view === 'list' ? `<div style="margin-top: 0.4rem; font-size: 0.75rem; color: #475569">${item.name}</div>` : '';

      wrapper.innerHTML = content + fileInfo;
      wrapper.addEventListener('click', () => {
        selectedIndex = i;
        renderResultPreview();
        renderInMapContainer(dataSource[i]);
        updateCameraSelection();
      });

      container.appendChild(wrapper);
    });

    iaResult.appendChild(container);
  }

  function renderInMapContainer(item) {
  const mapIaView = document.getElementById('map-ia-view');
  if (!mapIaView) return;

  const isImage = item.type.startsWith('image/');
  mapIaView.innerHTML = '';

  if (isImage) {
    const container = document.createElement('div');
    container.className = 'zoom-container';

    const img = document.createElement('img');
    img.src = item.previewUrl;
    img.style.maxWidth = 'unset';
    img.style.maxHeight = 'unset';
    img.style.width = '100%';
    img.style.height = 'auto'; // opcional según orientación

    container.appendChild(img);
    mapIaView.appendChild(container);

    const panzoom = Panzoom(img, {
      maxScale: 5,
      minScale: 1,
      contain: 'outside'
    });

    container.addEventListener('wheel', panzoom.zoomWithWheel);
  } else {
    const video = document.createElement('video');
    video.src = item.previewUrl;
    video.controls = true;
    video.autoplay = true;
    video.loop = true;
    video.muted = true;
    video.style.maxWidth = '100%';
    video.style.maxHeight = '100%';
    video.style.objectFit = 'contain';
    mapIaView.appendChild(video);
  }
}


    const btnPrev = document.querySelector('.carousel-button.prev');
    const btnNext = document.querySelector('.carousel-button.next');
    let desplazamiento = 0;

    function getActiveCameraList() {
    const normal = document.getElementById('camara-lista');
    const ia = document.getElementById('camara-ia-lista');
    return !ia?.classList.contains('hidden') ? ia : normal;
    }

    function updateCarousel(direccion) {
    const carrusel = getActiveCameraList();
    if (!carrusel) return;

    const item = carrusel.querySelector('.camera-item');
    if (!item) return;

    const anchoItem = item.offsetWidth + 8;
    const totalItems = carrusel.querySelectorAll('.camera-item').length;
    const visibleItems = 4;
    const maxDesplazamiento = (totalItems * anchoItem) - (visibleItems * anchoItem);

    if (direccion === 'next') {
        desplazamiento = Math.min(desplazamiento + anchoItem, maxDesplazamiento);
    } else {
        desplazamiento = Math.max(desplazamiento - anchoItem, 0);
    }

    carrusel.style.transform = `translateX(-${desplazamiento}px)`;
    }

    btnNext?.addEventListener('click', () => updateCarousel('next'));
    btnPrev?.addEventListener('click', () => updateCarousel('prev'));




});
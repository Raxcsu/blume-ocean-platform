document.addEventListener('DOMContentLoaded', () => {
  const tabButtons = document.querySelectorAll('.tab-btn');
  const panels = document.querySelectorAll('.right-panel');

  const mapboxView = document.getElementById('mapbox-view');
  const mapIaView = document.getElementById('map-ia-view');

  const cameraList = document.getElementById('camara-lista');
  const cameraIaList = document.getElementById('camara-ia-lista');
  const cameraTitle = document.querySelector('.camera-section .section-title');

  tabButtons.forEach(button => {
    button.addEventListener('click', () => {
      const targetId = button.dataset.tab;

      // Activar botón clicado
      tabButtons.forEach(btn => btn.classList.remove('active'));
      button.classList.add('active');

      // Mostrar panel correspondiente
      panels.forEach(panel => {
        panel.classList.toggle('hidden', panel.id !== targetId);
      });

      // Alternar vista mapa
      if (mapboxView && mapIaView) {
        if (targetId === 'panel-ia') {
          mapboxView.classList.add('hidden');
          mapIaView.classList.remove('hidden');
        } else {
          mapboxView.classList.remove('hidden');
          mapIaView.classList.add('hidden');
          if (window.dron_map?.resize) window.dron_map.resize();
        }
      }

      // Alternar cámara (si usas dos listas)
      if (cameraList && cameraIaList) {
        if (targetId === 'panel-ia') {
          cameraList.classList.add('hidden');
          cameraIaList.classList.remove('hidden');
          if (cameraTitle) cameraTitle.textContent = 'Archivos subidos';
        } else {
          cameraList.classList.remove('hidden');
          cameraIaList.classList.add('hidden');
          if (cameraTitle) cameraTitle.textContent = 'Cámaras';
        }
      }
    });
  });
});

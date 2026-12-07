// UTILIDADES Y CONFIGURACIÓN
const utils = {
  // Función para hacer peticiones JSON con CSRF token
  fetchJSON: (url, opts = {}) =>
    fetch(url, { headers: { 'X-CSRFToken': window.CSRF_TOKEN }, ...opts })
      .then((r) => r.json()),

  /**
   * Crea o repone una fuente GeoJSON.
   * cluster = true → crea la fuente con clustering nativo.
   */
  addGeoJSON: (map, id, data, cluster = false) => {
    // quita capas que usen esa fuente para evitar "source in use"
    map.getStyle().layers
      .filter((l) => l.source === id)
      .forEach((l) => map.removeLayer(l.id));

    if (map.getSource(id)) map.removeSource(id);

    map.addSource(id, {
      type: 'geojson',
      data,
      ...(cluster && {
        cluster: true,
        clusterRadius: 35,
        clusterMaxZoom: 11,
      }),
    });
  }
};

// Registrar módulo en el namespace global
console.log('🔧 Cargando utils.js...');
console.log('🔍 BlumeHistory disponible:', !!window.BlumeHistory);

if (window.BlumeHistory && window.BlumeHistory.modules) {
  window.BlumeHistory.modules.utils = utils;
  console.log('✅ Módulo utils registrado exitosamente');
} else {
  console.error('❌ BlumeHistory namespace no disponible');
}

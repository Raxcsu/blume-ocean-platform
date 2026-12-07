// MÓDULO DE BLUME GRID
const blumeGrid = {
  // Cargar y configurar el Blume Grid con clustering
  async loadBlumeGrid(map, utils) {
    try {
      // Malla Blume con clustering nativo
      const grid = await utils.fetchJSON('/api/blume-grid/');
      utils.addGeoJSON(map, 'blume-grid', grid, true); // clustering habilitado

      // círculos de clúster
      map.addLayer({
        id: 'blume-clusters',
        type: 'circle',
        source: 'blume-grid',
        filter: ['has', 'point_count'],
        paint: {
          'circle-color': [
            'step',
            ['get', 'point_count'],
            '#57b6ae', // 1-20
            20,
            '#2e9c91', // 21-99
            100,
            '#1c2b38', // 100+
          ],
          'circle-radius': [
            'step',
            ['get', 'point_count'],
            12,
            20,
            16,
            100,
            20,
          ],
        },
      });

      // número dentro del clúster
      map.addLayer({
        id: 'blume-cluster-count',
        type: 'symbol',
        source: 'blume-grid',
        filter: ['has', 'point_count'],
        layout: {
          'text-field': '{point_count_abbreviated}',
          'text-font': ['DIN Pro Medium', 'Arial Unicode MS Bold'],
          'text-size': 11,
        },
        paint: { 'text-color': '#ffffff' },
      });

      // puntos individuales
      map.addLayer({
        id: 'blume-unclustered',
        type: 'circle',
        source: 'blume-grid',
        filter: ['!', ['has', 'point_count']],
        paint: {
          'circle-radius': 3,
          'circle-color': '#f5a623',
          'circle-opacity': 0.75,
        },
      });

      // Configurar eventos
      this.setupEvents(map);

    } catch (error) {
      console.error('Error loading Blume Grid:', error);
    }
  },

  // Configurar eventos del Blume Grid
  setupEvents(map) {
    // zoom-in al pulsar un clúster
    map.on('click', 'blume-clusters', (e) => {
      if (!e.features || !e.features[0]) {
        console.warn('No features found in cluster click event');
        return;
      }
      
      const src = map.getSource('blume-grid');
      const clusterId = e.features[0].properties.cluster_id;
      src.getClusterExpansionZoom(clusterId, (err, zoom) => {
        if (err) return;
        map.easeTo({
          center: e.features[0].geometry.coordinates,
          zoom,
          duration: 650,
        });
      });
    });

    // popup en puntos individuales
    map.on('click', 'blume-unclustered', (e) => {
      const [lon, lat] = e.features[0].geometry.coordinates;
      new mapboxgl.Popup()
        .setLngLat([lon, lat])
        .setHTML(
          `<div class="p-2 text-[12px] font-gelion">
             <b>Celda (5 km)</b><br/>
             Lat: ${lat.toFixed(4)}<br/>
             Lon: ${lon.toFixed(4)}
           </div>`
        )
        .addTo(map);
    });
  }
};

// Registrar módulo en el namespace global
if (window.BlumeHistory) {
  window.BlumeHistory.modules.blumeGrid = blumeGrid;
  console.log('📦 Módulo blumeGrid cargado');
}

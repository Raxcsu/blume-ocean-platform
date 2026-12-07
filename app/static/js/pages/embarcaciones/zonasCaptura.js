 
document.addEventListener("DOMContentLoaded", () => {
    if (window.mainMapInstance) {
      const map = window.mainMapInstance;

      function toggleLayerVisibility(selected) {
        const layers = ['heatmap-zonas', 'celdas-fill', 'celdas-outline'];
      
        layers.forEach(layer => {
          if (!map.getLayer(layer)) return;
      
          const show = (layer === 'heatmap-zonas' && selected === 'heatmap') ||
                       ((layer === 'celdas-fill' || layer === 'celdas-outline') && selected === 'celdas');
      
          map.setLayoutProperty(layer, 'visibility', show ? 'visible' : 'none');
        });
      }
  
      map.on('load', () => {
        // ================= HEATMAP (zonas-captura) =================
        if (!map.getSource('zonas-captura')) {
          map.addSource('zonas-captura', {
            type: 'geojson',
            data: '/static/data/captura_callao.geojson'
          });
  
          map.addLayer({
            id: 'heatmap-zonas',
            type: 'heatmap',
            source: 'zonas-captura',
            paint: {
              'heatmap-weight': ['get', 'intensidad'],
              'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 4, 10, 12, 40],
              'heatmap-color': [
                'interpolate',
                ['linear'],
                ['heatmap-density'],
                0, 'rgba(0, 0, 255, 0)',
                0.2, '#57b6ae',
                0.4, '#fbb03b',
                0.6, '#ff7043',
                1, '#ff1744'
              ],
              'heatmap-opacity': 0.85
            }
          });
        }
  
        // ================= POLÍGONOS DE CELDAS =================
        if (!map.getSource('captura-celdas')) {
          map.addSource('captura-celdas', {
            type: 'geojson',
            data: '/static/data/captura_callao_celdas_avg.geojson'
          });
  
          map.addLayer({
            id: 'celdas-fill',
            type: 'fill',
            source: 'captura-celdas',
            paint: {
              'fill-color': [
                'interpolate',
                ['linear'],
                ['get', 'intensidad'],
                0, '#57b6ae',
                0.5, '#fbb03b',
                0.75, '#ff7043',
                1, '#ff1744'
              ],
              'fill-opacity': 0.6
            }
          });
  
          map.addLayer({
            id: 'celdas-outline',
            type: 'line',
            source: 'captura-celdas',
            paint: {
              'line-color': '#1c2b38',
              'line-width': 0.5
            }
          });
  
          // ================= POPUPS INTERACTIVOS =================
          map.on('click', 'celdas-fill', (e) => {
            const props = e.features[0].properties;
            const coords = e.lngLat;
  
            new mapboxgl.Popup()
              .setLngLat(coords)
              .setHTML(`
                <div class="text-[13px] font-gelion text-darkblue">
                  <strong>Celda Marina</strong><br/>
                  Intensidad: <span class="font-semibold text-red-600">${parseFloat(props.intensidad).toFixed(2)}</span>
                </div>
              `)
              .addTo(map);
          });
  
          map.on('mouseenter', 'celdas-fill', () => {
            map.getCanvas().style.cursor = 'pointer';
          });
  
          map.on('mouseleave', 'celdas-fill', () => {
            map.getCanvas().style.cursor = '';
          });
        }
      });

      document.querySelectorAll('.btn-capa').forEach(btn => {
        btn.addEventListener('click', () => {
          const selected = btn.dataset.layer;
      
          // Mapear qué capas controla cada botón
          const capas = {
            heatmap: ['heatmap-zonas'],
            celdas: ['celdas-fill', 'celdas-outline']
          };
      
          // Alternar visibilidad
          capas[selected].forEach(layerId => {
            if (!map.getLayer(layerId)) return;
            const current = map.getLayoutProperty(layerId, 'visibility');
            const visible = current === 'none' ? 'visible' : 'none';
            map.setLayoutProperty(layerId, 'visibility', visible);
          });
      
          // Estilo del botón (toggle visual)
          const isActive = btn.classList.contains('bg-blue-700');
          btn.classList.toggle('bg-blue-700', !isActive);
          btn.classList.toggle('bg-gray-500', isActive);
        });
      });
      

    }
  });
  
  
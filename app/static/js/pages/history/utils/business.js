// MÓDULO DE FUNCIONES DE NEGOCIO
const business = {
  userInfo: null, // Cache para información del usuario

  // Obtener información del usuario
  async getUserInfo() {
    if (this.userInfo) return this.userInfo;
    
    try {
      const response = await fetch('/api/user-info/', {
        headers: { 'X-CSRFToken': window.CSRF_TOKEN }
      });
      
      if (!response.ok) {
        throw new Error(`Error HTTP: ${response.status}`);
      }
      
      this.userInfo = await response.json();
      console.log('🏢 Información del usuario:', this.userInfo);
      return this.userInfo;
    } catch (error) {
      console.error('Error loading user info:', error);
      return null;
    }
  },

  // Obtener embarcaciones según permisos del usuario
  async loadVessels() {
    try {
      const userInfo = await this.getUserInfo();
      if (!userInfo) throw new Error('No se pudo obtener información del usuario');

      const companyId = userInfo.company_id || userInfo.company?.id;
      console.log('🆔 Company ID:', companyId);
      console.log('👑 Can see all:', userInfo.can_see_all);

      let vesselsUrl;
      if (userInfo.can_see_all && !companyId) {
        // Super admin sin empresa específica - ver todas
        vesselsUrl = '/api/vessels/all/';
        console.log('🌍 Super admin - cargando todas las embarcaciones');
      } else if (companyId) {
        // Usuario con empresa específica
        vesselsUrl = `/api/vessels/${companyId}/`;
        console.log('🏢 Usuario con empresa - cargando embarcaciones de la empresa');
      } else {
        throw new Error('Usuario sin permisos para ver embarcaciones');
      }

      console.log('🔗 URL de embarcaciones:', vesselsUrl);
      
      const response = await fetch(vesselsUrl, {
        headers: { 'X-CSRFToken': window.CSRF_TOKEN }
      });
      
      if (!response.ok) {
        throw new Error(`Error HTTP: ${response.status} - ${response.statusText}`);
      }
      
      const vessels = await response.json();
      console.log('⚓ Datos de embarcaciones:', vessels);
      return vessels;
    } catch (error) {
      console.error('Error loading vessels:', error);
      return [];
    }
  },

  // Obtener puntos de empresa según permisos del usuario
  async getCompanyPoints() {
    try {
      const userInfo = await this.getUserInfo();
      if (!userInfo) throw new Error('No se pudo obtener información del usuario');

      const companyId = userInfo.company_id || userInfo.company?.id;

      let companyPointsUrl;
      if (userInfo.can_see_all && !companyId) {
        companyPointsUrl = '/api/company-points/all/';
      } else if (companyId) {
        companyPointsUrl = `/api/company-points/${companyId}/`;
      } else {
        throw new Error('Usuario sin permisos para ver puntos de empresa');
      }

      console.log('🔗 URL de puntos de empresa:', companyPointsUrl);
      
      const response = await fetch(companyPointsUrl, {
        headers: { 'X-CSRFToken': window.CSRF_TOKEN }
      });
      
      if (!response.ok) {
        throw new Error(`Error HTTP: ${response.status}`);
      }
      
      const points = await response.json();
      console.log('📊 Respuesta de puntos de empresa:', points);
      
      // Asegurar que siempre retornamos un array
      if (Array.isArray(points)) {
        return points;
      } else if (points && points.features && Array.isArray(points.features)) {
        return points.features;
      } else {
        console.warn('⚠️ Respuesta de API no es un array:', points);
        return [];
      }
    } catch (error) {
      console.error('Error loading company points:', error);
      return []; // Retornar array vacío en caso de error
    }
  },

  // Filtrar por rango de fechas
  filterByDateRange(data, startDate, endDate) {
    if (!startDate || !endDate) return data;
    
    return data.filter(item => {
      const itemDate = new Date(item.date || item.timestamp);
      return itemDate >= new Date(startDate) && itemDate <= new Date(endDate);
    });
  },

  // Formatear datos para mostrar
  formatDisplayData(data, type = 'points') {
    if (type === 'points') {
      this.updatePointsTable(data);
    } else if (type === 'vessels') {
      this.updateVesselsTable(data);
    }
  },

  // Actualizar tabla de puntos de captura
  updatePointsTable(points) {
    const tbody = document.getElementById('points-table-body');
    if (!tbody) {
      console.warn('⚠️ Elemento points-table-body no encontrado');
      return;
    }

    console.log('📊 Actualizando tabla de puntos con:', points);

    // Verificar que points es un array
    if (!Array.isArray(points)) {
      console.error('❌ points no es un array:', points);
      tbody.innerHTML = `
        <tr>
          <td colspan="5" class="px-3 py-4 text-center text-sm text-red-500">
            Error: formato de datos incorrecto
          </td>
        </tr>
      `;
      return;
    }

    if (points.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="5" class="px-3 py-4 text-center text-sm text-gray-500">
            No hay puntos de captura disponibles
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = points.map(point => {
      // Extraer coordenadas según el formato del punto
      let lat, lon, company, pointId, metadata;
      
      // Si es un Feature de GeoJSON (formato del API company-points)
      if (point.type === 'Feature') {
        lat = point.geometry?.coordinates?.[1]; // GeoJSON: [lon, lat]
        lon = point.geometry?.coordinates?.[0];
        company = point.properties?.company || 'Sin empresa';
        pointId = point.properties?.id;
        metadata = point.properties;
      } else {
        // Si es un objeto directo (formato alternativo)
        lat = point.lat || point.latitude;
        lon = point.lon || point.longitude;
        company = point.company_name || point.company || 'Sin empresa';
        pointId = point.id;
        metadata = point.metadata || point;
      }

      console.log(`📍 Punto ${pointId}: lat=${lat}, lon=${lon}, company=${company}`);

      return `
        <tr class="hover:bg-gray-50 transition-colors">
          <td class="px-2 py-2 text-center" title="${company}">
            <div class="w-6 h-6 bg-blue-100 rounded-full flex items-center justify-center mx-auto">
              <i data-lucide="building-2" class="w-3 h-3 text-blue-600"></i>
            </div>
          </td>
          <td class="px-3 py-2">
            ${lat && lon ? `
              <div class="text-sm text-gray-900">
                ${parseFloat(lat).toFixed(4)}, ${parseFloat(lon).toFixed(4)}
              </div>
              <div class="text-xs text-gray-500">
                <button class="text-blue-500 hover:text-blue-700" onclick="main.flyToLocation(${lat}, ${lon})">
                  <i data-lucide="map-pin" class="w-3 h-3 inline mr-1"></i>Ver en mapa
                </button>
              </div>
            ` : `
              <div class="text-sm text-red-500">Sin coordenadas</div>
            `}
          </td>
          <td class="px-2 py-2 text-center">
            <span class="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
              ${metadata?.captures || metadata?.capture_count || 0}
            </span>
          </td>
          <td class="px-2 py-2 text-center">
            <button 
              onclick="window.showMetadataModal(${JSON.stringify(metadata).replace(/"/g, '&quot;')})"
              class="px-2 py-1 bg-blue-500 hover:bg-blue-600 text-white text-xs rounded transition-colors"
              title="Ver metadata"
            >
              <i data-lucide="info" class="w-3 h-3"></i>
            </button>
          </td>
          <td class="px-3 py-3 whitespace-nowrap text-sm text-gray-500">
            <div class="flex space-x-1">
              <button class="text-blue-500 hover:text-blue-700 p-1" onclick="main.editPoint(${pointId})" title="Editar">
                <i data-lucide="edit-2" class="w-4 h-4"></i>
              </button>
              <button class="text-red-500 hover:text-red-700 p-1" onclick="main.deletePoint(${pointId})" title="Eliminar">
                <i data-lucide="trash-2" class="w-4 h-4"></i>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    // Reinicializar iconos de Lucide
    if (window.lucide) lucide.createIcons();
  },

  // Actualizar tabla de embarcaciones
  updateVesselsTable(vessels) {
    const tbody = document.getElementById('vessels-table-body');
    if (!tbody) {
      console.warn('⚠️ Elemento vessels-table-body no encontrado');
      return;
    }

    console.log('🚢 Actualizando tabla de embarcaciones con:', vessels);

    // Verificar que vessels es un array
    if (!Array.isArray(vessels)) {
      console.error('❌ vessels no es un array:', vessels);
      tbody.innerHTML = `
        <tr>
          <td colspan="5" class="px-3 py-4 text-center text-sm text-red-500">
            Error: formato de datos incorrecto
          </td>
        </tr>
      `;
      return;
    }

    if (vessels.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="5" class="px-3 py-4 text-center text-sm text-gray-500">
            No hay embarcaciones disponibles
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = vessels.map(vessel => {
      // Extraer coordenadas - el API devuelve lat y lon directamente
      const lat = vessel.lat;
      const lon = vessel.lon;
      
      console.log(`🚢 Embarcación ${vessel.name}: lat=${lat}, lon=${lon}`);

      return `
        <tr class="hover:bg-gray-50 transition-colors">
          <td class="px-2 py-2">
            <div class="text-sm font-medium text-gray-900">${vessel.name}</div>
            <div class="text-xs text-gray-500">${vessel.company_name || vessel.company || 'Sin empresa'}</div>
          </td>
          <td class="px-2 py-2">
            <div class="text-xs text-gray-500">
              ${vessel.imo_number ? `IMO: ${vessel.imo_number}` : 'Sin IMO'}
            </div>
            <div class="text-xs text-gray-500">
              ${vessel.especie ? vessel.especie : 'Sin especie'}${vessel.capacity_tons ? ` • ${vessel.capacity_tons}t` : ''}
            </div>
          </td>
          <td class="px-2 py-2">
            ${lat && lon ? `
              <div class="text-sm text-gray-900">
                ${parseFloat(lat).toFixed(4)}, ${parseFloat(lon).toFixed(4)}
              </div>
              <div class="text-xs text-gray-500">
                <button class="text-blue-500 hover:text-blue-700" onclick="main.flyToLocation(${lat}, ${lon})">
                  <i data-lucide="map-pin" class="w-3 h-3 inline mr-1"></i>Ver
                </button>
              </div>
            ` : `
              <div class="text-sm text-red-500">Sin coordenadas</div>
            `}
          </td>
          <td class="px-2 py-2 text-center">
            <span class="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
              vessel.status === 'en puerto' ? 'bg-green-100 text-green-800' :
              vessel.status === 'navegando' ? 'bg-blue-100 text-blue-800' :
              vessel.status === 'pescando' ? 'bg-yellow-100 text-yellow-800' :
              'bg-gray-100 text-gray-800'
            }">
              ${vessel.status || 'N/A'}
            </span>
          </td>
          <td class="px-2 py-2 text-center">
            <div class="flex justify-center space-x-1">
              <button class="text-blue-500 hover:text-blue-700 p-1" onclick="main.editVessel(${vessel.id})" title="Editar">
                <i data-lucide="edit-2" class="w-3 h-3"></i>
              </button>
              <button class="text-red-500 hover:text-red-700 p-1" onclick="main.deleteVessel(${vessel.id})" title="Eliminar">
                <i data-lucide="trash-2" class="w-3 h-3"></i>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    // Reinicializar iconos de Lucide
    if (window.lucide) lucide.createIcons();
  }
};

// Registrar módulo en el namespace global
if (window.BlumeHistory) {
  window.BlumeHistory.modules.business = business;
  console.log('📦 Módulo business cargado');
}

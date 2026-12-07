# ee_utils/ee_layers.py

import ee
from .config import COASTAL_PERU, LAYERS_CONFIG

def get_altimetry_layer(start_date, end_date):
    """Genera capa de altimetría (elevación de la superficie del mar)."""
    config = LAYERS_CONFIG['altimetry']
    try:
        collection = ee.ImageCollection(config['collection_id']) \
            .filterDate(start_date, end_date) \
            .select(config['band'])
        
        if collection.size().getInfo() == 0:
            raise ValueError("No hay datos de altimetría disponibles")
        
        image = collection.mean().clip(COASTAL_PERU)
        
        # Obtener estadísticas para definir el rango de valores visuales
        stats = image.reduceRegion(
            reducer=ee.Reducer.minMax(),
            geometry=COASTAL_PERU,
            scale=5000,
            maxPixels=1e13
        ).getInfo()
        
        vis_params = {
            'min': stats.get('surface_elevation_min', -5),
            'max': stats.get('surface_elevation_max', 5),
            'palette': config['vis_params']['palette']
        }
        
        map_id = image.getMapId(vis_params)
        
        return {
            'tile_url': map_id['tile_fetcher'].url_format,
            'min': vis_params['min'],
            'max': vis_params['max'],
            'palette': vis_params['palette']
        }
        
    except Exception as e:
        print(f"Error capa altimetría: {str(e)}")
        return None
    
def get_hycom_current_speed(start_date='2023-01-01', end_date='2023-01-31', region=None):
    """
    Calcula la magnitud de la velocidad de corrientes marinas a partir del dataset
    'HYCOM/sea_water_velocity' en un rango de fechas dado.
    
    :param start_date: Fecha de inicio en formato 'YYYY-MM-DD'
    :param end_date: Fecha de fin en formato 'YYYY-MM-DD'
    :param region: ee.Geometry a recortar. Si None, no se recorta.
    :return: Diccionario con 'tile_url' y opcionalmente 'geometry'
    """
    try:
        # 1. Crear la ImageCollection filtrada por fecha
        ic = ee.ImageCollection('HYCOM/sea_water_velocity') \
                .filterDate(start_date, end_date)

        # Verificar que existan imágenes en el rango
        if ic.size().getInfo() == 0:
            raise ValueError(f"No hay datos HYCOM para el rango {start_date} - {end_date}")

        # 2. Seleccionar las bandas U y V, y hacer una media en el periodo
        mean_velocity = ic.select(['velocity_u_0', 'velocity_v_0']).mean()

        # 3. Dividir entre 1000 (según la documentación) para escalar los valores
        mean_velocity = mean_velocity.divide(1000)

        # 4. Calcular la magnitud de la velocidad: speed = sqrt(u^2 + v^2)
        speed = mean_velocity.select('velocity_u_0') \
                             .hypot(mean_velocity.select('velocity_v_0')) \
                             .rename('speed')

        # 5. Recortar la imagen a tu región (si se especifica)
        if region:
            speed = speed.clip(region)

        # 6. Definir parámetros de visualización
        #    Ajusta 'max' según el rango esperado de la velocidad (m/s).
        vis_params = {
            'min': 0,
            'max': 2,
            'palette': [
                '#313695', '#4575b4', '#74add1', '#abd9e9', 
                '#e0f3f8', '#ffffbf', '#fee090', '#fdae61', 
                '#f46d43', '#d73027', '#a50026'
            ]
        }

        # 7. Obtener la URL de teselas
        map_id = speed.getMapId(vis_params)

        result = {
            'tile_url': map_id['tile_fetcher'].url_format
        }
        if region:
            result['geometry'] = region.getInfo()

        return result

    except Exception as e:
        print("Error generating HYCOM current speed:", e)
        return None

def get_ee_layer(collection_id, band, vis_params, geometry, start_date, end_date):
    """
    Función genérica para obtener una capa de Earth Engine.
    """
    try:
        dataset = ee.ImageCollection(collection_id).filterDate(start_date, end_date)
        image = dataset.select(band)
        if image.size().getInfo() == 0:
            raise ValueError("No hay datos para el rango de fechas seleccionado")
        mean_image = image.mean().clip(geometry)
        map_id = mean_image.getMapId(vis_params)
        return {
            'tile_url': map_id['tile_fetcher'].url_format,
            'geometry': geometry.getInfo()
        }
    except Exception as e:
        print(f"Error generating EE layer: {str(e)}")
        return None

def get_salinity_layer(start_date, end_date):
    """Genera capa de salinidad con estadísticas dinámicas"""
    config = LAYERS_CONFIG['salinity']
    try:
        collection = ee.ImageCollection(config['collection_id']) \
            .filterDate(start_date, end_date) \
            .select(config['band'])
        
        if collection.size().getInfo() == 0:
            raise ValueError("No hay datos de salinidad disponibles")
        
        image = collection.mean().multiply(config['scale_factor'])
        stats = image.reduceRegion(
            reducer=ee.Reducer.minMax(),
            geometry=COASTAL_PERU,
            scale=5000,
            maxPixels=1e13
        ).getInfo()
        
        vis_params = {
            'min': stats.get('salinity_0_min', 30),
            'max': stats.get('salinity_0_max', 40),
            'palette': config['vis_params']['palette']
        }
        
        map_id = image.getMapId(vis_params)
        
        return {
            'tile_url': map_id['tile_fetcher'].url_format,
            'min': vis_params['min'],
            'max': vis_params['max'],
            'palette': vis_params['palette']
        }
        
    except Exception as e:
        print(f"Error capa salinidad: {str(e)}")
        return None

def generate_layers(start_date, end_date):
    layers = {}
    for key, config in LAYERS_CONFIG.items():
        try:
            if key == 'regions':
                layer_data = get_regions_layer()
                layers[key] = {
                    'name': config['name'],
                    'type': 'geojson',
                    'data': layer_data['data'],
                    'style': config['style'],
                    'departments': config['departments']
                }
                
            elif key == 'hycom_currents':
                layer_data = get_hycom_current_speed(
                    start_date=start_date,
                    end_date=end_date,
                    region=COASTAL_PERU
                )
                if layer_data:
                    layers[key] = {
                        'name': config['name'],
                        'tile_url': layer_data['tile_url']
                    }
                    
            elif key == 'salinity':
                layer_data = get_salinity_layer(start_date, end_date)
                if layer_data:
                    layers[key] = {
                        'name': config['name'],
                        'tile_url': layer_data['tile_url'],
                        'min': layer_data['min'],
                        'max': layer_data['max'],
                        'palette': layer_data['palette']
                    }
            
            elif key == 'altimetry':  # Añadido para altimetría
                layer_data = get_altimetry_layer(start_date, end_date)
                if layer_data:
                    layers[key] = {
                        'name': config['name'],
                        'tile_url': layer_data['tile_url'],
                        'min': layer_data['min'],
                        'max': layer_data['max'],
                        'palette': layer_data['palette']
                    }
                    
            else:
                layer_data = get_standard_layer(config, start_date, end_date)
                if layer_data:
                    layers[key] = {
                        'name': config['name'],
                        'tile_url': layer_data['tile_url']
                    }
                    
        except Exception as e:
            print(f"Error en capa {key}: {str(e)}")
            continue
            
    return layers

def get_standard_layer(config, start_date, end_date):
    """Maneja capas simples con ImageCollection"""
    collection = ee.ImageCollection(config['collection_id']) \
        .filterDate(start_date, end_date) \
        .select(config['band'])
    
    if collection.size().getInfo() == 0:
        raise ValueError(f"No hay datos para {config['name']}")
    
    image = collection.mean().clip(COASTAL_PERU)
    map_id = image.getMapId(config['vis_params'])
    
    return {
        'tile_url': map_id['tile_fetcher'].url_format,
        'geometry': COASTAL_PERU.getInfo()
    }

def get_regions_layer():
    """Obtiene las regiones costeras desde EE"""
    regions = ee.FeatureCollection(LAYERS_CONFIG['regions']['ee_collection'])
    costa = regions.filter(ee.Filter.inList('ADM1_NAME', LAYERS_CONFIG['regions']['departments']))
    
    # Obtener información y validar
    geojson_data = costa.getInfo()
    
    # Validar estructura del GeoJSON
    if not geojson_data or 'features' not in geojson_data:
        raise ValueError("Error al obtener datos de regiones desde EE")
    
    return {
        'data': geojson_data,
        'style': LAYERS_CONFIG['regions']['style']
    }




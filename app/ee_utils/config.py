# ee_utils/config.py

import ee

# Define la geometría para la costa de Perú
COASTAL_PERU = ee.Geometry.Polygon([
    [
         [-88.0, -3.0],  # Extiende más al oeste y norte
        [-88.0, -18.5], # Mantiene línea recta en el oeste
        [-70.0, -18.7], # Extremo sureste
        [-70.0, -3.0],  # Extremo noreste
        [-88.0, -3.0]   # Cierra el polígono
    ]
])

# Diccionario de configuración para cada capa
LAYERS_CONFIG = {
    'sst': {
        'collection_id': 'NOAA/CDR/OISST/V2_1',
        'band': 'sst',
        'vis_params': {
            'min': -180.0,
            'max': 3000.0,
            'palette': [
                '040274', '040281', '0502a3', '0502b8', '0502ce', '0502e6',
                '0602ff', '235cb1', '307ef3', '269db1', '30c8e2', '32d3ef',
                '3be285', '3ff38f', '86e26f', '3ae237', 'b5e22e', 'd6e21f',
                'fff705', 'ffd611', 'ffb613', 'ff8b13', 'ff6e08', 'ff500d',
                'ff0000', 'de0101', 'c21301', 'a71001', '911003'
            ]
        },
        'name': 'Temperatura del Mar'
    },
    "salinity": {
        "collection_id": "HYCOM/sea_temp_salinity",
        "band": "salinity_0",
        "vis_params": {
            "min": 30,
            "max": 40,
            "palette": ["blue", "cyan", "yellow", "red"]
        },
        "name": "Salinidad del Mar",
        "scale_factor": 0.001  # Factor de escala para la salinidad
    },
    'hycom_currents': {
        'collection_id': 'HYCOM/sea_water_velocity',
        'custom_function': 'get_hycom_current_speed',  # Indicador de función especial
        'name': 'Corrientes (HYCOM)'
    },
    'altimetry': {
        'collection_id': 'HYCOM/sea_surface_elevation',
        'band': 'surface_elevation',  # Suponiendo que el nombre de la banda es "elevation"
        'vis_params': {
            'min': -5,
            'max': 5,
            'palette': ['0000FF', '00FFFF', 'FFFFFF', 'FF0000']
        },
        'name': 'Altimetría del Mar'
    },
    "regions": {
        "ee_collection": "FAO/GAUL/2015/level1",
        "name": "Regiones Costeras de Perú",
        "departments": [
            "Tumbes", "Piura", "Lambayeque", "La Libertad", "Ancash",
            "Lima", "Ica", "Arequipa", "Moquegua", "Tacna"
        ],
        "style": {
            "color": "#FF0000",
            "weight": 1.5,
            "fillOpacity": 0.1
        }
    }
}



"""
'chlorophyll': {
        'collection_id': 'NASA/OCEANDATA/MODIS-Aqua/L3SMI',
        'band': 'chlor_a',  # Confirma que este es el nombre correcto de la banda
        'vis_params': {
            'min': 0.0,
            'max': 20.0,
            'palette': ['blue', 'green', 'yellow', 'red']
        },
        'name': 'Clorofila'
    },
"""
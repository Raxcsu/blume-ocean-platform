from django.shortcuts import render
import json
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from app.ee_utils.ee_layers import generate_layers  # Función que devuelve las capas configuradas
from app.models import TimeSeriesData
from django.conf import settings
import random
import time

def satelite(request):
    costa_regiones= ["Tumbes","Piura","Lambayeque","La Libertad","Ancash","Ica","Lima","Callao","Arequipa","Moquegua","Tacna"]
    context = {
        'costa_regiones': costa_regiones,
        'mapbox_token': settings.MAPBOX_TOKEN
    }
    return render(request, 'satelite/satelite.html', context)

@csrf_exempt
def api_punto_data(request):
    """
    API endpoint para obtener datos de un punto específico
    Simula datos oceanográficos para demostración
    """
    if request.method == 'GET':
        try:
            # Obtener parámetros
            lat = float(request.GET.get('lat', 0))
            lng = float(request.GET.get('lng', 0))
            layer = request.GET.get('layer', 'sst')
            
            # Simular un pequeño delay para mostrar el loading
            time.sleep(0.5)
            
            # Generar datos simulados basados en la ubicación
            data = generate_simulated_point_data(lat, lng, layer)
            
            return JsonResponse({
                'success': True,
                'values': data,
                'coordinates': {
                    'lat': lat,
                    'lng': lng
                },
                'layer': layer
            })
            
        except Exception as e:
            return JsonResponse({
                'success': False,
                'error': str(e)
            }, status=400)
    
    return JsonResponse({'success': False, 'error': 'Method not allowed'}, status=405)

def generate_simulated_point_data(lat, lng, layer):
    """
    Genera datos simulados realistas para un punto específico
    """
    # Factores basados en ubicación (más realista para Perú)
    distance_from_coast = abs(lng + 78)  # Distancia aproximada de la costa peruana
    latitude_factor = (lat + 18) / 18  # Factor basado en latitud (sur = más frío)
    
    data = []
    
    if layer in ['sst', 'chlorophyll', 'currents']:
        # Temperatura Superficial del Mar
        base_temp = 20 - (latitude_factor * 5)  # Más frío al sur
        temp_variation = random.uniform(-2, 2)
        sst = round(base_temp + temp_variation, 1)
        data.append({
            'label': 'Temperatura Superficial',
            'value': str(sst),
            'unit': '°C'
        })
        
        # Clorofila-a (más alta cerca de la costa)
        base_chl = max(0.1, 2.0 - (distance_from_coast * 0.3))
        chl_variation = random.uniform(-0.2, 0.3)
        chlorophyll = round(max(0.05, base_chl + chl_variation), 2)
        data.append({
            'label': 'Clorofila-a',
            'value': str(chlorophyll),
            'unit': 'mg/m³'
        })
        
        # Velocidad de Corriente (Corriente de Humboldt)
        base_current = 0.3 + (abs(lat + 12) * 0.02)  # Más fuerte en el centro
        current_variation = random.uniform(-0.1, 0.1)
        current_speed = round(max(0.05, base_current + current_variation), 2)
        data.append({
            'label': 'Velocidad de Corriente',
            'value': str(current_speed),
            'unit': 'm/s'
        })
        
        # Profundidad estimada
        depth = int(distance_from_coast * 200 + random.uniform(-50, 100))
        depth = max(10, depth)  # Mínimo 10m
        data.append({
            'label': 'Profundidad Estimada',
            'value': str(depth),
            'unit': 'm'
        })
        
        # Salinidad
        salinity = round(34.5 + random.uniform(-0.5, 0.5), 1)
        data.append({
            'label': 'Salinidad',
            'value': str(salinity),
            'unit': 'PSU'
        })
        
        # pH del agua
        ph = round(8.1 + random.uniform(-0.2, 0.1), 2)
        data.append({
            'label': 'pH del Agua',
            'value': str(ph),
            'unit': ''
        })
    
    return data

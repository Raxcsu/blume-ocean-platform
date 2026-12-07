from django.shortcuts import render
from django.conf import settings

def dron(request):

    # Contexto para la plantilla
    context = {
        'title': 'Dron',
        'description': 'Visualiza el mapa de drones',
        'mapbox_token': settings.MAPBOX_TOKEN
    }

    
    return render(request, "dron/dron.html", context)
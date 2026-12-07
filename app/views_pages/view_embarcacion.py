from django.shortcuts import render
from django.conf import settings
from django.core.serializers.json import DjangoJSONEncoder
import json
from app.models import MapMarker
from app.models import MapConfig
from django.contrib.auth.decorators import login_required
from django.views.decorators.http import require_POST
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt

@login_required
def embarcacion(request):
    # Solo los marcadores globales (sin config)
    global_markers = MapMarker.objects.filter(map_config=None)

    marker_data = []
    for m in global_markers:
        marker_data.append({
            "nombre": m.label,
            "lat": m.lat,
            "lon": m.lon,
            "tipo": m.entity_type,
            "empresa": m.company.name if m.company else None,
            "color": m.color,
            "extra": m.extra_data,
            "empresa_ruc": m.company.ruc if m.company else None,
            "empresa_desc": m.company.description if m.company else None,
        })

    # Mapas personalizados del usuario
    user_maps = MapConfig.objects.filter(owner=request.user).order_by('-created_at')

    regiones = ["Tumbes", "Piura", "Lambayeque", "La Libertad", "Ancash", "Lima", "Ica", "Arequipa", "Moquegua", "Tacna","Callao"]

    context = {
        'mapbox_token': settings.MAPBOX_TOKEN,
        'markers': json.dumps(marker_data, cls=DjangoJSONEncoder),
        'regiones': regiones,
        'user_maps': user_maps,  # pasamos los mapas del usuario
    }
    return render(request, "embarcacion/embarcacion.html", context)

@csrf_exempt
@require_POST
@login_required
def crear_mapa_personalizado(request):
    import json
    data = json.loads(request.body)
    name = data.get("name")
    base_type = data.get("base")
    center_lat = data.get("center_lat", -12.05)
    center_lon = data.get("center_lon", -77.05)
    zoom = data.get("zoom", 4.5)
    style = data.get("style", 'mapbox://styles/mapbox/streets-v12')

    new_map = MapConfig.objects.create(
        name=name,
        owner=request.user,
        center_lat=center_lat,
        center_lon=center_lon,
        zoom=zoom,
        style=style
    )

    markers_data = []

    # Copiar marcadores si es "general"
    if base_type == "general":
        global_markers = MapMarker.objects.filter(map_config=None)
        for marker in global_markers:
            marker.pk = None
            marker.map_config = new_map
            marker.save()

            # Serializar marcador clonado
            markers_data.append({
                "nombre": marker.label,
                "lat": marker.lat,
                "lon": marker.lon,
                "tipo": marker.entity_type,
                "empresa": marker.company.name if marker.company else None,
                "color": marker.color,
                "extra": marker.extra_data,
                "empresa_ruc": marker.company.ruc if marker.company else None,
                "empresa_desc": marker.company.description if marker.company else None,
            })

    return JsonResponse({
        "id": new_map.id,
        "name": new_map.name,
        "center": [new_map.center_lat, new_map.center_lon],
        "zoom": new_map.zoom,
        "style": new_map.style,
        "markers": markers_data  # ✅ lo devolvemos directamente aquí
    })


@require_POST
@login_required
def agregar_marcador(request):
    data = json.loads(request.body)
    map_id = data["map_id"]
    map_config = MapConfig.objects.get(id=map_id, owner=request.user)

    marcador = MapMarker.objects.create(
        map_config=map_config,
        lat=data["lat"],
        lon=data["lon"],
        label="Nuevo marcador",
        entity_type="Personalizado",
        color="#4275ff",
        extra_data={"icon": data["icon"]}
    )

    return JsonResponse({
        "lat": marcador.lat,
        "lon": marcador.lon,
        "icon": data["icon"],
        "label": marcador.label
    })

@require_POST
@login_required
def eliminar_mapa(request, map_id):
    try:
        mapa = MapConfig.objects.get(id=map_id, owner=request.user)
        mapa.delete()
        return JsonResponse({'success': True})
    except MapConfig.DoesNotExist:
        return JsonResponse({'success': False, 'error': 'Mapa no encontrado'})


@login_required
def obtener_marcadores(request, map_id):
    marcadores = MapMarker.objects.filter(map_config_id=map_id)

    data = []
    for m in marcadores:
        data.append({
            'lat': m.lat,
            'lon': m.lon,
            'icon': m.extra_data.get('icon') if m.extra_data else None,
            'label': m.label,
            'entity_type': m.entity_type,
            'extra_data': m.extra_data or {}
        })
    return JsonResponse(data, safe=False)

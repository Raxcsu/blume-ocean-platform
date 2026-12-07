from django.shortcuts import render
from django.conf import settings
from django.contrib.auth.decorators import login_required
from django.http import JsonResponse
from django.shortcuts import render, get_object_or_404
from app.models import (
    FishingCompany,
    BlumeGridPoint,
    CompanyCapturePoint,
    Vessel
)
from django.views.decorators.http import require_POST

@login_required
def api_user_info(request):
    """
    Devuelve información del usuario actual para control de privacidad.
    """
    # Verificar si es superusuario o admin
    is_admin = request.user.is_superuser or (hasattr(request.user, 'role') and request.user.role == 'admin')
    has_company = hasattr(request.user, 'company') and request.user.company
    
    user_data = {
        'id': request.user.id,
        'username': request.user.username,
        'role': getattr(request.user, 'role', 'user') if not request.user.is_superuser else 'superadmin',
        'company': request.user.company.name if has_company else None,
        'company_id': request.user.company.id if has_company else None,
        'can_see_all': is_admin,
        'is_admin': is_admin,
        'is_superuser': request.user.is_superuser,
        'display_name': (
            request.user.company.name if has_company
            else 'Sistema Blume (Super Admin)' if request.user.is_superuser
            else 'Sistema Blume' if is_admin
            else request.user.username
        ),
        'display_subtitle': (
            'Mi Empresa' if has_company
            else '👑 Super Administrador' if request.user.is_superuser
            else '👑 Administrador General' if is_admin
            else 'Usuario'
        )
    }
    return JsonResponse(user_data)

@login_required
def history(request):
    """
    Página analítica “Zona Blume”.
    • Envía la lista de compañías  → selector lateral.
    • Envía el token Mapbox        → JS en static/js/history/history.js
    """
    companies = FishingCompany.objects.all().only("id", "name", "logo")

    context = {
        "companies":              companies,
        "MAPBOX_TOKEN":    settings.MAPBOX_TOKEN,
    }
    return render(request, "history/history.html", context)

# ---------- API: malla Blume ---------------------------------------------
@login_required
def api_blume_grid(request):
    try:
        print("API Blume Grid called")  # Debug
        
        # Intentar obtener puntos de la base de datos
        blume_points = BlumeGridPoint.objects.select_related("point").all()
        print(f"Found {blume_points.count()} Blume points in database")  # Debug
        
        if blume_points.exists():
            feats = []
            for gp in blume_points:
                feats.append({
                    "type": "Feature",
                    "geometry": {
                        "type": "Point",
                        "coordinates": [float(gp.point.lon), float(gp.point.lat)]
                    },
                    "properties": {"id": gp.id}
                })
        else:
            print("No Blume points in DB, creating sample grid")  # Debug
            # Si no hay datos, crear una cuadrícula de ejemplo para Perú
            feats = []
            # Crear una cuadrícula básica para las aguas peruanas
            lat_range = [-18.5, -0.5]  # Latitud de Perú
            lon_range = [-84, -68]     # Longitud de Perú (costa)
            
            step = 1.0  # Cada 1 grado (aprox 110km) - más visible
            feature_id = 1
            
            lat = lat_range[0]
            while lat <= lat_range[1]:
                lon = lon_range[0]
                while lon <= lon_range[1]:
                    # Solo puntos en el océano (longitud menor a -70)
                    if lon < -70:
                        feats.append({
                            "type": "Feature",
                            "geometry": {
                                "type": "Point",
                                "coordinates": [lon, lat]
                            },
                            "properties": {"id": feature_id}
                        })
                        feature_id += 1
                    lon += step
                lat += step
        
        response_data = {"type": "FeatureCollection", "features": feats}
        print(f"Returning {len(feats)} features")  # Debug
        return JsonResponse(response_data)
        
    except Exception as e:
        print(f"Error in api_blume_grid: {str(e)}")  # Debug
        # En caso de error, devolver algunos puntos de ejemplo
        example_feats = [
            {"type": "Feature", "geometry": {"type": "Point", "coordinates": [-77.0, -12.0]}, "properties": {"id": 1}},
            {"type": "Feature", "geometry": {"type": "Point", "coordinates": [-77.5, -12.5]}, "properties": {"id": 2}},
            {"type": "Feature", "geometry": {"type": "Point", "coordinates": [-78.0, -13.0]}, "properties": {"id": 3}},
            {"type": "Feature", "geometry": {"type": "Point", "coordinates": [-79.0, -8.0]}, "properties": {"id": 4}},
            {"type": "Feature", "geometry": {"type": "Point", "coordinates": [-80.0, -6.0]}, "properties": {"id": 5}}
        ]
        return JsonResponse({"type": "FeatureCollection", "features": example_feats})

# ---------- API: puntos por empresa --------------------------------------
@login_required
def api_company_points(request, cid):
    """
    Devuelve los puntos capturados por una empresa (o todos).
    """
    qs = CompanyCapturePoint.objects.select_related("company")

    # Control de privacidad: superusuario o admin puede ver todos los puntos
    user_can_see_all = request.user.is_superuser or (hasattr(request.user, 'role') and request.user.role == 'admin')
    
    if cid == "all":
        if user_can_see_all:
            # Admin/Superuser puede ver todos los puntos
            pass  # qs ya incluye todos
        else:
            # Usuarios normales solo ven sus propios puntos aunque seleccionen "todas"
            qs = qs.filter(company=request.user.company) if hasattr(request.user, 'company') else qs.none()
    else:
        # Filtrar por empresa específica
        requested_company_id = int(cid) if cid.isdigit() else None
        
        # Verificar permisos: solo puede ver su propia empresa (excepto admin/superuser)
        if not user_can_see_all and hasattr(request.user, 'company'):
            if request.user.company.id != requested_company_id:
                # No tiene permisos para ver otra empresa
                qs = qs.none()
            else:
                qs = qs.filter(company_id=requested_company_id)
        else:
            # Admin/Superuser puede ver cualquier empresa
            qs = qs.filter(company_id=requested_company_id)

    features = []
    for pt in qs:
        features.append({
            "type": "Feature",
            "geometry": {
                "type": "Point",
                "coordinates": [float(pt.lon), float(pt.lat)]
            },
            "properties": {
                "id": pt.id,
                "company": pt.company.name if pt.company else "— Sin empresa —",
                "can_edit": user_can_see_all or (hasattr(request.user, 'company') and pt.company == request.user.company),
                **(pt.metadata or {})
            }
        })

    return JsonResponse({"type": "FeatureCollection", "features": features})

# ---------- API: embarcaciones -------------------------------------------
@login_required
def api_vessels(request, cid):
    """
    Devuelve las embarcaciones de una empresa (o todas).
    """
    qs = Vessel.objects.exclude(lat__isnull=True).exclude(lon__isnull=True)
    
    # Control de privacidad: superusuario o admin puede ver todas las embarcaciones
    user_can_see_all = request.user.is_superuser or (hasattr(request.user, 'role') and request.user.role == 'admin')
    
    if cid == "all":
        if not user_can_see_all:
            # Usuarios normales solo ven embarcaciones de su empresa
            if hasattr(request.user, 'company'):
                qs = qs.filter(company=request.user.company)
            else:
                qs = qs.none()
    else:
        # Filtrar por empresa específica
        requested_company_id = int(cid) if cid.isdigit() else None
        
        # Verificar permisos: solo puede ver su propia empresa (excepto admin/superuser)
        if not user_can_see_all and hasattr(request.user, 'company'):
            if request.user.company.id != requested_company_id:
                # No tiene permisos para ver otra empresa
                qs = qs.none()
            else:
                qs = qs.filter(company_id=requested_company_id)
        else:
            # Admin/Superuser puede ver cualquier empresa
            qs = qs.filter(company_id=requested_company_id)

    data = [{
        "id": v.id,
        "name": v.name,
        "lat": float(v.lat) if v.lat else None,
        "lon": float(v.lon) if v.lon else None,
        "status": v.status,
        "company_id": v.company.id if v.company else None,
        "company_name": v.company.name if v.company else "Sin empresa"
    } for v in qs]

    return JsonResponse(data, safe=False)

# ---------- API: subir puntos -------------------------------------------
@login_required
@require_POST
def api_upload_points(request):
    file = request.FILES.get("file")
    if not file:
        return JsonResponse({"success": False, "error": "Archivo no recibido"}, status=400)

    import pandas as pd
    import json
    from django.db import connection

    try:
        df = pd.read_excel(file)
    except Exception as e:
        return JsonResponse({"success": False, "error": f"Error al leer el archivo: {str(e)}"}, status=400)

    # Verificación estricta de columnas requeridas
    required = {"Latitud", "Longitud", "Tonelada", "Embarcación", "Fecha"}
    if not required.issubset(df.columns):
        return JsonResponse({
            "success": False,
            "error": f"El archivo debe tener estas columnas: {', '.join(required)}"
        }, status=400)

    # Limpieza de filas incompletas
    df = df.dropna(subset=["Latitud", "Longitud", "Embarcación", "Fecha"])

    # Empresa asociada (puede ser None)
    company_id = request.user.company_id

    # SQL masivo
    insert_sql = """
    INSERT INTO app_companycapturepoint (company_id, lat, lon, metadata, created_at)
    VALUES (%s, %s, %s, %s, NOW())
    """

    rows = []
    for _, row in df.iterrows():
        metadata = {
            "tonelada": row["Tonelada"],
            "embarcacion": str(row["Embarcación"]),
            "fecha": str(row["Fecha"])[:10]
        }
        rows.append((
            company_id,
            float(row["Latitud"]),
            float(row["Longitud"]),
            json.dumps(metadata)
        ))

    # Inserción eficiente por lotes
    with connection.cursor() as cursor:
        cursor.executemany(insert_sql, rows)

    return JsonResponse({"success": True, "inserted": len(rows)})


# ---------- API: eliminar puntos y embarcaciones -----------------------
@login_required
def api_delete_company_point(request, point_id):
    """
    Eliminar un punto de empresa específico
    """
    if request.method != 'DELETE':
        return JsonResponse({'error': 'Método no permitido'}, status=405)
    
    try:
        point = get_object_or_404(CompanyCapturePoint, id=point_id)
        
        # Verificar permisos: superusuario/admin puede eliminar cualquier punto
        user_can_delete = request.user.is_superuser or (hasattr(request.user, 'role') and request.user.role == 'admin')
        
        if not user_can_delete:
            # Usuario normal solo puede eliminar puntos de su empresa
            if hasattr(request.user, 'company') and point.company != request.user.company:
                return JsonResponse({'error': 'Sin permisos para eliminar este punto'}, status=403)
        
        point.delete()
        return JsonResponse({'success': True, 'message': 'Punto eliminado correctamente'})
    except Exception as e:
        return JsonResponse({'error': f'Error al eliminar punto: {str(e)}'}, status=500)

@login_required  
def api_delete_vessel(request, vessel_id):
    """
    Eliminar una embarcación específica
    """
    if request.method != 'DELETE':
        return JsonResponse({'error': 'Método no permitido'}, status=405)
    
    try:
        vessel = get_object_or_404(Vessel, id=vessel_id)
        
        # Verificar permisos: superusuario/admin puede eliminar cualquier embarcación
        user_can_delete = request.user.is_superuser or (hasattr(request.user, 'role') and request.user.role == 'admin')
        
        if not user_can_delete:
            # Usuario normal solo puede eliminar embarcaciones de su empresa
            if hasattr(request.user, 'company') and vessel.company != request.user.company:
                return JsonResponse({'error': 'Sin permisos para eliminar esta embarcación'}, status=403)
        
        vessel.delete()
        return JsonResponse({'success': True, 'message': 'Embarcación eliminada correctamente'})
    except Exception as e:
        return JsonResponse({'error': f'Error al eliminar embarcación: {str(e)}'}, status=500)

# ---------- API: SST Heat Map Data ---------------------------------------------
@login_required
def api_sst_heatmap(request):
    """
    Devuelve datos SST para crear mapas de calor.
    Parámetros: year, month (opcionales)
    """
    try:
        from app.models import BlumeSST_mensual
        
        # Obtener parámetros de filtro
        year = request.GET.get('year')
        month = request.GET.get('month')
        
        # Construir query base
        query = BlumeSST_mensual.objects.select_related('point__point')
        
        if year:
            query = query.filter(year=int(year))
        if month:
            query = query.filter(month=int(month))
        
        # Obtener datos
        sst_data = query.all()
        
        if not sst_data:
            return JsonResponse({
                'type': 'FeatureCollection',
                'features': [],
                'metadata': {
                    'count': 0,
                    'year': year,
                    'month': month,
                    'message': 'No hay datos SST disponibles para los filtros seleccionados'
                }
            })
        
        # Crear GeoJSON con datos SST
        features = []
        for sst in sst_data:
            features.append({
                "type": "Feature",
                "geometry": {
                    "type": "Point",
                    "coordinates": [float(sst.point.point.lon), float(sst.point.point.lat)]
                },
                "properties": {
                    "id": sst.id,
                    "point_id": sst.point.id,
                    "year": sst.year,
                    "month": sst.month,
                    "temperature": float(sst.value) if sst.value is not None else None,
                    "temp_celsius": f"{sst.value:.4f}" if sst.value is not None else "N/A",
                    "temp_formatted": f"{sst.value:.4f}°C" if sst.value is not None else "N/A",
                    # Agregar información del punto geográfico
                    "lat": float(sst.point.point.lat),
                    "lon": float(sst.point.point.lon)
                }
            })
        
        # Calcular estadísticas (filtrar valores nulos)
        valid_temps = [float(sst.value) for sst in sst_data if sst.value is not None]
        
        if not valid_temps:
            return JsonResponse({
                'type': 'FeatureCollection',
                'features': [],
                'metadata': {
                    'count': 0,
                    'year': year,
                    'month': month,
                    'message': 'No hay valores de temperatura válidos para los filtros seleccionados'
                }
            })
        
        stats = {
            'min': min(valid_temps),
            'max': max(valid_temps),
            'avg': sum(valid_temps) / len(valid_temps),
            'count': len(valid_temps),
            'total_points': len(sst_data),
            'null_count': len(sst_data) - len(valid_temps)
        }
        
        response_data = {
            'type': 'FeatureCollection',
            'features': features,
            'metadata': {
                'count': len(features),
                'year': year,
                'month': month,
                'statistics': stats,
                'available_years': list(BlumeSST_mensual.objects.values_list('year', flat=True).distinct().order_by('year')),
                'available_months': list(BlumeSST_mensual.objects.values_list('month', flat=True).distinct().order_by('month'))
            }
        }
        
        return JsonResponse(response_data)
        
    except Exception as e:
        return JsonResponse({
            'error': f'Error al obtener datos SST: {str(e)}',
            'type': 'FeatureCollection',
            'features': []
        }, status=500)


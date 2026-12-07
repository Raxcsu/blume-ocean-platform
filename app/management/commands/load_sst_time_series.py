from django.core.management.base import BaseCommand
from django.db import transaction
from app.models import BlumeGridPoint, BlumeSST_mensual
import csv
from datetime import datetime
from collections import defaultdict

class Command(BaseCommand):
    help = 'Carga datos SST desde archivo CSV con formato de series temporales (lat, lon, date, value)'

    def add_arguments(self, parser):
        parser.add_argument('csv_file', type=str, help='Ruta al archivo CSV con datos SST')

    def handle(self, *args, **options):
        csv_file = options['csv_file']
        
        self.stdout.write(self.style.SUCCESS(f"🌊 CARGA SST SERIES TEMPORALES: {csv_file}"))
        
        # Cargar puntos Blume en memoria para búsqueda rápida
        self.stdout.write("📍 Cargando puntos Blume en memoria...")
        blume_points = {}
        for blume_point in BlumeGridPoint.objects.select_related('point').all():
            # Crear clave con coordenadas redondeadas a 6 decimales para coincidencia
            key = (round(float(blume_point.point.lat), 6), round(float(blume_point.point.lon), 6))
            blume_points[key] = blume_point
        
        self.stdout.write(f"✅ {len(blume_points)} puntos Blume cargados")
        
        # Procesamiento del CSV
        self.stdout.write("📊 Procesando archivo CSV...")
        
        sst_objects = []
        rows_processed = 0
        points_found = 0
        points_not_found = 0
        
        # Diccionario para agrupar por año-mes
        monthly_data = defaultdict(list)
        
        try:
            with open(csv_file, 'r', encoding='utf-8') as file:
                reader = csv.DictReader(file)
                
                for row in reader:
                    if row['variable'] != 'sst':
                        continue
                        
                    rows_processed += 1
                    
                    try:
                        lat = round(float(row['lat']), 6)
                        lon = round(float(row['lon']), 6)
                        date_str = row['date']
                        value = float(row['value'])
                        
                        # Buscar punto Blume correspondiente
                        point_key = (lat, lon)
                        if point_key not in blume_points:
                            points_not_found += 1
                            if points_not_found <= 5:  # Solo mostrar primeros 5 para no saturar
                                self.stdout.write(f"⚠️  Punto no encontrado: {lat}, {lon}")
                            continue
                        
                        points_found += 1
                        blume_point = blume_points[point_key]
                        
                        # Parsear fecha
                        date_obj = datetime.strptime(date_str, '%Y-%m-%d')
                        year = date_obj.year
                        month = date_obj.month
                        
                        # Agrupar por año-mes-punto para promediar valores diarios
                        key = (blume_point.id, year, month)
                        monthly_data[key].append(value)
                        
                    except (ValueError, KeyError) as e:
                        self.stdout.write(f"❌ Error en fila {rows_processed}: {e}")
                        continue
                    
                    # Progreso cada 100 filas
                    if rows_processed % 100 == 0:
                        self.stdout.write(f"📈 Procesadas {rows_processed} filas...")
        
        except FileNotFoundError:
            self.stdout.write(self.style.ERROR(f"❌ Archivo no encontrado: {csv_file}"))
            return
        
        # Crear objetos SST con valores promedio mensuales
        self.stdout.write("🧮 Calculando promedios mensuales...")
        
        for (point_id, year, month), values in monthly_data.items():
            avg_value = sum(values) / len(values)
            
            sst_objects.append(BlumeSST_mensual(
                point_id=point_id,
                year=year,
                month=month,
                value=round(avg_value, 4)
            ))
        
        self.stdout.write(f"✅ {len(sst_objects)} registros mensuales preparados")
        
        if not sst_objects:
            self.stdout.write(self.style.WARNING("⚠️  No se encontraron datos para insertar"))
            return
        
        # Eliminar registros existentes para mismos años/meses
        self.stdout.write("🔄 Eliminando duplicados existentes...")
        years = set(obj.year for obj in sst_objects)
        months = set(obj.month for obj in sst_objects)
        
        deleted_count, _ = BlumeSST_mensual.objects.filter(
            year__in=years,
            month__in=months
        ).delete()
        
        self.stdout.write(f"🗑️  {deleted_count} registros antiguos eliminados")
        
        # Insertar en lotes
        self.stdout.write("💾 Insertando datos en lotes...")
        
        with transaction.atomic():
            created_objects = BlumeSST_mensual.objects.bulk_create(
                sst_objects,
                batch_size=1000,
                ignore_conflicts=True
            )
        
        # Estadísticas finales
        total_sst = BlumeSST_mensual.objects.count()
        
        self.stdout.write(self.style.SUCCESS("🎉 COMPLETADO!"))
        self.stdout.write(f"📊 Filas CSV procesadas: {rows_processed}")
        self.stdout.write(f"✅ Puntos Blume encontrados: {points_found}")
        self.stdout.write(f"❌ Puntos no encontrados: {points_not_found}")
        self.stdout.write(f"📅 Registros mensuales creados: {len(sst_objects)}")
        self.stdout.write(f"📈 Total SST en base de datos: {total_sst}")
        self.stdout.write(f"🎯 Años procesados: {sorted(years)}")
        self.stdout.write(f"📆 Meses procesados: {sorted(months)}")

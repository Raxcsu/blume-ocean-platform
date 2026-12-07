import csv
from decimal import Decimal
from pathlib import Path
from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from app.models import GeoPoint, BlumeGridPoint, BlumeSST_mensual


class Command(BaseCommand):
    help = 'Carga SÚPER RÁPIDA usando bulk operations optimizadas'

    def add_arguments(self, parser):
        parser.add_argument('csv_file', type=str, help='Archivo CSV con datos SST')

    def find_csv_file(self, csv_path):
        csv_path = Path(csv_path)
        if csv_path.is_absolute() and csv_path.exists():
            return csv_path
            
        search_paths = [
            Path.cwd() / csv_path,
            Path(settings.BASE_DIR) / csv_path,
            Path(settings.BASE_DIR) / 'app' / 'data' / csv_path.name,
            Path(settings.BASE_DIR) / 'app' / 'management' / 'commands' / csv_path.name,
        ]
        
        for path in search_paths:
            if path.exists():
                return path
        return None

    def handle(self, *args, **options):
        csv_file = self.find_csv_file(options['csv_file'])
        
        if not csv_file:
            raise CommandError(f'Archivo no encontrado: {options["csv_file"]}')

        self.stdout.write(f'🚀 CARGA SÚPER RÁPIDA: {csv_file.name}')
        
        try:
            # PASO 1: Cargar puntos Blume en un diccionario optimizado
            self.stdout.write('📍 Cargando puntos Blume...')
            
            # Usar select_related para una sola consulta
            blume_points = BlumeGridPoint.objects.select_related('point').all()
            
            # Crear diccionario de búsqueda rápida con redondeo para tolerancia
            points_map = {}
            for bgp in blume_points:
                # Redondear a 5 decimales para crear claves de búsqueda
                lat_key = round(float(bgp.point.lat), 5)
                lon_key = round(float(bgp.point.lon), 5)
                points_map[(lat_key, lon_key)] = bgp
            
            self.stdout.write(f'✅ {len(points_map)} puntos Blume indexados')
            
            # PASO 2: Procesar CSV
            with open(csv_file, 'r', encoding='utf-8') as file:
                # Auto-detectar delimitador
                first_line = file.readline().strip()
                delimiter = '\t' if '\t' in first_line else ','
                
                file.seek(0)
                reader = csv.DictReader(file, delimiter=delimiter)
                
                headers = reader.fieldnames
                if 'lat' not in headers or 'lon' not in headers:
                    raise CommandError(f'Faltan columnas lat/lon')
                
                sst_columns = [col for col in headers if 'SST' in col.upper()]
                self.stdout.write(f'📝 {len(sst_columns)} columnas SST')
                
                # PASO 3: Crear lista de objetos SST en memoria
                self.stdout.write('📊 Procesando datos...')
                sst_objects_to_create = []
                sst_objects_to_update = {}  # Para updates
                
                processed_rows = 0
                found_points = 0
                
                for row_num, row in enumerate(reader, 1):
                    try:
                        lat = round(float(row['lat'].strip()), 5)
                        lon = round(float(row['lon'].strip()), 5)
                        
                        # Buscar punto Blume exacto (después del redondeo)
                        blume_point = points_map.get((lat, lon))
                        
                        if not blume_point:
                            # Búsqueda con tolerancia si no encuentra exacto
                            tolerance = 0.00001
                            for (blat, blon), bgp in points_map.items():
                                if (abs(blat - lat) <= tolerance and abs(blon - lon) <= tolerance):
                                    blume_point = bgp
                                    break
                        
                        if not blume_point:
                            continue
                        
                        found_points += 1
                        
                        # Procesar SST por mes
                        for month in range(1, 13):
                            sst_column = None
                            for col_name in sst_columns:
                                if f'_{month:02d}' in col_name:
                                    sst_column = col_name
                                    break
                            
                            if sst_column and sst_column in row:
                                sst_value_str = str(row[sst_column]).strip()
                                
                                if sst_value_str and sst_value_str.lower() not in ['', 'nan', 'null', 'none']:
                                    try:
                                        sst_value = float(sst_value_str)
                                        if -5 <= sst_value <= 50:
                                            # Crear clave única para evitar duplicados
                                            key = (blume_point.id, month)
                                            sst_objects_to_update[key] = (blume_point, month, sst_value)
                                    except ValueError:
                                        continue
                        
                        processed_rows += 1
                        
                        # Progreso cada 500 filas
                        if processed_rows % 500 == 0:
                            self.stdout.write(f'📊 {processed_rows} filas | {found_points} puntos | {len(sst_objects_to_update)} SST')
                            
                    except Exception:
                        continue
                
                self.stdout.write(f'✅ {len(sst_objects_to_update)} registros SST únicos preparados')
                
                # PASO 4: Obtener registros existentes para determinar creates vs updates
                self.stdout.write('🔍 Verificando registros existentes...')
                
                existing_keys = set()
                if sst_objects_to_update:
                    # Solo verificar para los puntos que tenemos
                    point_ids = list(set(key[0] for key in sst_objects_to_update.keys()))
                    existing_records = BlumeSST_mensual.objects.filter(
                        point_id__in=point_ids
                    ).values_list('point_id', 'month')
                    existing_keys = set(existing_records)
                
                # PASO 5: Separar en creates y updates
                creates = []
                updates = []
                
                for (point_id, month), (blume_point, month_val, sst_value) in sst_objects_to_update.items():
                    if (point_id, month) in existing_keys:
                        updates.append((point_id, month, sst_value))
                    else:
                        creates.append(BlumeSST_mensual(
                            point=blume_point,
                            month=month,
                            value=sst_value
                        ))
                
                self.stdout.write(f'➕ {len(creates)} nuevos registros')
                self.stdout.write(f'🔄 {len(updates)} registros a actualizar')
                
                # PASO 6: Ejecutar operaciones masivas
                with transaction.atomic():
                    created_count = 0
                    updated_count = 0
                    
                    # Bulk create para nuevos
                    if creates:
                        self.stdout.write('💾 Insertando nuevos registros...')
                        batch_size = 1000
                        for i in range(0, len(creates), batch_size):
                            batch = creates[i:i + batch_size]
                            BlumeSST_mensual.objects.bulk_create(batch, ignore_conflicts=True)
                            created_count += len(batch)
                            
                            if i % (batch_size * 5) == 0:
                                self.stdout.write(f'📊 Insertados {created_count}/{len(creates)}...')
                    
                    # Bulk update para existentes
                    if updates:
                        self.stdout.write('🔄 Actualizando registros existentes...')
                        for point_id, month, value in updates:
                            BlumeSST_mensual.objects.filter(
                                point_id=point_id, 
                                month=month
                            ).update(value=value)
                            updated_count += 1
                            
                            if updated_count % 1000 == 0:
                                self.stdout.write(f'🔄 Actualizados {updated_count}/{len(updates)}...')
                
        except Exception as e:
            raise CommandError(f'Error: {str(e)}')

        # Estadísticas finales
        total_in_db = BlumeSST_mensual.objects.count()
        
        self.stdout.write('🎉 COMPLETADO!')
        self.stdout.write(f'📊 Filas CSV procesadas: {processed_rows}')
        self.stdout.write(f'✅ Puntos Blume encontrados: {found_points}')
        self.stdout.write(f'➕ Registros SST creados: {created_count}')
        self.stdout.write(f'🔄 Registros SST actualizados: {updated_count}')
        self.stdout.write(f'📈 Total en base de datos: {total_in_db}')
        self.stdout.write('⚡ Proceso optimizado completado!')

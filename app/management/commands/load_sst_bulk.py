import csv
from decimal import Decimal
from pathlib import Path
from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from app.models import GeoPoint, BlumeGridPoint, BlumeSST_mensual


class Command(BaseCommand):
    help = 'Carga EFICIENTE usando bulk_create (compatible con cualquier DB)'

    def add_arguments(self, parser):
        parser.add_argument('csv_file', type=str, help='Archivo CSV con datos SST')
        parser.add_argument('--batch-size', type=int, default=1000, help='Tamaño del lote')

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
        batch_size = options['batch_size']
        
        if not csv_file:
            raise CommandError(f'Archivo no encontrado: {options["csv_file"]}')

        self.stdout.write(f'🔥 CARGA EFICIENTE (bulk_create): {csv_file.name}')
        
        try:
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
                self.stdout.write(f'📝 {len(sst_columns)} columnas SST encontradas')
                
                # PASO 1: Cargar todos los puntos Blume en memoria (más eficiente)
                self.stdout.write('📍 Cargando puntos Blume en memoria...')
                blume_points_map = {}
                
                for bgp in BlumeGridPoint.objects.select_related('point').all():
                    lat_key = float(bgp.point.lat)
                    lon_key = float(bgp.point.lon)
                    blume_points_map[(lat_key, lon_key)] = bgp
                
                self.stdout.write(f'✅ {len(blume_points_map)} puntos Blume cargados')
                
                # PASO 2: Procesar CSV y preparar objetos SST
                self.stdout.write('📊 Procesando CSV...')
                sst_objects = []
                processed_rows = 0
                found_points = 0
                
                for row_num, row in enumerate(reader, 1):
                    try:
                        lat = float(row['lat'].strip())
                        lon = float(row['lon'].strip())
                        
                        # Buscar punto Blume con tolerancia
                        blume_point = None
                        tolerance = 0.00001
                        
                        for (blat, blon), bgp in blume_points_map.items():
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
                                            # Crear objeto SST (sin guardar aún)
                                            sst_objects.append(BlumeSST_mensual(
                                                point=blume_point,
                                                month=month,
                                                value=sst_value
                                            ))
                                    except ValueError:
                                        continue
                        
                        processed_rows += 1
                        
                        # Mostrar progreso
                        if processed_rows % 500 == 0:
                            self.stdout.write(f'📊 {processed_rows} filas | {found_points} puntos | {len(sst_objects)} registros SST')
                            
                    except Exception:
                        continue
                
                self.stdout.write(f'✅ Preparados {len(sst_objects)} objetos SST')
                
                # PASO 3: Eliminar duplicados (mismo point + month)
                self.stdout.write('🔄 Eliminando duplicados existentes...')
                
                # Obtener combinaciones existentes
                existing_combinations = set(
                    BlumeSST_mensual.objects.values_list('point_id', 'month')
                )
                
                # Filtrar objetos nuevos
                new_objects = []
                for obj in sst_objects:
                    if (obj.point.id, obj.month) not in existing_combinations:
                        new_objects.append(obj)
                
                self.stdout.write(f'➕ {len(new_objects)} registros nuevos para insertar')
                
                # PASO 4: Inserción masiva por lotes
                self.stdout.write('💾 Insertando en lotes...')
                total_created = 0
                
                with transaction.atomic():
                    for i in range(0, len(new_objects), batch_size):
                        batch = new_objects[i:i + batch_size]
                        BlumeSST_mensual.objects.bulk_create(batch, ignore_conflicts=True)
                        total_created += len(batch)
                        
                        if i % (batch_size * 5) == 0:  # Mostrar cada 5 lotes
                            self.stdout.write(f'💫 Insertados {total_created}/{len(new_objects)}...')
                
        except Exception as e:
            raise CommandError(f'Error: {str(e)}')

        # Estadísticas finales
        self.stdout.write('🎉 COMPLETADO!')
        self.stdout.write(f'📊 Filas CSV procesadas: {processed_rows}')
        self.stdout.write(f'✅ Puntos Blume encontrados: {found_points}')
        self.stdout.write(f'➕ Registros SST insertados: {total_created}')
        
        # Total actual en DB
        total_in_db = BlumeSST_mensual.objects.count()
        self.stdout.write(f'📈 Total SST en base de datos: {total_in_db}')

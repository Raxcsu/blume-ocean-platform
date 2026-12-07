import csv
import tempfile
from decimal import Decimal
from pathlib import Path
from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import connection, transaction


class Command(BaseCommand):
    help = 'Carga ULTRA RÁPIDA de datos SST usando SQL directo'

    def add_arguments(self, parser):
        parser.add_argument('csv_file', type=str, help='Archivo CSV con datos SST')
        parser.add_argument('--delimiter', type=str, default='\t', help='Delimitador (default: tab)')

    def find_csv_file(self, csv_path):
        """Busca el archivo CSV en diferentes ubicaciones posibles"""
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
        delimiter = options['delimiter']
        
        if not csv_file:
            raise CommandError(f'Archivo no encontrado: {options["csv_file"]}')

        self.stdout.write(f'⚡ CARGA ULTRA RÁPIDA (SQL directo): {csv_file.name}')
        
        try:
            # Leer y preparar datos
            with open(csv_file, 'r', encoding='utf-8') as file:
                # Auto-detectar delimitador
                first_line = file.readline().strip()
                if '\t' in first_line:
                    delimiter = '\t'
                elif ',' in first_line:
                    delimiter = ','
                
                
                file.seek(0)
                reader = csv.DictReader(file, delimiter=delimiter)
                
                # Verificar columnas
                headers = reader.fieldnames
                if 'lat' not in headers or 'lon' not in headers:
                    raise CommandError(f'Faltan columnas lat/lon. Disponibles: {headers}')
                
                sst_columns = [col for col in headers if 'SST' in col.upper()]
                self.stdout.write(f'📝 Columnas SST: {len(sst_columns)}')
                
                # Crear archivo temporal para LOAD DATA
                temp_dir = Path(tempfile.gettempdir()) / "blume_sst"
                temp_dir.mkdir(exist_ok=True)
                temp_file = temp_dir / "sst_temp.tsv"
                
                self.stdout.write(f'📄 Preparando datos temporales...')
                
                # Preparar datos para SQL
                sst_records = []
                processed_rows = 0
                
                for row_num, row in enumerate(reader, 1):
                    try:
                        lat = Decimal(str(row['lat']).strip())
                        lon = Decimal(str(row['lon']).strip())
                        
                        # Procesar cada mes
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
                                            # Formato: lat, lon, month, value
                                            sst_records.append((lat, lon, month, sst_value))
                                    except ValueError:
                                        continue
                        
                        processed_rows += 1
                        if processed_rows % 1000 == 0:
                            self.stdout.write(f'📊 Preparando: {processed_rows} filas...')
                            
                    except Exception:
                        continue
                
                self.stdout.write(f'✅ {len(sst_records)} registros SST preparados')
                
                # Escribir datos temporales
                with open(temp_file, 'w', newline='') as tfile:
                    for lat, lon, month, value in sst_records:
                        tfile.write(f'{lat}\t{lon}\t{month}\t{value}\n')
                
                self.stdout.write(f'💾 Archivo temporal: {temp_file}')
                
                # Ejecutar SQL masivo
                with connection.cursor() as cursor:
                    with transaction.atomic():
                        self.stdout.write('🚀 Ejecutando SQL masivo...')
                        
                        # 1. Crear tabla temporal
                        cursor.execute("""
                            CREATE TEMPORARY TABLE temp_sst_data (
                                lat DECIMAL(9,6),
                                lon DECIMAL(9,6),
                                month INT,
                                value FLOAT
                            )
                        """)
                        
                        # 2. Cargar datos desde archivo
                        cursor.execute("""
                            LOAD DATA LOCAL INFILE %s
                            INTO TABLE temp_sst_data
                            FIELDS TERMINATED BY '\t'
                            (lat, lon, month, value)
                        """, [str(temp_file)])
                        
                        loaded_records = cursor.rowcount
                        self.stdout.write(f'📥 Cargados {loaded_records} registros en tabla temporal')
                        
                        # 3. INSERT masivo optimizado - usando INSERT por lotes en lugar de JOIN complejo
                        self.stdout.write('💫 Insertando por lotes optimizados...')
                        
                        # Obtener mapeo de coordenadas a point_id
                        cursor.execute("""
                            SELECT gp.lat, gp.lon, bgp.id as point_id
                            FROM app_geopoint gp
                            JOIN app_blumegridpoint bgp ON bgp.point_id = gp.id
                        """)
                        
                        # Crear diccionario para búsqueda rápida
                        points_map = {}
                        for lat, lon, point_id in cursor.fetchall():
                            points_map[(float(lat), float(lon))] = point_id
                        
                        self.stdout.write(f'📍 {len(points_map)} puntos Blume cargados para mapeo')
                        
                        # Procesar datos temporales y crear inserts por lotes
                        cursor.execute("SELECT lat, lon, month, value FROM temp_sst_data")
                        temp_data = cursor.fetchall()
                        
                        insert_batch = []
                        found_points = 0
                        tolerance = 0.00001
                        
                        for temp_lat, temp_lon, month, value in temp_data:
                            # Buscar punto cercano con tolerancia
                            point_id = None
                            temp_lat_float = float(temp_lat)
                            temp_lon_float = float(temp_lon)
                            
                            for (blume_lat, blume_lon), pid in points_map.items():
                                if (abs(blume_lat - temp_lat_float) <= tolerance and 
                                    abs(blume_lon - temp_lon_float) <= tolerance):
                                    point_id = pid
                                    break
                            
                            if point_id:
                                insert_batch.append((point_id, month, value))
                                found_points += 1
                                
                                # Insertar por lotes de 1000
                                if len(insert_batch) >= 1000:
                                    cursor.executemany("""
                                        INSERT INTO app_blumesst_mensual (point_id, month, value)
                                        VALUES (%s, %s, %s)
                                        ON DUPLICATE KEY UPDATE value = VALUES(value)
                                    """, insert_batch)
                                    self.stdout.write(f'📊 Insertados {found_points} registros...')
                                    insert_batch = []
                        
                        # Insertar lote final
                        if insert_batch:
                            cursor.executemany("""
                                INSERT INTO app_blumesst_mensual (point_id, month, value)
                                VALUES (%s, %s, %s)
                                ON DUPLICATE KEY UPDATE value = VALUES(value)
                            """, insert_batch)
                        
                        inserted_records = found_points
                        self.stdout.write(f'💫 Total insertados/actualizados: {inserted_records} registros SST')
                        
                        # 4. Estadísticas finales
                        puntos_encontrados = len(set(batch[0] for batch in insert_batch if insert_batch)) + (found_points // 12)  # Aproximado
                        
                        cursor.execute("SELECT COUNT(*) FROM app_blumesst_mensual")
                        total_sst = cursor.fetchone()[0]
                
                # Limpiar archivo temporal
                temp_file.unlink(missing_ok=True)
                
        except Exception as e:
            raise CommandError(f'Error: {str(e)}')

        # Estadísticas finales
        self.stdout.write('🎉 COMPLETADO EN SEGUNDOS!')
        self.stdout.write(f'📊 Filas procesadas: {processed_rows}')
        self.stdout.write(f'✅ Puntos Blume encontrados: {puntos_encontrados}')
        self.stdout.write(f'💫 Registros SST insertados: {inserted_records}')
        self.stdout.write(f'📈 Total SST en DB: {total_sst}')
        self.stdout.write('⚡ Proceso completado usando SQL masivo!')

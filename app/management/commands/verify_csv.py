import csv
from pathlib import Path
from django.core.management.base import BaseCommand
from app.models import GeoPoint, BlumeGridPoint


class Command(BaseCommand):
    help = 'Verifica la estructura de un archivo CSV de SST y muestra información'

    def add_arguments(self, parser):
        parser.add_argument('csv_file', type=str, help='Archivo CSV a verificar')

    def handle(self, *args, **options):
        csv_file = Path(options['csv_file'])
        
        if not csv_file.exists():
            self.stdout.write(self.style.ERROR(f'❌ Archivo no encontrado: {csv_file}'))
            return
        
        self.stdout.write(f'🔍 Verificando archivo: {csv_file}')
        
        # Probar diferentes encodings
        encodings = ['utf-8', 'latin-1', 'cp1252']
        for encoding in encodings:
            try:
                with open(csv_file, 'r', encoding=encoding) as file:
                    first_line = file.readline().strip()
                    self.stdout.write(f'✅ Encoding {encoding} funciona')
                    self.stdout.write(f'📋 Primera línea: {first_line}')
                    
                    # Detectar delimitador
                    if '\t' in first_line:
                        delimiter = '\t'
                        delim_name = 'TAB'
                    elif ',' in first_line:
                        delimiter = ','
                        delim_name = 'COMA'
                    else:
                        delimiter = ' '
                        delim_name = 'ESPACIO'
                    
                    self.stdout.write(f'🔍 Delimitador detectado: {delim_name}')
                    
                    # Leer con CSV reader
                    file.seek(0)
                    reader = csv.DictReader(file, delimiter=delimiter)
                    headers = reader.fieldnames
                    
                    self.stdout.write(f'📝 Columnas: {headers}')
                    
                    # Leer primera fila de datos
                    first_row = next(reader, None)
                    if first_row:
                        self.stdout.write(f'📊 Primera fila de datos: {dict(first_row)}')
                        
                        # Verificar coordenadas
                        if 'lat' in first_row and 'lon' in first_row:
                            lat = first_row['lat']
                            lon = first_row['lon']
                            self.stdout.write(f'📍 Coordenadas ejemplo: lat={lat}, lon={lon}')
                            
                            # Buscar punto Blume similar
                            try:
                                from decimal import Decimal
                                lat_dec = Decimal(str(lat))
                                lon_dec = Decimal(str(lon))
                                tolerance = Decimal('0.00001')
                                
                                geo_point = GeoPoint.objects.filter(
                                    lat__gte=lat_dec - tolerance,
                                    lat__lte=lat_dec + tolerance,
                                    lon__gte=lon_dec - tolerance,
                                    lon__lte=lon_dec + tolerance
                                ).first()
                                
                                if geo_point:
                                    self.stdout.write(f'✅ Encontrado punto Blume similar: {geo_point}')
                                else:
                                    self.stdout.write(f'⚠️  No se encontró punto Blume para estas coordenadas')
                                    
                            except Exception as e:
                                self.stdout.write(f'❌ Error verificando coordenadas: {e}')
                        
                        # Verificar columnas SST
                        sst_columns = [col for col in headers if 'SST' in col.upper()]
                        self.stdout.write(f'🌡️ Columnas SST encontradas ({len(sst_columns)}): {sst_columns}')
                        
                        if sst_columns:
                            # Mostrar algunos valores SST
                            for col in sst_columns[:3]:  # Solo los primeros 3
                                value = first_row.get(col, '')
                                self.stdout.write(f'   {col}: {value}')
                    
                    # Contar filas totales
                    file.seek(0)
                    total_rows = sum(1 for _ in csv.DictReader(file, delimiter=delimiter))
                    self.stdout.write(f'📈 Total de filas de datos: {total_rows}')
                    
                    break
                    
            except UnicodeDecodeError:
                self.stdout.write(f'❌ Encoding {encoding} falló')
                continue
        
        self.stdout.write('✅ Verificación completada')

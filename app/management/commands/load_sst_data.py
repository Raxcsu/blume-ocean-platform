import csv
import os
from decimal import Decimal
from pathlib import Path
from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from app.models import GeoPoint, BlumeGridPoint, BlumeSST_mensual


class Command(BaseCommand):
    help = '''Carga datos de SST mensuales desde un archivo CSV
    
    Ejemplos de uso:
    python manage.py load_sst_data sst_data.csv
    python manage.py load_sst_data app/data/sst_data.csv
    python manage.py load_sst_data C:/ruta/completa/sst_data.csv
    '''

    def add_arguments(self, parser):
        parser.add_argument(
            'csv_file',
            type=str,
            help='Ruta al archivo CSV con datos de SST (puede ser relativa a BASE_DIR, app/data/, o absoluta)'
        )
        parser.add_argument(
            '--spacing',
            type=int,
            default=5,
            help='Espaciado de la grilla en km (default: 5)'
        )
        parser.add_argument(
            '--delimiter',
            type=str,
            default='\t',
            help='Delimitador del CSV (default: tab "\\t")'
        )
        parser.add_argument(
            '--verbose',
            action='store_true',
            help='Mostrar información detallada de cada fila procesada'
        )
        parser.add_argument(
            '--batch-size',
            type=int,
            default=1000,
            help='Tamaño del lote para procesamiento rápido (default: 1000)'
        )

    def find_csv_file(self, csv_path):
        """Busca el archivo CSV en diferentes ubicaciones posibles"""
        csv_path = Path(csv_path)
        
        # Si es una ruta absoluta y existe
        if csv_path.is_absolute() and csv_path.exists():
            return csv_path
            
        # Buscar en diferentes ubicaciones relativas
        search_paths = [
            # Relativo al directorio actual
            Path.cwd() / csv_path,
            # Relativo a BASE_DIR
            Path(settings.BASE_DIR) / csv_path,
            # En la carpeta data de la app
            Path(settings.BASE_DIR) / 'app' / 'data' / csv_path.name,
            # En la carpeta commands
            Path(settings.BASE_DIR) / 'app' / 'management' / 'commands' / csv_path.name,
        ]
        
        for path in search_paths:
            if path.exists():
                return path
                
        return None

    def handle(self, *args, **options):
        csv_file_input = options['csv_file']
        spacing_km = options['spacing']
        delimiter = options['delimiter']
        verbose = options['verbose']
        batch_size = options['batch_size']
        
        # Buscar el archivo CSV
        csv_file = self.find_csv_file(csv_file_input)
        
        if not csv_file:
            raise CommandError(
                f'No se encontró el archivo: {csv_file_input}\n'
                f'Ubicaciones buscadas:\n'
                f'  • {Path.cwd() / csv_file_input}\n'
                f'  • {Path(settings.BASE_DIR) / csv_file_input}\n'
                f'  • {Path(settings.BASE_DIR) / "app" / "data" / Path(csv_file_input).name}\n'
                f'  • {Path(settings.BASE_DIR) / "app" / "management" / "commands" / Path(csv_file_input).name}\n'
                f'\nColoca tu archivo CSV en alguna de estas ubicaciones.'
            )

        self.stdout.write(f'🔄 Cargando datos de SST desde: {csv_file}')
        self.stdout.write(f'📁 Archivo encontrado en: {csv_file.absolute()}')
        
        # Contadores para estadísticas
        puntos_encontrados = 0
        puntos_no_encontrados = 0
        registros_sst_creados = 0
        registros_sst_actualizados = 0
        errores = 0

        try:
            # Probar diferentes encodings
            encodings_to_try = ['utf-8', 'latin-1', 'cp1252', 'iso-8859-1']
            file_content = None
            used_encoding = None
            
            for encoding in encodings_to_try:
                try:
                    with open(csv_file, 'r', encoding=encoding) as test_file:
                        test_file.read()
                    used_encoding = encoding
                    break
                except UnicodeDecodeError:
                    continue
            
            if not used_encoding:
                raise CommandError('No se pudo leer el archivo con ningún encoding común')
            
            self.stdout.write(f'📄 Usando encoding: {used_encoding}')
            
            with open(csv_file, 'r', encoding=used_encoding) as file:
                # Leer primera línea para verificar el formato
                first_line = file.readline().strip()
                self.stdout.write(f'📋 Primera línea (headers): {first_line}')
                
                # Detectar delimitador automáticamente
                if '\t' in first_line:
                    detected_delimiter = '\t'
                    self.stdout.write('🔍 Delimitador detectado: TAB')
                elif ',' in first_line:
                    detected_delimiter = ','
                    self.stdout.write('🔍 Delimitador detectado: COMA')
                else:
                    detected_delimiter = delimiter
                    self.stdout.write(f'🔍 Usando delimitador especificado: {delimiter}')
                
                # Resetear archivo
                file.seek(0)
                reader = csv.DictReader(file, delimiter=detected_delimiter)
                
                # Mostrar headers disponibles
                headers = reader.fieldnames
                self.stdout.write(f'📝 Columnas encontradas: {headers}')
                
                # Verificar que existen las columnas necesarias
                if 'lat' not in headers or 'lon' not in headers:
                    raise CommandError(f'No se encontraron columnas "lat" y "lon". Columnas disponibles: {headers}')
                
                # Encontrar columnas SST
                sst_columns = [col for col in headers if 'SST' in col.upper()]
                self.stdout.write(f'🌡️ Columnas SST encontradas: {sst_columns}')
                
                with transaction.atomic():
                    for row_num, row in enumerate(reader, 1):
                        try:
                            # Mostrar datos de la primera fila para debug
                            if row_num == 1:
                                self.stdout.write(f'🔍 Datos de la primera fila: {dict(row)}')
                            
                            # Extraer coordenadas con validación
                            lat_str = row['lat'].strip()
                            lon_str = row['lon'].strip()
                            
                            if not lat_str or not lon_str:
                                self.stdout.write(
                                    self.style.WARNING(f'  ⚠️  Fila {row_num}: coordenadas vacías (lat="{lat_str}", lon="{lon_str}")')
                                )
                                errores += 1
                                continue
                            
                            try:
                                lat = Decimal(lat_str)
                                lon = Decimal(lon_str)
                            except (ValueError, TypeError) as e:
                                self.stdout.write(
                                    self.style.ERROR(f'  ❌ Fila {row_num}: coordenadas inválidas (lat="{lat_str}", lon="{lon_str}") - {e}')
                                )
                                errores += 1
                                continue
                            
                            if row_num <= 5 or verbose:  # Solo mostrar las primeras 5 para no saturar
                                self.stdout.write(f'📍 Procesando punto {row_num}: ({lat}, {lon})')
                            elif row_num % batch_size == 0:
                                self.stdout.write(f'📈 Progreso: {row_num} puntos procesados...')
                            
                            # BUSCAR punto Blume existente (con tolerancia de precisión)
                            tolerance = Decimal('0.00001')  # Tolerancia de ~1 metro
                            
                            # Buscar GeoPoint con tolerancia
                            geo_point = GeoPoint.objects.filter(
                                lat__gte=lat - tolerance,
                                lat__lte=lat + tolerance,
                                lon__gte=lon - tolerance,
                                lon__lte=lon + tolerance
                            ).first()
                            
                            if not geo_point:
                                self.stdout.write(
                                    self.style.WARNING(f'  ⚠️  No se encontró punto Blume para ({lat}, {lon})')
                                )
                                puntos_no_encontrados += 1
                                errores += 1
                                continue
                            
                            # Buscar BlumeGridPoint correspondiente
                            try:
                                blume_point = BlumeGridPoint.objects.get(point=geo_point)
                                puntos_encontrados += 1
                                if row_num <= 5 or verbose:
                                    self.stdout.write(f'  ✅ Punto Blume encontrado: {blume_point}')
                            except BlumeGridPoint.DoesNotExist:
                                if verbose:  # Solo mostrar en modo verbose para no saturar
                                    self.stdout.write(
                                        self.style.WARNING(f'  ⚠️  GeoPoint encontrado pero sin BlumeGridPoint asociado')
                                    )
                                puntos_no_encontrados += 1
                                errores += 1
                                continue
                            
                            # Procesar datos de SST por mes
                            sst_processed = 0
                            for month in range(1, 13):
                                # Buscar la columna correspondiente al mes
                                sst_column = None
                                for col_name in sst_columns:
                                    if f'_{month:02d}' in col_name:
                                        sst_column = col_name
                                        break
                                
                                if sst_column and sst_column in row:
                                    sst_value_str = str(row[sst_column]).strip()
                                    
                                    # Verificar si el valor no está vacío y no es NaN
                                    if sst_value_str and sst_value_str.lower() not in ['', 'nan', 'null', 'none']:
                                        try:
                                            sst_value = float(sst_value_str)
                                            
                                            # Validar que el valor es razonable para SST (entre -5 y 50°C)
                                            if not (-5 <= sst_value <= 50):
                                                self.stdout.write(
                                                    self.style.WARNING(f'    ⚠️  Valor SST fuera de rango para mes {month}: {sst_value}°C')
                                                )
                                                continue
                                            
                                            # Crear o actualizar registro de SST
                                            sst_record, sst_created = BlumeSST_mensual.objects.update_or_create(
                                                point=blume_point,
                                                month=month,
                                                defaults={'value': sst_value}
                                            )
                                            
                                            sst_processed += 1
                                            if sst_created:
                                                registros_sst_creados += 1
                                                if row_num <= 3 and verbose:  # Solo en verbose y primeras filas
                                                    self.stdout.write(f'    ➕ SST mes {month}: {sst_value}°C (nuevo)')
                                            else:
                                                registros_sst_actualizados += 1
                                                if row_num <= 3 and verbose:
                                                    self.stdout.write(f'    🔄 SST mes {month}: {sst_value}°C (actualizado)')
                                                    
                                        except ValueError as e:
                                            if verbose:
                                                self.stdout.write(
                                                    self.style.WARNING(f'    ⚠️  Valor SST inválido para mes {month}: "{sst_value_str}" - {e}')
                                                )
                                            errores += 1
                            
                            if row_num <= 5 and verbose and sst_processed > 0:
                                self.stdout.write(f'  📊 {sst_processed} valores SST procesados para este punto')
                            
                            # Mostrar progreso cada batch_size filas (solo total procesado)
                            if row_num % batch_size == 0:
                                self.stdout.write(f'� Progreso: {row_num} filas | Encontrados: {puntos_encontrados} | SST creados: {registros_sst_creados}')
                                        
                        except Exception as e:
                            self.stdout.write(
                                self.style.ERROR(f'❌ Error procesando fila {row_num}: {str(e)}')
                            )
                            errores += 1
                            continue
                            
        except Exception as e:
            raise CommandError(f'Error leyendo el archivo CSV: {str(e)}')

        # Mostrar estadísticas finales
        self.stdout.write('\n' + '='*60)
        self.stdout.write(self.style.SUCCESS('🎉 PROCESO COMPLETADO'))
        self.stdout.write('='*60)
        self.stdout.write(f'📊 ESTADÍSTICAS:')
        self.stdout.write(f'   • Puntos Blume encontrados: {puntos_encontrados}')
        self.stdout.write(f'   • Puntos Blume no encontrados: {puntos_no_encontrados}')
        self.stdout.write(f'   • Registros SST creados: {registros_sst_creados}')
        self.stdout.write(f'   • Registros SST actualizados: {registros_sst_actualizados}')
        if errores > 0:
            self.stdout.write(self.style.WARNING(f'   • Errores encontrados: {errores}'))
        self.stdout.write('='*60)

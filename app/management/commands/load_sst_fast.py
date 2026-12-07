import csv
from decimal import Decimal
from pathlib import Path
from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from app.models import GeoPoint, BlumeGridPoint, BlumeSST_mensual


class Command(BaseCommand):
    help = 'Carga RÁPIDA de datos SST (menos verbose, más eficiente)'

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

        self.stdout.write(f'🚀 CARGA RÁPIDA desde: {csv_file.name}')
        
        # Contadores
        processed = 0
        found = 0
        created = 0
        updated = 0
        errors = 0

        try:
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
                self.stdout.write(f'📝 {len(sst_columns)} columnas SST, {len(list(reader))} filas estimadas')
                
                # Reset reader
                file.seek(0)
                reader = csv.DictReader(file, delimiter=delimiter)
                
                with transaction.atomic():
                    for row_num, row in enumerate(reader, 1):
                        try:
                            processed += 1
                            
                            # Coordenadas
                            lat = Decimal(str(row['lat']).strip())
                            lon = Decimal(str(row['lon']).strip())
                            
                            # Buscar punto Blume
                            tolerance = Decimal('0.00001')
                            geo_point = GeoPoint.objects.filter(
                                lat__gte=lat - tolerance, lat__lte=lat + tolerance,
                                lon__gte=lon - tolerance, lon__lte=lon + tolerance
                            ).first()
                            
                            if not geo_point:
                                errors += 1
                                continue
                            
                            try:
                                blume_point = BlumeGridPoint.objects.get(point=geo_point)
                                found += 1
                            except BlumeGridPoint.DoesNotExist:
                                errors += 1
                                continue
                            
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
                                            
                                            if -5 <= sst_value <= 50:  # Validación rápida
                                                _, sst_created = BlumeSST_mensual.objects.update_or_create(
                                                    point=blume_point,
                                                    month=month,
                                                    defaults={'value': sst_value}
                                                )
                                                
                                                if sst_created:
                                                    created += 1
                                                else:
                                                    updated += 1
                                        except ValueError:
                                            pass
                            
                            # Progreso cada 500 filas
                            if processed % 500 == 0:
                                self.stdout.write(f'📊 {processed} procesados | {found} encontrados | {created} nuevos | {updated} actualizados')
                                        
                        except Exception:
                            errors += 1
                            continue
                            
        except Exception as e:
            raise CommandError(f'Error: {str(e)}')

        # Estadísticas finales
        self.stdout.write('🎉 COMPLETADO')
        self.stdout.write(f'📊 Procesados: {processed}')
        self.stdout.write(f'✅ Puntos encontrados: {found}')
        self.stdout.write(f'➕ SST creados: {created}')
        self.stdout.write(f'🔄 SST actualizados: {updated}')
        if errors > 0:
            self.stdout.write(f'⚠️ Errores: {errors}')

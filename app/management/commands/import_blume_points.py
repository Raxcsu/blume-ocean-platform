# app/management/commands/import_blume_points.py
from pathlib import Path
import tempfile
import pandas as pd

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import connection, transaction

# -------------------------------------------------------------------------
# 1. Carpeta temporal segura (C:\Users\<user>\AppData\Local\Temp\blume  o  /tmp/blume)
# -------------------------------------------------------------------------
TMP_DIR = Path(tempfile.gettempdir()) / "blume"
TMP_DIR.mkdir(exist_ok=True)
CSV_TMP = TMP_DIR / "_puntos_blume.tsv"      # archivo TSV temporal

# -------------------------------------------------------------------------
# 2. Nombres REALES de tus tablas (cambia 'app_' si tu prefix es otro)
# -------------------------------------------------------------------------
TBL_GEOPOINT = "app_geopoint"
TBL_BGP      = "app_blumegridpoint"

# -------------------------------------------------------------------------
# 3. Comando de administración
# -------------------------------------------------------------------------
class Command(BaseCommand):
    help = (
        "Carga masiva de la malla Blume (lat, lon) desde un Excel\n"
        "aprovechando LOAD DATA LOCAL INFILE + INSERT IGNORE.\n\n"
        "Ejemplo:\n"
        "   python manage.py import_blume_points app/static/data/puntos_blume.xlsx"
    )

    def add_arguments(self, parser):
        parser.add_argument("xlsx_path", help="Ruta .xlsx relativa a BASE_DIR")

    def handle(self, *args, **opts):
        # ------------------------------------------------------------ 1) leer Excel
        xlsx_path = Path(settings.BASE_DIR) / opts["xlsx_path"]
        if not xlsx_path.exists():
            raise CommandError(f"No se encontró: {xlsx_path}")

        df = pd.read_excel(xlsx_path, engine="openpyxl")[["lat", "lon"]].drop_duplicates()
        total_rows = len(df)
        self.stdout.write(f"Filas únicas en el Excel: {total_rows}")

        # ------------------------------------------------------------ 2) volcar a TSV
        df.to_csv(CSV_TMP, sep="\t", header=False, index=False, float_format="%.6f")
        self.stdout.write(f"→ TSV temporal: {CSV_TMP}")

        # ------------------------------------------------------------ 3) operaciones SQL
        with connection.cursor() as cur, transaction.atomic():
            # 3a. Tabla temporal para deduplicar
            cur.execute("CREATE TEMPORARY TABLE tmp_geo (lat DECIMAL(9,6), lon DECIMAL(9,6))")

            # 3b. LOAD DATA
            cur.execute(
                f"""
                LOAD DATA LOCAL INFILE %s
                INTO TABLE tmp_geo
                FIELDS TERMINATED BY '\t'
                (lat, lon)
                """,
                [str(CSV_TMP)],
            )

            # 3c. GeoPoint nuevos (basado en UNIQUE(lat, lon))
            cur.execute(
                f"""
                INSERT IGNORE INTO {TBL_GEOPOINT} (lat, lon)
                SELECT lat, lon FROM tmp_geo
                """
            )
            nuevos_gp = cur.rowcount

            # 3d. BlumeGridPoint nuevos (UNIQUE(point_id))
            cur.execute(
                f"""
                INSERT IGNORE INTO {TBL_BGP} (point_id, spacing_km, is_active, created_at)
                SELECT gp.id, 5, 1, NOW()
                FROM {TBL_GEOPOINT} gp
                JOIN tmp_geo t ON t.lat = gp.lat AND t.lon = gp.lon
                """
            )
            nuevos_bgp = cur.rowcount

        # ------------------------------------------------------------ 4) feedback
        self.stdout.write(
            self.style.SUCCESS(
                f"✔ Proceso completado\n"
                f"   Nuevos GeoPoint:      {nuevos_gp}\n"
                f"   Nuevos BlumeGridPoint: {nuevos_bgp}\n"
                f"   Total en Excel:        {total_rows}"
            )
        )

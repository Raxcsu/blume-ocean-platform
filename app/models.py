from django.db import models
from django.contrib.auth.models import AbstractUser

# Roles para usuarios
USER_ROLES = (
    ('admin', 'Administrador'),
    ('analyst', 'Analista'),
    ('captain', 'Capitán'),
)

class FishingCompany(models.Model):
    name = models.CharField(max_length=255)
    ruc = models.CharField(max_length=50, unique=True)
    description = models.TextField(blank=True)
    color = models.CharField(max_length=7, default='#57b6ae')  # Hex color (#RRGGBB)

    logo = models.ImageField(           #  ← NUEVO
        upload_to="company_logos/",
        null=True, blank=True
    )
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.name

class Office(models.Model):
    name = models.CharField(max_length=255)
    address = models.TextField()
    lat = models.DecimalField(max_digits=9, decimal_places=6)
    lon = models.DecimalField(max_digits=9, decimal_places=6)
    is_headquarter = models.BooleanField(default=False)
    company = models.ForeignKey(FishingCompany, on_delete=models.CASCADE, related_name="offices")

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.name} - {self.company.name}"


class User(AbstractUser):
    USER_ROLES = (
        ('admin', 'Administrador'),
        ('analyst', 'Analista'),
        ('captain', 'Capitán'),
    )
    name = models.CharField(max_length=255, blank=True)
    role = models.CharField(max_length=20, choices=USER_ROLES)
    company = models.ForeignKey(FishingCompany, on_delete=models.CASCADE, related_name="users", null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.username} ({self.get_role_display()})"

class Port(models.Model):
    name = models.CharField(max_length=255)
    location = models.TextField()
    lat = models.DecimalField(max_digits=9, decimal_places=6)
    lon = models.DecimalField(max_digits=9, decimal_places=6)
    company = models.ForeignKey(FishingCompany, on_delete=models.CASCADE, related_name="ports")

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.name

class ProcessingPlant(models.Model):
    name = models.CharField(max_length=255)
    type = models.CharField(max_length=100)  # Ej: 'refrigeración', 'procesamiento'
    capacity_tons = models.IntegerField()
    lat = models.DecimalField(max_digits=9, decimal_places=6)
    lon = models.DecimalField(max_digits=9, decimal_places=6)
    company = models.ForeignKey(FishingCompany, on_delete=models.CASCADE, related_name="plants")

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.name

class Vessel(models.Model):
    name = models.CharField(max_length=255)
    imo_number = models.CharField(max_length=50, unique=True)
    especie = models.CharField(max_length=100,blank=True)  # Especie objetivo
    capacity_tons = models.IntegerField(blank=True, null=True)  # Capacidad de carga
    lat = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    lon = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    status = models.CharField(max_length=50, default="en puerto")
    company = models.ForeignKey(FishingCompany, on_delete=models.CASCADE, related_name="vessels")

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.name

class FishingTrip(models.Model):
    vessel = models.ForeignKey(Vessel, on_delete=models.CASCADE, related_name="trips")
    start_date = models.DateField()
    end_date = models.DateField(null=True, blank=True)
    origin_port = models.ForeignKey(Port, on_delete=models.SET_NULL, null=True, related_name="departing_trips")
    destination_port = models.ForeignKey(Port, on_delete=models.SET_NULL, null=True, related_name="arriving_trips")
    status = models.CharField(max_length=50, default="activo")

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Viaje {self.vessel.name} - {self.start_date}"


class MarineDataPoint(models.Model):
    fishing_trip = models.ForeignKey(FishingTrip, on_delete=models.CASCADE, related_name="data_points")
    timestamp = models.DateTimeField()
    lat = models.DecimalField(max_digits=9, decimal_places=6)
    lon = models.DecimalField(max_digits=9, decimal_places=6)
    sst = models.DecimalField("Temp. Superficial", max_digits=5, decimal_places=2)  # °C
    salinity = models.DecimalField(max_digits=5, decimal_places=2)  # PSU
    current_speed = models.DecimalField(max_digits=5, decimal_places=2)  # m/s
    altitude = models.DecimalField(max_digits=5, decimal_places=2)  # m

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Data @ {self.lat}, {self.lon} ({self.timestamp.date()})"

class MapConfig(models.Model):
    name = models.CharField(max_length=255)
    owner = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    description = models.TextField(blank=True)
    center_lat = models.FloatField(default=-12.05)
    center_lon = models.FloatField(default=-77.05)
    zoom = models.FloatField(default=4.5)
    style = models.CharField(max_length=255, default='mapbox://styles/mapbox/dark-v11')
    is_public = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    thumbnail = models.ImageField(upload_to='map_thumbnails/', null=True, blank=True)

    def __str__(self):
        return self.name

class MapMarker(models.Model):
    map_config = models.ForeignKey(
        MapConfig,
        on_delete=models.CASCADE,
        related_name="markers",
        null=True,  # ← lo hacemos opcional
        blank=True
    )
    entity_type = models.CharField(max_length=50)  # 'Oficina', 'Puerto', etc.
    entity_id = models.PositiveIntegerField(null=True, blank=True)              # ID del objeto fuente
    lat = models.FloatField()
    lon = models.FloatField()
    label = models.CharField(max_length=255, blank=True)
    color = models.CharField(max_length=7, default='#57b6ae')  # Útil para estilo
    company = models.ForeignKey('FishingCompany', on_delete=models.SET_NULL, null=True, blank=True)
    extra_data = models.JSONField(default=dict)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('entity_type', 'entity_id', 'map_config')

    def __str__(self):
        return f"{self.entity_type} - {self.label} ({'global' if not self.map_config else self.map_config.name})"


# Create your models here.
class TimeSeriesData(models.Model):
    variable = models.CharField(max_length=50)
    latitude = models.FloatField()
    longitude = models.FloatField()
    date = models.DateField()
    value = models.FloatField()
    metadata = models.JSONField(null=True, blank=True)  # info adicional como bandas, source, método

    class Meta:
        unique_together = ('variable', 'latitude', 'longitude', 'date')

    def __str__(self):
        return f"{self.variable} @ ({self.latitude}, {self.longitude}) on {self.date}: {self.value}"

# ------------------------------------------------------------------
# 1) Punto “genérico” (lat-lon)  ─ la pieza básica y reutilizable
# ------------------------------------------------------------------
class GeoPoint(models.Model):
    """
    Coordenada geográfica (WGS-84) que podrá ser
    reutilizada por distintas entidades de la plataforma.
    """
    lat = models.DecimalField("Latitud",  max_digits=9, decimal_places=6)
    lon = models.DecimalField("Longitud", max_digits=9, decimal_places=6)

    # Evitamos duplicados exactos en la cuadrícula
    class Meta:
        unique_together = ("lat", "lon")
        indexes = [models.Index(fields=["lat", "lon"])]

    def __str__(self):
        return f"({self.lat}, {self.lon})"

# ------------------------------------------------------------------
# 2) Punto de la “Zona Blume”  (un wrapper sobre GeoPoint)
# ------------------------------------------------------------------
class BlumeGridPoint(models.Model):
    """
    Punto perteneciente a la malla regular del mar peruano
    (≈ 5 km × 5 km).  Por ahora solo guarda:
       • la referencia al GeoPoint
       • su separación (spacing_km) como metadato
       • banderas de control (activo, fecha de alta)
    """
    point       = models.OneToOneField(
        GeoPoint,
        on_delete=models.CASCADE,
        related_name="blume_meta"
    )
    spacing_km  = models.PositiveSmallIntegerField(default=5, editable=False)
    is_active   = models.BooleanField(default=True)

    created_at  = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Blume {self.point}"



# Modelo para almacenar la temperatura superficial del mar (SST) 
class BlumeSST_mensual(models.Model):
    point = models.ForeignKey(BlumeGridPoint, on_delete=models.CASCADE, related_name="sst_records")
    year = models.PositiveSmallIntegerField("Año", default=1981)
    month = models.PositiveSmallIntegerField("Mes", null=True, blank=True)
    value = models.FloatField("Mes promedio", null=True, blank=True)
    
    class Meta:
        unique_together = ('point', 'year', 'month')  # ← CORREGIDO: incluye year
        indexes = [
            models.Index(fields=['month']),
            models.Index(fields=['year', 'month'])
        ]

    def __str__(self):
        return f"SST @ {self.point} ({self.year}-{self.month:02d}): {self.value} °C"


# ------------------------------------------------------------------
# 3) Relación “punto ↔ empresa” (N:M explícito)
# ------------------------------------------------------------------
class CompanyCapturePoint(models.Model):
    """
    Relación entre un punto de captura y una empresa.
    Se usa para almacenar el punto de captura de una empresa
    y su metadata.
    """

    company = models.ForeignKey("FishingCompany", on_delete=models.CASCADE, null=True, blank=True)
    lat = models.FloatField()
    lon = models.FloatField()
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [
            models.Index(fields=["company", "lat", "lon"]),
        ]

    def __str__(self):
        company_name = self.company.name if self.company else "Sin empresa"
        return f"Punto de captura ({self.lat}, {self.lon}) - {company_name}"

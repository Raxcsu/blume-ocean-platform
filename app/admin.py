from django.contrib import admin
from app.models import TimeSeriesData
from app.models import FishingCompany, Office, User, Port, ProcessingPlant, Vessel
from app.models import MapConfig,MapMarker
from app.models import BlumeGridPoint, GeoPoint, CompanyCapturePoint
# Register your models here.

admin.site.register(TimeSeriesData)
admin.site.register(FishingCompany)
admin.site.register(Office)
admin.site.register(User)
admin.site.register(Port)
admin.site.register(ProcessingPlant)
admin.site.register(Vessel)
admin.site.register(MapConfig)
admin.site.register(MapMarker)
admin.site.register(BlumeGridPoint)
admin.site.register(GeoPoint)
admin.site.register(CompanyCapturePoint)

admin.site.site_header = "BLUME Admin"
admin.site.site_title = "BLUME Admin"
admin.site.index_title = "BLUME Admin"
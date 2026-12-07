from django.db.models.signals import post_save, post_delete
from django.dispatch import receiver
from .models import Office, Port, ProcessingPlant, Vessel, MapMarker
import sys

def en_migracion():
    return 'makemigrations' in sys.argv or 'migrate' in sys.argv

def create_or_update_marker(instance, tipo, label, lat, lon, company, extra={}):
    """Crea o actualiza un marcador global relacionado con una entidad."""
    if en_migracion(): return
    if lat is None or lon is None or not company:
        return

    MapMarker.objects.update_or_create(
        entity_type=tipo,
        entity_id=instance.id,
        map_config=None,  # Marcador global
        defaults={
            'lat': lat,
            'lon': lon,
            'label': label,
            'company': company,
            'color': company.color if company.color else '#57b6ae',
            'extra_data': extra
        }
    )


@receiver(post_save, sender=Office)
def create_marker_for_office(sender, instance, **kwargs):
    if en_migracion(): return
    create_or_update_marker(
        instance,
        "Oficina",
        instance.name,
        float(instance.lat),
        float(instance.lon),
        instance.company,
        {
            "address": instance.address,
            "is_headquarter": instance.is_headquarter
        }
    )


@receiver(post_save, sender=Port)
def marker_from_port(sender, instance, **kwargs):
    if en_migracion(): return
    create_or_update_marker(
        instance,
        "Puerto",
        instance.name,
        float(instance.lat),
        float(instance.lon),
        instance.company,
        {
            "location": instance.location
        }
    )


@receiver(post_save, sender=ProcessingPlant)
def marker_from_plant(sender, instance, **kwargs):
    if en_migracion(): return
    create_or_update_marker(
        instance,
        "Planta",
        instance.name,
        float(instance.lat),
        float(instance.lon),
        instance.company,
        {
            "type": instance.type,
            "capacity_tons": instance.capacity_tons
        }
    )


@receiver(post_save, sender=Vessel)
def marker_from_vessel(sender, instance, **kwargs):
    if en_migracion(): return
    if instance.lat and instance.lon:
        last_trip = instance.trips.order_by("-start_date").first()
        create_or_update_marker(
            instance,
            "Embarcación",
            instance.name,
            float(instance.lat),
            float(instance.lon),
            instance.company,
            {
                "imo_number": instance.imo_number,
                "status": instance.status,
                "capacity_tons": instance.capacity_tons,
                "current_trip": {
                    "start_date": last_trip.start_date.isoformat() if last_trip else None,
                    "end_date": last_trip.end_date.isoformat() if last_trip and last_trip.end_date else None,
                    "origin_port": last_trip.origin_port.name if last_trip and last_trip.origin_port else None,
                    "destination_port": last_trip.destination_port.name if last_trip and last_trip.destination_port else None,
                } if last_trip else None
            }
        )


@receiver(post_delete, sender=Office)
@receiver(post_delete, sender=Port)
@receiver(post_delete, sender=ProcessingPlant)
@receiver(post_delete, sender=Vessel)
def delete_marker(sender, instance, **kwargs):
    """Elimina el marcador global cuando se elimina la entidad asociada."""
    if en_migracion(): return
    tipo = {
        Office: "Oficina",
        Port: "Puerto",
        ProcessingPlant: "Planta",
        Vessel: "Embarcación"
    }.get(sender)

    if tipo:
        MapMarker.objects.filter(
            entity_type=tipo,
            entity_id=instance.id,
            map_config=None
        ).delete()

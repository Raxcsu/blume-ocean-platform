# app/gee_utils/extractors/altimetry.py

import ee
from app.models import TimeSeriesData

def save_altimetry_series(lat, lon, start_date, end_date):
    point = ee.Geometry.Point([lon, lat])
    collection = ee.ImageCollection("HYCOM/sea_surface_elevation") \
        .filterDate(start_date, end_date) \
        .select("surface_elevation")

    def reducer(img):
        value = img.reduceRegion(ee.Reducer.mean(), point, 5000).get("surface_elevation")
        date = img.date().format("YYYY-MM-dd")
        return ee.Feature(None, {"value": value, "date": date})

    result = collection.map(reducer).aggregate_array("properties").getInfo()

    for item in result:
        if item['value'] is None:
            continue
        TimeSeriesData.objects.get_or_create(
            variable='altimetry',
            latitude=lat,
            longitude=lon,
            date=item['date'],
            defaults={
                'value': float(item['value']),
                'metadata': {
                    'band': 'surface_elevation',
                    'source': 'HYCOM/sea_surface_elevation'
                }
            }
        )

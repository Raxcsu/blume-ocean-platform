# app/gee_utils/extractors/salinity.py

import ee
from app.models import TimeSeriesData

def save_salinity_series(lat, lon, start_date, end_date):
    point = ee.Geometry.Point([lon, lat])
    collection = ee.ImageCollection("HYCOM/sea_temp_salinity") \
        .filterDate(start_date, end_date) \
        .select("salinity_0")

    def reducer(img):
        value = img.reduceRegion(ee.Reducer.mean(), point, 5000).get("salinity_0")
        date = img.date().format("YYYY-MM-dd")
        return ee.Feature(None, {"value": value, "date": date})

    result = collection.map(reducer).aggregate_array("properties").getInfo()

    for item in result:
        if item['value'] is None:
            continue
        TimeSeriesData.objects.get_or_create(
            variable='salinity',
            latitude=lat,
            longitude=lon,
            date=item['date'],
            defaults={
                'value': float(item['value']) * 0.001,
                'metadata': {
                    'band': 'salinity_0',
                    'source': 'HYCOM/sea_temp_salinity',
                    'scale_factor': 0.001
                }
            }
        )

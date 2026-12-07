# app/gee_utils/extractors/sst.py

import ee
from app.models import TimeSeriesData

def save_sst_series(lat, lon, start_date, end_date):
    point = ee.Geometry.Point([lon, lat])
    collection = ee.ImageCollection("NOAA/CDR/OISST/V2_1") \
        .filterDate(start_date, end_date) \
        .select("sst")

    def reducer(img):
        value = img.reduceRegion(ee.Reducer.mean(), point, 5000).get("sst")
        date = img.date().format("YYYY-MM-dd")
        return ee.Feature(None, {"value": value, "date": date})

    result = collection.map(reducer).aggregate_array("properties").getInfo()

    for item in result:
        if item['value'] is None:
            continue
        TimeSeriesData.objects.get_or_create(
            variable='sst',
            latitude=lat,
            longitude=lon,
            date=item['date'],
            defaults={
                'value': float(item['value']) * 0.01,
                'metadata': {'band': 'sst', 'source': 'NOAA/CDR/OISST/V2_1'}
            }
        )

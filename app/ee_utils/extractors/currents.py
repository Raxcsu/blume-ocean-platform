# app/gee_utils/extractors/currents.py

import ee
from app.models import TimeSeriesData

def save_current_speed_series(lat, lon, start_date, end_date):
    point = ee.Geometry.Point([lon, lat])
    collection = ee.ImageCollection("HYCOM/sea_water_velocity") \
        .filterDate(start_date, end_date) \
        .select(['velocity_u_0', 'velocity_v_0'])

    def reducer(img):
        speed = img.expression(
            'sqrt(u*u + v*v)', {
                'u': img.select('velocity_u_0'),
                'v': img.select('velocity_v_0')
            }
        ).rename('speed')
        value = speed.reduceRegion(ee.Reducer.mean(), point, 5000).get('speed')
        date = img.date().format("YYYY-MM-dd")
        return ee.Feature(None, {"value": value, "date": date})

    result = collection.map(reducer).aggregate_array("properties").getInfo()

    for item in result:
        if item['value'] is None:
            continue
        TimeSeriesData.objects.get_or_create(
            variable='currents',
            latitude=lat,
            longitude=lon,
            date=item['date'],
            defaults={
                'value': float(item['value']),
                'metadata': {
                    'bands': ['velocity_u_0', 'velocity_v_0'],
                    'source': 'HYCOM/sea_water_velocity',
                    'method': 'sqrt(u² + v²)'
                }
            }
        )

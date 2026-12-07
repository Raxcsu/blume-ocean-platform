# Blume Ocean Platform

**Ocean intelligence for Peruvian fisheries: satellite data, IoT sensors and computer vision in one map.**
**Inteligencia oceánica para la pesca peruana: datos satelitales, sensores IoT y visión por computadora en un solo mapa.**

![Home](https://github.com/user-attachments/assets/a9d76640-ad73-4a19-b699-26195eb7e3d3)

---

## The problem / El problema

Peru runs one of the largest fisheries in the world, and it depends on ocean conditions that change fast: sea surface temperature anomalies, currents and El Niño events move the anchovy and everything that depends on it. Fishing companies and research institutes were making decisions with scattered data: satellite products in one place, field sensors in another, drone footage on a hard drive.

Blume set out to put all of it in a single tool that a fleet manager or a biologist can use without writing code.

*El Perú tiene una de las pesquerías más grandes del mundo y depende de condiciones oceánicas que cambian rápido. Blume integró satélite, sensores de campo y visión por computadora en una sola plataforma para que flotas e investigadores tomen decisiones con datos.*

## What it does / Qué hace

| Module | Route | What you get |
|---|---|---|
| **Satellite** | `/satelite/` | Google Earth Engine layers over the Peruvian coast: sea surface temperature (NOAA OISST), salinity, currents and sea surface height (HYCOM). Date filter, region selection and click-to-query any point. |
| **History** | `/history/` | Monthly SST heatmap since 1981 on Blume's fishing grid, per-company catch points and vessels, CSV/XLSX upload and zone analysis. |
| **Fleet / Embarcación** | `/embarcacion/` | Custom maps with companies, ports, plants and vessels. |
| **Drone** | `/dron/` | Upload drone images and get marine-fauna detections from a YOLOv11 model served on Google Cloud Run. |
| **Accounts** | | Login and roles linked to each fishing company. |

![Satellite map](https://github.com/user-attachments/assets/38abe0b1-174a-42f4-a99b-ccc4e66a1a02)
![Coastal map](https://github.com/user-attachments/assets/8a455a9d-7007-40b0-addb-4f7ab802a618)

## Architecture

```
 NOAA OISST / HYCOM ──► Google Earth Engine ──┐
 IoT buoys (LoRa 915 MHz) ──► GCP ────────────┤
 Drones ──► YOLOv11 on Cloud Run ─────────────┤
                                              ▼
                     Django 5 (Python 3.11) + MySQL/SQLite
                                              ▼
                     Leaflet + Mapbox GL web client
```

- **Backend:** Django 5.2, `earthengine-api`, Google Cloud Storage, WhiteNoise, deployable to Vercel (`api/wsgi.py`).
- **Data loading:** management commands in `app/management/commands/` (`load_sst_*`, `import_blume_points`) to bulk-load historical SST and grids.
- **Field sensors:** the LoRa temperature stations that feed the platform live in [Raxcsu/remote_stations](https://github.com/Raxcsu/remote_stations).
- **Computer vision:** the YOLOv11 detector runs as a separate service; this app calls it through `YOLO_API_URL`.

## Run it locally

```bash
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env        # fill in your own keys
python manage.py migrate    # uses SQLite if DB_NAME is empty
python manage.py runserver
```

Earth Engine layers need a Google Cloud service account with Earth Engine enabled (`GEE_CREDENTIALS_BASE64`). Mapbox layers need your own `MAPBOX_TOKEN`. Client datasets (catch points, company grids) are not included in this repository.

## Team / Equipo

- **Oscar Castro**, Founder & CEO of Blume: product vision, system architecture, data pipelines (Earth Engine, IoT), computer-vision models and field deployment with fishing companies and research partners.
- **Gabriel Barrientos**: web implementation (Django and front end).

Built at Blume, Lima, 2025. The original development history lives at [GabrielBarrientos99/BLume-project](https://github.com/GabrielBarrientos99/BLume-project); this repository is a clean public version without client data or credentials.

## License

MIT, see [LICENSE](LICENSE).

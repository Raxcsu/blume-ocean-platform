import ee
import os
import json
import base64
from google.oauth2 import service_account
from google.cloud import storage

def initialize_gee(encoded_json):
    if not encoded_json:
        raise RuntimeError("La variable GEE_CREDENTIALS_BASE64 no está definida")

    try:
        # Decodificar y cargar JSON
        decoded = base64.b64decode(encoded_json).decode("utf-8")
        service_account_info = json.loads(decoded)

        # Agregar el scope correcto de GEE
        scopes = ['https://www.googleapis.com/auth/earthengine.readonly',
                  'https://www.googleapis.com/auth/devstorage.read_write']

        credentials = service_account.Credentials.from_service_account_info(
            service_account_info,
            scopes=scopes
        )

        # Inicializar GEE
        ee.Initialize(credentials)
        print(" Earth Engine inicializado correctamente.")
    except Exception as e:
        raise RuntimeError(f"Fallo al inicializar GEE: {e}")

def build_storage_client_from_b64(encoded_json_b64: str) -> storage.Client:
    """Reusa el mismo JSON en base64 para crear un cliente de Cloud Storage."""
    info = json.loads(base64.b64decode(encoded_json_b64).decode("utf-8"))
    creds = service_account.Credentials.from_service_account_info(info)
    # Nota: pasar 'credentials' es soportado oficialmente:
    # storage.Client(credentials=..., project=creds.project_id)
    return storage.Client(credentials=creds, project=creds.project_id)
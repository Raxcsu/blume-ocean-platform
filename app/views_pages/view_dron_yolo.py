# views.py
import os
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
import requests
from decouple import config


@csrf_exempt
def yolo_predict_view(request):
    # LLamamos a una api que tenemos en el backend
    if request.method == 'POST':
        files = request.FILES.getlist('files')
        if not files:
            return JsonResponse({'error': 'No se recibió ningún archivo'}, status=400)

        api_url = config("YOLO_API_URL", default="")
        if not api_url:
            return JsonResponse({'error': 'YOLO_API_URL no configurada'}, status=503)
        results = []

        for f in files:
            try:
                response = requests.post(api_url, headers=None, files={'file': f})
                response.raise_for_status()
                results.append(response.json())
            except requests.RequestException as e:
                results.append({'name': f.name, 'error': str(e)})


        return JsonResponse(results, safe=False)

    return JsonResponse({'error': 'Método no permitido'}, status=405)
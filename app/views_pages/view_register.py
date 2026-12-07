from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import make_password
from django.views.decorators.csrf import csrf_exempt
from django.http import JsonResponse
from django.core.exceptions import ObjectDoesNotExist
from app.models import FishingCompany
import json
from django.contrib.auth import login

User = get_user_model()

@csrf_exempt
def ajax_register(request):
    if request.method != 'POST':
        return JsonResponse({'error': 'Método no permitido'}, status=405)

    try:
        data = json.loads(request.body)
        username = data.get('username', '').strip()
        name = data.get('name', '').strip()
        password = data.get('password', '').strip()
        role = data.get('role')
        company_id = data.get('company_id')

        # Validaciones básicas
        if not username or not name or not password or not role or not company_id:
            return JsonResponse({'error': 'Todos los campos son obligatorios'}, status=400)

        if role not in dict(User.USER_ROLES):
            return JsonResponse({'error': 'Rol no válido'}, status=400)

        if User.objects.filter(username=username).exists():
            return JsonResponse({'error': 'El nombre de usuario ya existe'}, status=400)

        try:
            company = FishingCompany.objects.get(id=company_id)
        except ObjectDoesNotExist:
            return JsonResponse({'error': 'Compañía no encontrada'}, status=404)

        # Crear usuario
        user = User.objects.create(
            username=username,
            name=name,
            password=make_password(password),
            role=role,
            company=company
        )
        login(request, user)
        return JsonResponse({'status': 'ok'})

    except json.JSONDecodeError:
        return JsonResponse({'error': 'JSON inválido'}, status=400)


@csrf_exempt
def ajax_empresas(request):
    if request.method != 'GET':
        return JsonResponse({'error': 'Método no permitido'}, status=405)

    empresas = FishingCompany.objects.all().values('id', 'name')
    return JsonResponse(list(empresas), safe=False)

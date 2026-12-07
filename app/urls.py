
from django.urls import path
from .views_pages import view_home
from .views_pages import view_dron
from .views_pages import view_pesca
from .views_pages import view_satelite
from .views_pages import view_embarcacion
from .views_pages import view_history
from django.conf import settings
from django.conf.urls.static import static
from .views_pages import view_login
from .views_pages import view_register
from .views_pages import view_logout
from .views_pages import view_dron_yolo

urlpatterns = [
    path("", view_home.home , name="home"),
    path("dron/", view_dron.dron , name="dron"),
    path("pesca/", view_pesca.pesca , name="pesca"),
    
    # Satelite
    path('satelite/', view_satelite.satelite , name="satelite"),
     # Embarcaciones
    path("embarcacion/",                     view_embarcacion.embarcacion,          name="embarcacion"),
    path("crear-mapa/",                      view_embarcacion.crear_mapa_personalizado, name="crear_mapa_personalizado"),
    path("eliminar-mapa/<int:map_id>/",      view_embarcacion.eliminar_mapa,        name="eliminar_mapa"),
    path("agregar-marcador/",                view_embarcacion.agregar_marcador,     name="agregar_marcador"),
    path("obtener-marcadores/<int:map_id>/", view_embarcacion.obtener_marcadores,   name="obtener_marcadores"),
     # History + APIs
    path("history/",                         view_history.history,          name="history"),
    path("api/user-info/",                   view_history.api_user_info,    name="api_user_info"),
    path("api/blume-grid/",                  view_history.api_blume_grid,   name="api_blume_grid"),
    path("api/sst-heatmap/",                 view_history.api_sst_heatmap,  name="api_sst_heatmap"),
    path("api/upload-points/", view_history.api_upload_points, name="api_upload_points"),
    path("api/company-points/<str:cid>/",    view_history.api_company_points, name="api_company_points"),
    path("api/upload-company-points/", view_history.api_upload_points, name="api_upload_points"),
    path("api/vessels/<str:cid>/",           view_history.api_vessels,      name="api_vessels"),
    path("api/delete-company-point/<int:point_id>/", view_history.api_delete_company_point, name="api_delete_company_point"),
    path("api/delete-vessel/<int:vessel_id>/", view_history.api_delete_vessel, name="api_delete_vessel"),

    # Login
    path("ajax-login/", view_login.ajax_login, name="ajax_login"),
    # Register
    path("ajax-register/", view_register.ajax_register, name="ajax_register"),
    path("ajax-empresas/", view_register.ajax_empresas, name="ajax_empresas"),
    # Logout
    path("logout/", view_logout.user_logout, name="logout"),

    # YOLO Prediction
    path("api/yolo_predict/", view_dron_yolo.yolo_predict_view, name="yolo_predict"),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
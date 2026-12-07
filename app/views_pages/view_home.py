from django.shortcuts import render

def home(request):
    """
    Vista de la página de inicio de Blume, con presentación de tecnologías,
    métricas clave y carrusel de datos oceánicos.
    """
    context = {
        "key_metrics": {
            "monitored_zones": "+17%",
            "model_accuracy": "+24%"
        },
        "tech_tags": [
            "Robótica marina",
            "Inteligencia artificial",
            "Cámaras multiespectrales",
            "Análisis acústico",
            "Pesca sostenible",
            "Modelos",
            "Zonas de pesca"
        ],
        "cards": [
            {
                "img": "images/home-images/dron-cinematic.jpeg",
                "title": "Dron marino",
                "desc": "Vista aérea de dron monitoreando zonas costeras."
            },
            {
                "img": "images/home-images/dron-cinematic2.jpeg",
                "title": "Dron de exploración",
                "desc": "Exploración marina en entornos naturales con IA embarcada."
            },
            {
                "img": "images/home-images/barco-cinematic.jpeg",
                "title": "Barco inteligente",
                "desc": "Embarcación autónoma navegando sobre ecosistemas oceánicos."
            },
            {
                "img": "images/home-images/pov-cinematic.jpeg",
                "title": "Punto de vista",
                "desc": "Visualización subjetiva desde una nave costera en monitoreo."
            },
            {
                "img": "images/home-images/nutria-cinematic.jpeg",
                "title": "Nutria marina",
                "desc": "Observación de especies marinas en su hábitat costero natural."
            },
            {
                "img": "images/home-images/pinguino-cinematic.jpeg",
                "title": "Pingüinos en formación",
                "desc": "Registro satelital de colonias de pingüinos sobre hielo costero."
            },
            {
                "img": "images/home-images/pinguino-cinematic2.jpeg",
                "title": "Pingüino nadando",
                "desc": "Seguimiento de movimiento acuático de pingüinos en mar abierto."
            },
            {
                "img": "images/home-images/foca-cinematic.jpeg",
                "title": "Foca costera",
                "desc": "Monitoreo de focas en reposo sobre rocas litorales."
            }
        ]

    }

    return render(request, "home/home.html", context)

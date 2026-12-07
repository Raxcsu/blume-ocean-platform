from django.db import migrations, models

class Migration(migrations.Migration):

    dependencies = [
        ('app', '0001_initial'),  # Asegúrate que el nombre coincida con tu primera migración
    ]

    operations = [
        migrations.AddField(
            model_name='mapconfig',
            name='thumbnail',
            field=models.ImageField(upload_to='map_thumbnails/', null=True, blank=True),
        ),
    ]

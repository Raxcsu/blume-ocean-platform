import os
import sys
import pymysql             
pymysql.install_as_MySQLdb() 

from django.core.wsgi import get_wsgi_application

sys.path.append(os.path.dirname(os.path.dirname(__file__)))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'blume_project.settings')

application = get_wsgi_application()

app=application
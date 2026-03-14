# CivicLens Backend Configuration
import os
from dotenv import load_dotenv

load_dotenv()

class Config:
    SECRET_KEY = os.environ.get('SECRET_KEY') or 'civiclens-institutional-secret-key'
    USE_SQLITE = os.environ.get('USE_SQLITE', '').lower() in ('1', 'true', 'yes')
    MYSQL_HOST = os.environ.get('MYSQL_HOST') or 'localhost'
    MYSQL_USER = os.environ.get('MYSQL_USER') or 'root'
    MYSQL_PASSWORD = os.environ.get('MYSQL_PASSWORD') or ''
    MYSQL_DB = os.environ.get('MYSQL_DB') or 'civiclens'
    MYSQL_PORT = int(os.environ.get('MYSQL_PORT') or 3306)
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    UPLOAD_FOLDER = os.path.join(os.path.dirname(__file__), 'uploads')
    MAX_CONTENT_LENGTH = 5 * 1024 * 1024  # 5MB
    ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg'}

    # Email (system notification service)
    EMAIL_ADDRESS = os.environ.get('EMAIL_ADDRESS') or 'spacearea22@gmail.com'
    EMAIL_APP_PASSWORD = os.environ.get('EMAIL_APP_PASSWORD') or 'jwipzwiglhdyvbvx'
    SMTP_SERVER = os.environ.get('SMTP_SERVER') or 'smtp.gmail.com'
    SMTP_PORT = int(os.environ.get('SMTP_PORT') or 587)

    # CORS (include all common Vite dev ports)
    CORS_ORIGINS = os.environ.get('CORS_ORIGINS') or 'http://localhost:3000,http://localhost:5173,http://localhost:5174,http://localhost:5175,http://localhost:5176,http://127.0.0.1:5173,http://127.0.0.1:5174,http://127.0.0.1:5175'

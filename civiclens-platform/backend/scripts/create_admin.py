"""Create an admin user. Run from backend: python scripts/create_admin.py"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app import app
from database import db
from database.models import User

with app.app_context():
    email = os.environ.get('ADMIN_EMAIL') or 'admin@civiclens.local'
    password = os.environ.get('ADMIN_PASSWORD') or 'admin123'
    if User.query.filter_by(email=email).first():
        print(f'User {email} already exists.')
    else:
        u = User(email=email, full_name='Administrator', role='admin')
        u.set_password(password)
        db.session.add(u)
        db.session.commit()
        print(f'Admin created: {email}')

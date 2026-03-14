from flask_sqlalchemy import SQLAlchemy
from flask import current_app

db = SQLAlchemy()

def init_db(app):
    if app.config.get('USE_SQLITE'):
        import os
        db_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'civiclens.db')
        app.config['SQLALCHEMY_DATABASE_URI'] = f'sqlite:///{db_path}'
    else:
        user = app.config.get('MYSQL_USER', 'root')
        pwd = app.config.get('MYSQL_PASSWORD', '')
        host = app.config.get('MYSQL_HOST', 'localhost')
        port = app.config.get('MYSQL_PORT', 3306)
        dbname = app.config.get('MYSQL_DB', 'civiclens')
        app.config['SQLALCHEMY_DATABASE_URI'] = (
            f"mysql+pymysql://{user}:{pwd}@{host}:{port}/{dbname}"
        )
    db.init_app(app)
    with app.app_context():
        db.create_all()
    return db

import os
from flask import Flask, send_from_directory
from flask_cors import CORS
from config import Config
from database.connection import db, init_db
from database.models import User, Complaint, ComplaintImage
from auth import auth_bp

def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)
    app.config['MYSQL_HOST'] = Config.MYSQL_HOST
    app.config['MYSQL_USER'] = Config.MYSQL_USER
    app.config['MYSQL_PASSWORD'] = Config.MYSQL_PASSWORD
    app.config['MYSQL_DB'] = Config.MYSQL_DB
    app.config['MYSQL_PORT'] = Config.MYSQL_PORT
    app.config['USE_SQLITE'] = Config.USE_SQLITE
    CORS(app, origins=Config.CORS_ORIGINS.split(','), supports_credentials=True)
    init_db(app)
    app.register_blueprint(auth_bp)
    from routes import complaints_bp, track_bp, community_bp, admin_bp, chatbot_bp
    app.register_blueprint(complaints_bp)
    app.register_blueprint(track_bp)
    app.register_blueprint(community_bp)
    app.register_blueprint(admin_bp)
    app.register_blueprint(chatbot_bp)

    @app.route('/uploads/<path:filename>')
    def uploads(filename):
        folder = app.config.get('UPLOAD_FOLDER')
        if not folder or not os.path.isdir(folder):
            return '', 404
        return send_from_directory(folder, filename)

    return app

app = create_app()

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)

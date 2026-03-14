from datetime import datetime
from .connection import db
from werkzeug.security import generate_password_hash, check_password_hash

class User(db.Model):
    __tablename__ = 'users'
    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(255), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    full_name = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(20), nullable=False, default='citizen')  # citizen | admin
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)
    def check_password(self, password):
        return check_password_hash(self.password_hash, password)

    def to_dict(self):
        return {
            'id': self.id,
            'email': self.email,
            'full_name': self.full_name,
            'role': self.role,
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }


class Complaint(db.Model):
    __tablename__ = 'complaints'
    id = db.Column(db.Integer, primary_key=True)
    complaint_id = db.Column(db.String(32), unique=True, nullable=False, index=True)  # e.g. CL-2024-00001
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)  # null if anonymous
    title = db.Column(db.String(255), nullable=False)
    description = db.Column(db.Text, nullable=False)
    language = db.Column(db.String(20), default='en')
    latitude = db.Column(db.Float, nullable=True)
    longitude = db.Column(db.Float, nullable=True)
    sla_days = db.Column(db.Integer, nullable=False, default=15)
    sla_deadline = db.Column(db.DateTime, nullable=True)
    category = db.Column(db.String(64), nullable=True)   # AI-predicted
    confidence = db.Column(db.Float, nullable=True)     # 0-1
    status = db.Column(db.String(32), default='Registered')  # Registered | In Progress | Resolved
    urgency = db.Column(db.String(20), nullable=True)   # rule-based
    sentiment = db.Column(db.String(20), nullable=True) # rule-based
    priority_score = db.Column(db.Float, nullable=True)  # ML-predicted 0-1, higher = more urgent
    reporter_email = db.Column(db.String(255), nullable=True)  # for notifications when not logged in
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    user = db.relationship('User', backref=db.backref('complaints', lazy='dynamic'))
    images = db.relationship('ComplaintImage', backref='complaint', lazy='dynamic', cascade='all, delete-orphan')

    def to_dict(self):
        return {
            'id': self.id,
            'complaint_id': self.complaint_id,
            'user_id': self.user_id,
            'title': self.title,
            'description': self.description,
            'language': self.language,
            'latitude': self.latitude,
            'longitude': self.longitude,
            'sla_days': self.sla_days,
            'sla_deadline': self.sla_deadline.isoformat() if self.sla_deadline else None,
            'category': self.category,
            'confidence': self.confidence,
            'status': self.status,
            'urgency': self.urgency,
            'sentiment': self.sentiment,
            'priority_score': self.priority_score,
            'reporter_email': self.reporter_email,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
            'images': [img.to_dict() for img in self.images],
        }


class ComplaintImage(db.Model):
    __tablename__ = 'complaint_images'
    id = db.Column(db.Integer, primary_key=True)
    complaint_id = db.Column(db.Integer, db.ForeignKey('complaints.id'), nullable=False)
    filename = db.Column(db.String(255), nullable=False)
    filepath = db.Column(db.String(512), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'complaint_id': self.complaint_id,
            'filename': self.filename,
            'filepath': self.filepath,
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }

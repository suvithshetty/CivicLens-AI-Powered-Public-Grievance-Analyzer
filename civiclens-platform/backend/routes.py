import os
from datetime import datetime, timedelta
from flask import Blueprint, request, jsonify, current_app
from werkzeug.utils import secure_filename
from sqlalchemy import desc, nulls_last
from database import db, User, Complaint, ComplaintImage
from ml.classifier import ComplaintClassifier
from services.email_service import send_complaint_registered, send_complaint_resolved, send_sla_exceeded
from services.complaint_id import generate_complaint_id

ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg'}

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

def _user_id():
    uid = request.headers.get('X-User-Id') or request.args.get('user_id')
    try:
        return int(uid) if uid else None
    except ValueError:
        return None

def _rule_urgency(complaint):
    if complaint.category in ('open_manhole', 'streetlight_bad'):
        return 'High'
    if complaint.category in ('potholes', 'garbage'):
        return 'Medium'
    return 'Low'

def _rule_sentiment(complaint):
    desc = (complaint.description or '').lower()
    if any(w in desc for w in ('urgent', 'danger', 'critical', 'immediately')):
        return 'Urgent'
    if any(w in desc for w in ('please', 'request', 'kindly')):
        return 'Neutral'
    return 'Standard'

# ---- Complaints (registration) ----
complaints_bp = Blueprint('complaints', __name__, url_prefix='/api/complaints')

@complaints_bp.route('/analyze', methods=['POST'])
def analyze():
    """Validate and run AI classification on complaint text only."""
    data = request.get_json() or {}
    text = (data.get('description') or data.get('text') or '').strip()
    classifier = ComplaintClassifier()
    result = classifier.validate_and_predict(text)
    return jsonify(result)

@complaints_bp.route('/register', methods=['POST'])
def register():
    data = request.form
    title = (data.get('title') or '').strip()
    description = (data.get('description') or '').strip()
    language = (data.get('language') or 'en').strip() or 'en'
    sla_days = int(data.get('sla_days') or 15)
    lat = data.get('latitude')
    lng = data.get('longitude')
    reporter_email = (data.get('reporter_email') or '').strip() or None
    if not title:
        return jsonify({'error': 'Complaint title is required'}), 400
    if not description:
        return jsonify({'error': 'Complaint description is required'}), 400
    classifier = ComplaintClassifier()
    ai_result = classifier.validate_and_predict(description)
    if not ai_result.get('valid'):
        return jsonify({'error': ai_result.get('error', 'Invalid description')}), 400
    uid = _user_id()
    if uid:
        user = User.query.get(uid)
        reporter_email = reporter_email or (user.email if user else None)
    complaint_id = generate_complaint_id()
    sla_deadline = datetime.utcnow() + timedelta(days=sla_days)
    complaint = Complaint(
        complaint_id=complaint_id,
        user_id=uid,
        title=title,
        description=description,
        language=language,
        latitude=float(lat) if lat not in (None, '') else None,
        longitude=float(lng) if lng not in (None, '') else None,
        sla_days=sla_days,
        sla_deadline=sla_deadline,
        category=ai_result.get('category'),
        confidence=ai_result.get('confidence'),
        status='Registered',
        reporter_email=reporter_email,
    )
    complaint.urgency = _rule_urgency(complaint)
    complaint.sentiment = _rule_sentiment(complaint)
    try:
        from ml.priority_model import PriorityModel
        complaint.priority_score = round(PriorityModel().predict(complaint), 4)
    except Exception:
        complaint.priority_score = None
    db.session.add(complaint)
    db.session.flush()
    upload_dir = current_app.config.get('UPLOAD_FOLDER') or os.path.join(os.path.dirname(__file__), 'uploads')
    os.makedirs(upload_dir, exist_ok=True)
    for key in request.files:
        f = request.files.get(key)
        if f and f.filename and allowed_file(f.filename):
            fn = secure_filename(f.filename)
            base, ext = os.path.splitext(fn)
            fn = f"{complaint.id}_{base}{ext}"
            path = os.path.join(upload_dir, fn)
            f.save(path)
            img = ComplaintImage(complaint_id=complaint.id, filename=fn, filepath=path)
            db.session.add(img)
    try:
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        err_msg = str(e).lower()
        if 'priority_score' in err_msg or 'unknown column' in err_msg or 'no such column' in err_msg:
            return jsonify({
                'error': 'Database schema is outdated. Run from backend folder: python scripts/add_priority_column.py',
            }), 503
        return jsonify({'error': f'Database error: {str(e)[:200]}'}), 500
    if reporter_email:
        send_complaint_registered(
            reporter_email,
            complaint.complaint_id,
            complaint.title,
            complaint.sla_deadline.strftime('%Y-%m-%d') if complaint.sla_deadline else '',
        )
    return jsonify({
        'message': 'Complaint registered',
        'complaint_id': complaint.complaint_id,
        'category': complaint.category,
        'confidence': complaint.confidence,
        'sla_deadline': complaint.sla_deadline.isoformat() if complaint.sla_deadline else None,
        'complaint': complaint.to_dict(),
    }), 201

# ---- Track ----
track_bp = Blueprint('track', __name__, url_prefix='/api/track')

@track_bp.route('/<complaint_id>', methods=['GET'])
def get_complaint(complaint_id):
    c = Complaint.query.filter_by(complaint_id=complaint_id.strip()).first()
    if not c:
        return jsonify({'error': 'Complaint not found'}), 404
    return jsonify(c.to_dict()), 200

# ---- Community feed ----
community_bp = Blueprint('community', __name__, url_prefix='/api/community')

@community_bp.route('/feed', methods=['GET'])
def feed():
    page = max(1, int(request.args.get('page') or 1))
    per_page = min(50, max(10, int(request.args.get('per_page') or 20)))
    status = request.args.get('status')
    category = request.args.get('category')
    q = Complaint.query.order_by(Complaint.created_at.desc())
    if status:
        q = q.filter(Complaint.status == status)
    if category:
        q = q.filter(Complaint.category == category)
    pag = q.paginate(page=page, per_page=per_page)
    return jsonify({
        'items': [c.to_dict() for c in pag.items],
        'total': pag.total,
        'page': pag.page,
        'per_page': pag.per_page,
        'pages': pag.pages,
    }), 200

# ---- Admin ----
admin_bp = Blueprint('admin', __name__, url_prefix='/api/admin')

def _require_admin():
    uid = _user_id()
    if not uid:
        return None, jsonify({'error': 'Not authenticated'}), 401
    user = User.query.get(uid)
    if not user or user.role != 'admin':
        return None, jsonify({'error': 'Admin access required'}), 403
    return user, None

@admin_bp.route('/stats', methods=['GET'])
def stats():
    admin, err = _require_admin()
    if err:
        return err
    total = Complaint.query.count()
    by_status = db.session.query(Complaint.status, db.func.count(Complaint.id)).group_by(Complaint.status).all()
    by_category = db.session.query(Complaint.category, db.func.count(Complaint.id)).group_by(Complaint.category).all()
    return jsonify({
        'total_complaints': total,
        'by_status': dict(by_status),
        'by_category': dict(by_category or []),
    }), 200

@admin_bp.route('/complaints', methods=['GET'])
def list_complaints():
    admin, err = _require_admin()
    if err:
        return err
    page = max(1, int(request.args.get('page') or 1))
    per_page = min(100, max(10, int(request.args.get('per_page') or 20)))
    sort = (request.args.get('sort') or 'priority').strip().lower()
    if sort == 'priority':
        q = Complaint.query.order_by(
            nulls_last(desc(Complaint.priority_score)),
            Complaint.created_at.desc(),
        )
    else:
        q = Complaint.query.order_by(Complaint.created_at.desc())
    pag = q.paginate(page=page, per_page=per_page)
    return jsonify({
        'items': [c.to_dict() for c in pag.items],
        'total': pag.total,
        'page': pag.page,
        'per_page': pag.per_page,
        'pages': pag.pages,
    }), 200

@complaints_bp.route('/my', methods=['GET'])
def my_complaints():
    uid = _user_id()
    if not uid:
        return jsonify({'error': 'Not authenticated'}), 401
    page = max(1, int(request.args.get('page') or 1))
    per_page = min(50, max(10, int(request.args.get('per_page') or 20)))
    q = Complaint.query.filter_by(user_id=uid).order_by(Complaint.created_at.desc())
    pag = q.paginate(page=page, per_page=per_page)
    return jsonify({
        'items': [c.to_dict() for c in pag.items],
        'total': pag.total,
        'page': pag.page,
        'per_page': pag.per_page,
        'pages': pag.pages,
    }), 200

@admin_bp.route('/complaints/<int:cid>', methods=['PATCH'])
def update_status(cid):
    admin, err = _require_admin()
    if err:
        return err
    c = Complaint.query.get(cid)
    if not c:
        return jsonify({'error': 'Complaint not found'}), 404
    data = request.get_json() or {}
    new_status = (data.get('status') or '').strip()
    if new_status not in ('Registered', 'In Progress', 'Resolved'):
        return jsonify({'error': 'Invalid status'}), 400
    old_status = c.status
    c.status = new_status
    db.session.commit()
    email = c.reporter_email or (c.user.email if c.user else None)
    if new_status == 'Resolved' and email:
        send_complaint_resolved(email, c.complaint_id, c.title)
    return jsonify(c.to_dict()), 200

@admin_bp.route('/sla-check', methods=['POST'])
def sla_check():
    """Called by cron/scheduler: send SLA exceeded emails for overdue complaints."""
    admin, err = _require_admin()
    if err:
        return err
    overdue = Complaint.query.filter(
        Complaint.status != 'Resolved',
        Complaint.sla_deadline < datetime.utcnow()
    ).all()
    for c in overdue:
        email = c.reporter_email or (c.user.email if c.user else None)
        if email:
            send_sla_exceeded(email, c.complaint_id, c.title)
    return jsonify({'notified': len(overdue)}), 200

# ---- Chatbot (rule-based) ----
chatbot_bp = Blueprint('chatbot', __name__, url_prefix='/api/chatbot')

FAQ = {
    'how to register': (
        'To register a complaint, go to Register Complaint, fill in the title and description, '
        'optionally use voice input, select language, mark location on the map, attach images if needed, '
        'choose SLA and submit. You will receive a complaint ID and SLA deadline.'
    ),
    'how to track': 'Enter your complaint ID in the Track Complaint page to view status and timeline.',
    'categories': (
        'Categories include: potholes, garbage, open manhole, road condition (normal), '
        'streetlight (faulty or working). The system suggests a category from your description.'
    ),
    'sla': 'SLA (Service Level Agreement) is the resolution deadline. You can choose 7, 15 or 30 days.',
    'what is civiclens': (
        'CivicLens is the municipal complaint and service portal for grievance redressal and tracking.'
    ),
}

@chatbot_bp.route('/message', methods=['POST'])
def message():
    data = request.get_json() or {}
    user_message = (data.get('message') or data.get('text') or '').strip().lower()
    if not user_message:
        return jsonify({'reply': 'Please type your question. I can help with complaint registration, tracking, categories, and SLA.'}), 200
    for key, reply in FAQ.items():
        if key in user_message or user_message in key:
            return jsonify({'reply': reply}), 200
    if 'register' in user_message or 'submit' in user_message:
        return jsonify({'reply': FAQ['how to register']}), 200
    if 'track' in user_message or 'status' in user_message:
        return jsonify({'reply': FAQ['how to track']}), 200
    if 'category' in user_message or 'type' in user_message:
        return jsonify({'reply': FAQ['categories']}), 200
    if 'sla' in user_message or 'deadline' in user_message:
        return jsonify({'reply': FAQ['sla']}), 200
    return jsonify({
        'reply': (
            'I am the CivicLens helpdesk assistant. I can explain how to register or track complaints, '
            'categories, and SLA. Type "how to register", "how to track", "categories" or "SLA" for more.'
        )
    }), 200

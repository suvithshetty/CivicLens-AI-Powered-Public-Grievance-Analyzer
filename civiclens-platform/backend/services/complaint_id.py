from datetime import datetime
from database import db, Complaint

def generate_complaint_id():
    year = datetime.utcnow().strftime('%Y')
    prefix = f'CL-{year}-'
    last = Complaint.query.filter(Complaint.complaint_id.like(f'{prefix}%')).order_by(Complaint.id.desc()).first()
    if not last:
        num = 1
    else:
        try:
            num = int(last.complaint_id.split('-')[-1]) + 1
        except (IndexError, ValueError):
            num = 1
    return f'{prefix}{num:05d}'

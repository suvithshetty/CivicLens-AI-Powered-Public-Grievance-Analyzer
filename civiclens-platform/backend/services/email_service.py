"""
CivicLens email notification engine. Triggers on registration, resolution, SLA exceeded.
Uses exact SMTP configuration as specified.
"""
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from flask import current_app

def _get_config():
    try:
        return {
            'address': current_app.config.get('EMAIL_ADDRESS', 'spacearea22@gmail.com'),
            'password': current_app.config.get('EMAIL_APP_PASSWORD', 'jwipzwiglhdyvbvx'),
            'server': current_app.config.get('SMTP_SERVER', 'smtp.gmail.com'),
            'port': current_app.config.get('SMTP_PORT', 587),
        }
    except RuntimeError:
        return {
            'address': 'spacearea22@gmail.com',
            'password': 'jwipzwiglhdyvbvx',
            'server': 'smtp.gmail.com',
            'port': 587,
        }

def _send(to_email, subject, body_text):
    cfg = _get_config()
    msg = MIMEMultipart()
    msg['From'] = 'CivicLens Municipal Portal <' + cfg['address'] + '>'
    msg['To'] = to_email
    msg['Subject'] = subject
    msg.attach(MIMEText(body_text, 'plain'))
    try:
        with smtplib.SMTP(cfg['server'], cfg['port']) as server:
            server.starttls()
            server.login(cfg['address'], cfg['password'])
            server.sendmail(cfg['address'], to_email, msg.as_string())
        return True
    except Exception as e:
        if current_app:
            current_app.logger.warning('Email send failed: %s', e)
        return False

def send_complaint_registered(to_email, complaint_id, title, sla_deadline):
    subject = f'CivicLens – Complaint Registered ({complaint_id})'
    body = (
        f'Your complaint has been registered with the municipal grievance system.\n\n'
        f'Complaint ID: {complaint_id}\nTitle: {title}\nSLA Deadline: {sla_deadline}\n\n'
        'You can track status using the Track Complaint option on the portal.\n\n'
        '— CivicLens Municipal Complaint & Service Portal'
    )
    return _send(to_email, subject, body)

def send_complaint_resolved(to_email, complaint_id, title):
    subject = f'CivicLens – Complaint Resolved ({complaint_id})'
    body = (
        f'Your complaint has been marked as resolved.\n\n'
        f'Complaint ID: {complaint_id}\nTitle: {title}\n\n'
        'Thank you for using the civic grievance portal.\n\n'
        '— CivicLens Municipal Complaint & Service Portal'
    )
    return _send(to_email, subject, body)

def send_sla_exceeded(to_email, complaint_id, title):
    subject = f'CivicLens – SLA Exceeded ({complaint_id})'
    body = (
        f'The resolution deadline for your complaint has been exceeded.\n\n'
        f'Complaint ID: {complaint_id}\nTitle: {title}\n\n'
        'The concerned department has been notified. You may track status on the portal.\n\n'
        '— CivicLens Municipal Complaint & Service Portal'
    )
    return _send(to_email, subject, body)

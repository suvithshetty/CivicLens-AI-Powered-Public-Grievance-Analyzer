"""
Train the priority model from DB complaints (with rule-based labels) and optionally backfill priority_score.
Run from backend: python scripts/train_priority_model.py [--backfill]
"""
import os
import sys
import argparse

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app import app
from database import db
from database.models import Complaint
from ml.priority_model import (
    PriorityModel,
    _rule_urgency_from_category,
    _rule_sentiment_from_text,
)


def main():
    parser = argparse.ArgumentParser(description='Train priority model and optionally backfill scores')
    parser.add_argument('--backfill', action='store_true', help='Update priority_score for all complaints in DB')
    args = parser.parse_args()

    with app.app_context():
        pm = PriorityModel()
        # Ensure model is loaded or trained
        pm.load()

        if args.backfill:
            complaints = Complaint.query.all()
            for c in complaints:
                urgency = c.urgency or _rule_urgency_from_category(c.category)
                sentiment = c.sentiment or _rule_sentiment_from_text(c.description)
                score = pm.predict(
                    title=c.title,
                    description=c.description,
                    category=c.category,
                    urgency=urgency,
                    sentiment=sentiment,
                    sla_days=c.sla_days,
                )
                c.priority_score = round(score, 4)
            db.session.commit()
            print(f'Backfilled priority_score for {len(complaints)} complaints.')
        else:
            print('Priority model loaded/trained. Use --backfill to update priority_score for all complaints.')


if __name__ == '__main__':
    main()

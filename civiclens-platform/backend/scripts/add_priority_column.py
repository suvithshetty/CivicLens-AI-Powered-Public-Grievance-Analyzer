"""Add priority_score column to complaints table if missing. Run once from backend: python scripts/add_priority_column.py"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app import app
from database import db


def main():
    with app.app_context():
        # SQLAlchemy create_all does not add new columns; use raw SQL for existing DBs
        bind = db.session.get_bind()
        if bind.dialect.name == 'sqlite':
            try:
                db.session.execute(db.text(
                    'ALTER TABLE complaints ADD COLUMN priority_score FLOAT'
                ))
                db.session.commit()
                print('Added priority_score column (SQLite).')
            except Exception as e:
                if 'duplicate column' in str(e).lower():
                    print('Column priority_score already exists.')
                else:
                    raise
        else:
            try:
                db.session.execute(db.text(
                    'ALTER TABLE complaints ADD COLUMN priority_score FLOAT NULL'
                ))
                db.session.commit()
                print('Added priority_score column.')
            except Exception as e:
                if 'duplicate' in str(e).lower() or '1060' in str(e):
                    print('Column priority_score already exists.')
                else:
                    raise


if __name__ == '__main__':
    main()

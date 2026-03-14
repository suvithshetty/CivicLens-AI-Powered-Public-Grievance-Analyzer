"""
Priority model: predicts complaint priority (0-1) from issue content for admin ordering.
Trained on rule-derived labels; uses TF-IDF + metadata (category, SLA, urgency, sentiment).
"""
import os
import re
import pickle
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.ensemble import RandomForestRegressor
from sklearn.preprocessing import LabelEncoder
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler, FunctionTransformer

MODEL_DIR = os.path.join(os.path.dirname(__file__), 'artifacts')
os.makedirs(MODEL_DIR, exist_ok=True)
PRIORITY_VECTORIZER_PATH = os.path.join(MODEL_DIR, 'priority_tfidf.pkl')
PRIORITY_MODEL_PATH = os.path.join(MODEL_DIR, 'priority_model.pkl')
PRIORITY_ENCODERS_PATH = os.path.join(MODEL_DIR, 'priority_encoders.pkl')

# Categories and encodings used in training
CATEGORIES = [
    'potholes', 'garbage', 'open_manhole', 'road_normal',
    'streetlight_bad', 'streetlight_good'
]
URGENCY_LEVELS = ['Low', 'Medium', 'High']
SENTIMENT_LEVELS = ['Neutral', 'Standard', 'Urgent']


def _clean_text(text):
    if not text or not isinstance(text, str):
        return ''
    text = re.sub(r'[^\w\s]', ' ', text.lower())
    return ' '.join(text.split())


def _rule_urgency_from_category(category):
    if category in ('open_manhole', 'streetlight_bad'):
        return 'High'
    if category in ('potholes', 'garbage'):
        return 'Medium'
    return 'Low'


def _rule_sentiment_from_text(description):
    desc = (description or '').lower()
    if any(w in desc for w in ('urgent', 'danger', 'critical', 'immediately')):
        return 'Urgent'
    if any(w in desc for w in ('please', 'request', 'kindly')):
        return 'Neutral'
    return 'Standard'


def rule_based_priority_label(category, urgency, sentiment, sla_days, description=None):
    """
    Compute a 0-1 priority label from rules (for training data).
    Higher = more urgent.
    """
    score = 0.5
    # Category: safety-critical higher
    if category in ('open_manhole', 'streetlight_bad'):
        score += 0.25
    elif category in ('potholes', 'garbage'):
        score += 0.1
    elif category == 'road_normal' or category == 'streetlight_good':
        score -= 0.2
    # Urgency
    if urgency == 'High':
        score += 0.2
    elif urgency == 'Medium':
        score += 0.05
    elif urgency == 'Low':
        score -= 0.1
    # Sentiment from text
    if sentiment == 'Urgent':
        score += 0.15
    elif sentiment == 'Neutral':
        score -= 0.05
    # Shorter SLA = higher priority
    if sla_days <= 7:
        score += 0.1
    elif sla_days >= 30:
        score -= 0.05
    return float(np.clip(score, 0.0, 1.0))


class PriorityModel:
    def __init__(self):
        self.vectorizer = None
        self.model = None
        self.category_enc = None
        self.urgency_enc = None
        self.sentiment_enc = None
        self.load()

    def load(self):
        if (os.path.isfile(PRIORITY_VECTORIZER_PATH) and
                os.path.isfile(PRIORITY_MODEL_PATH) and
                os.path.isfile(PRIORITY_ENCODERS_PATH)):
            with open(PRIORITY_VECTORIZER_PATH, 'rb') as f:
                self.vectorizer = pickle.load(f)
            with open(PRIORITY_MODEL_PATH, 'rb') as f:
                self.model = pickle.load(f)
            with open(PRIORITY_ENCODERS_PATH, 'rb') as f:
                enc = pickle.load(f)
                self.category_enc = enc.get('category')
                self.urgency_enc = enc.get('urgency')
                self.sentiment_enc = enc.get('sentiment')
            return
        self._train_default()

    def _train_default(self):
        # Build synthetic training set from rules
        data = self._default_training_data()
        X_text = [_clean_text(t) for t in data['text']]
        X_cat = data['category']
        X_urg = data['urgency']
        X_sent = data['sentiment']
        X_sla = np.array(data['sla_days'], dtype=np.float64).reshape(-1, 1)
        y = np.array(data['priority_label'])

        self.vectorizer = __import__('sklearn.feature_extraction.text', fromlist=['TfidfVectorizer']).TfidfVectorizer(max_features=300, ngram_range=(1, 2))
        X_tfidf = self.vectorizer.fit_transform(X_text)

        self.category_enc = LabelEncoder()
        self.urgency_enc = LabelEncoder()
        self.sentiment_enc = LabelEncoder()
        self.category_enc.fit(list(CATEGORIES) + [''])
        self.urgency_enc.fit(URGENCY_LEVELS)
        self.sentiment_enc.fit(SENTIMENT_LEVELS)
        X_cat_enc = self._encode_cat(X_cat)
        X_urg_enc = self._encode_urg(X_urg)
        X_sent_enc = self._encode_sent(X_sent)

        from scipy.sparse import hstack
        X_meta = np.column_stack([X_cat_enc, X_urg_enc, X_sent_enc, X_sla])
        X_full = hstack([X_tfidf, X_meta])

        self.model = RandomForestRegressor(n_estimators=50, max_depth=10, random_state=42)
        self.model.fit(X_full, y)

        os.makedirs(MODEL_DIR, exist_ok=True)
        with open(PRIORITY_VECTORIZER_PATH, 'wb') as f:
            pickle.dump(self.vectorizer, f)
        with open(PRIORITY_MODEL_PATH, 'wb') as f:
            pickle.dump(self.model, f)
        with open(PRIORITY_ENCODERS_PATH, 'wb') as f:
            pickle.dump({
                'category': self.category_enc,
                'urgency': self.urgency_enc,
                'sentiment': self.sentiment_enc,
            }, f)

    def _default_training_data(self):
        """Synthetic training data with rule-based labels."""
        rows = [
            ("Road has many potholes and it is dangerous to drive", "potholes", 15),
            ("Huge pothole near the main street", "potholes", 7),
            ("Potholes everywhere on this road", "potholes", 30),
            ("Garbage piled up near the park", "garbage", 15),
            ("Waste not collected for days", "garbage", 7),
            ("Dump yard smell and garbage on street", "garbage", 30),
            ("Open manhole cover on the sidewalk", "open_manhole", 7),
            ("Manhole is open and very dangerous", "open_manhole", 15),
            ("Uncovered manhole near the crossing", "open_manhole", 15),
            ("Street light is not working", "streetlight_bad", 7),
            ("Lamp post broken and dark", "streetlight_bad", 15),
            ("No streetlight in the lane", "streetlight_bad", 30),
            ("Road condition is normal", "road_normal", 30),
            ("Road is fine and smooth", "road_normal", 15),
            ("Street lights are working well", "streetlight_good", 30),
            ("Urgent: open manhole, critical danger", "open_manhole", 7),
            ("Please fix the pothole kindly", "potholes", 30),
            ("Critical garbage accumulation", "garbage", 7),
        ]
        text, category, sla_days = [], [], []
        for t, c, s in rows:
            text.append(t)
            category.append(c)
            sla_days.append(s)
        urgency = [_rule_urgency_from_category(c) for c in category]
        sentiment = [_rule_sentiment_from_text(t) for t in text]
        priority_label = [
            rule_based_priority_label(c, u, s, sla)
            for c, u, s, sla in zip(category, urgency, sentiment, sla_days)
        ]
        # Duplicate and vary for more training samples
        text = text * 4
        category = category * 4
        sla_days = sla_days * 4
        urgency = urgency * 4
        sentiment = sentiment * 4
        priority_label = priority_label * 4
        return {
            'text': text,
            'category': category,
            'urgency': urgency,
            'sentiment': sentiment,
            'sla_days': sla_days,
            'priority_label': priority_label,
        }

    def _encode_cat(self, vals):
        arr = []
        for v in vals:
            try:
                arr.append(self.category_enc.transform([v or ''])[0])
            except Exception:
                arr.append(0)
        return np.array(arr).reshape(-1, 1)

    def _encode_urg(self, vals):
        arr = []
        for v in vals:
            try:
                arr.append(self.urgency_enc.transform([v or 'Low'])[0])
            except Exception:
                arr.append(0)
        return np.array(arr).reshape(-1, 1)

    def _encode_sent(self, vals):
        arr = []
        for v in vals:
            try:
                arr.append(self.sentiment_enc.transform([v or 'Standard'])[0])
            except Exception:
                arr.append(1)
        return np.array(arr).reshape(-1, 1)

    def _featurize(self, text, category, urgency, sentiment, sla_days):
        if self.vectorizer is None or self.model is None:
            self.load()
        t = _clean_text(text or '')
        X_tfidf = self.vectorizer.transform([t])
        cat = category or ''
        urg = urgency or _rule_urgency_from_category(category)
        sent = sentiment or _rule_sentiment_from_text(text)
        sla = float(sla_days if sla_days is not None else 15)
        X_cat = self._encode_cat([cat])
        X_urg = self._encode_urg([urg])
        X_sent = self._encode_sent([sent])
        X_sla = np.array([[sla]])
        from scipy.sparse import hstack
        X_meta = np.column_stack([X_cat, X_urg, X_sent, X_sla])
        return hstack([X_tfidf, X_meta])

    def predict(self, title=None, description=None, category=None, urgency=None, sentiment=None, sla_days=None):
        """
        Predict priority score 0-1 for a complaint.
        Can pass a complaint-like dict or individual fields.
        """
        if hasattr(title, 'title'):  # Complaint model instance
            c = title
            text = (c.title or '') + ' ' + (c.description or '')
            return self.predict(
                title=c.title,
                description=c.description,
                category=c.category,
                urgency=c.urgency,
                sentiment=c.sentiment,
                sla_days=c.sla_days,
            )
        text = (title or '') + ' ' + (description or '')
        X = self._featurize(text, category, urgency, sentiment, sla_days)
        score = self.model.predict(X)[0]
        return float(np.clip(score, 0.0, 1.0))

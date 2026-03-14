"""
CivicLens AI Engine – text-only complaint classification.
Uses TF-IDF + Logistic Regression. No image classification.
"""
import os
import re
import pickle
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split, learning_curve
from sklearn.metrics import confusion_matrix, precision_score, recall_score, f1_score, accuracy_score

CATEGORIES = [
    'potholes', 'garbage', 'open_manhole', 'road_normal',
    'streetlight_bad', 'streetlight_good'
]
MIN_DESC_LENGTH = 15
MIN_WORDS = 3

MODEL_DIR = os.path.join(os.path.dirname(__file__), 'artifacts')
os.makedirs(MODEL_DIR, exist_ok=True)
VECTORIZER_PATH = os.path.join(MODEL_DIR, 'tfidf.pkl')
MODEL_PATH = os.path.join(MODEL_DIR, 'logistic.pkl')


def _clean_text(text):
    if not text or not isinstance(text, str):
        return ''
    text = re.sub(r'[^\w\s]', ' ', text.lower())
    return ' '.join(text.split())


def _is_valid_complaint_text(text):
    cleaned = _clean_text(text)
    if len(cleaned) < MIN_DESC_LENGTH:
        return False, 'Complaint description is too short.'
    words = cleaned.split()
    if len(words) < MIN_WORDS:
        return False, 'Please provide a meaningful description.'
    return True, None


class ComplaintClassifier:
    def __init__(self):
        self.vectorizer = None
        self.model = None
        self.load()

    def load(self):
        if os.path.isfile(VECTORIZER_PATH) and os.path.isfile(MODEL_PATH):
            with open(VECTORIZER_PATH, 'rb') as f:
                self.vectorizer = pickle.load(f)
            with open(MODEL_PATH, 'rb') as f:
                self.model = pickle.load(f)
            return
        self._train_default()

    def _train_default(self):
        # Minimal in-repo dataset: complaint_text -> category
        data = [
            ("Road has many potholes and it is dangerous to drive", "potholes"),
            ("Huge pothole near the main street", "potholes"),
            ("Potholes everywhere on this road", "potholes"),
            ("Garbage piled up near the park", "garbage"),
            ("Waste not collected for days", "garbage"),
            ("Dump yard smell and garbage on street", "garbage"),
            ("Open manhole cover on the sidewalk", "open_manhole"),
            ("Manhole is open and very dangerous", "open_manhole"),
            ("Uncovered manhole near the crossing", "open_manhole"),
            ("Road condition is normal", "road_normal"),
            ("Road is fine and smooth", "road_normal"),
            ("No issues with the road", "road_normal"),
            ("Street light is not working", "streetlight_bad"),
            ("Lamp post broken and dark", "streetlight_bad"),
            ("No streetlight in the lane", "streetlight_bad"),
            ("Street lights are working well", "streetlight_good"),
            ("Good lighting on the road", "streetlight_good"),
        ]
        texts = [_clean_text(t) for t, _ in data]
        labels = [c for _, c in data]
        self.vectorizer = TfidfVectorizer(max_features=500, ngram_range=(1, 2))
        X = self.vectorizer.fit_transform(texts)
        self.model = LogisticRegression(max_iter=500)
        self.model.fit(X, labels)
        os.makedirs(MODEL_DIR, exist_ok=True)
        with open(VECTORIZER_PATH, 'wb') as f:
            pickle.dump(self.vectorizer, f)
        with open(MODEL_PATH, 'wb') as f:
            pickle.dump(self.model, f)

    def validate_and_predict(self, text):
        valid, err = _is_valid_complaint_text(text)
        if not valid:
            return {'valid': False, 'error': err}
        cleaned = _clean_text(text)
        if self.vectorizer is None or self.model is None:
            self.load()
        X = self.vectorizer.transform([cleaned])
        pred = self.model.predict(X)[0]
        proba = self.model.predict_proba(X)[0]
        conf = float(np.max(proba))
        return {
            'valid': True,
            'category': pred,
            'confidence': round(conf, 4),
        }


def evaluate_model():
    """Compute confusion matrix, precision, recall, F1, accuracy and learning curve."""
    data = []
    data_path = os.path.join(os.path.dirname(__file__), 'data', 'complaints.csv')
    if os.path.isfile(data_path):
        import csv
        with open(data_path, 'r', encoding='utf-8') as f:
            r = csv.DictReader(f)
            for row in r:
                text = row.get('complaint_text', row.get('text', ''))
                cat = row.get('category', '')
                if text and cat and cat in CATEGORIES:
                    data.append((_clean_text(text), cat))
    if not data:
        data = [
            (_clean_text("Road has many potholes"), "potholes"),
            (_clean_text("Garbage piled up"), "garbage"),
            (_clean_text("Open manhole cover"), "open_manhole"),
            (_clean_text("Road is normal"), "road_normal"),
            (_clean_text("Street light not working"), "streetlight_bad"),
            (_clean_text("Street lights working well"), "streetlight_good"),
        ] * 5
    texts, labels = zip(*data)
    vectorizer = TfidfVectorizer(max_features=500, ngram_range=(1, 2))
    X = vectorizer.fit_transform(texts)
    y = list(labels)
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.25, random_state=42)
    model = LogisticRegression(max_iter=500)
    model.fit(X_train, y_train)
    y_pred = model.predict(X_test)
    cm = confusion_matrix(y_test, y_pred, labels=CATEGORIES)
    acc = accuracy_score(y_test, y_pred)
    prec = precision_score(y_test, y_pred, average='weighted', zero_division=0)
    rec = recall_score(y_test, y_pred, average='weighted', zero_division=0)
    f1 = f1_score(y_test, y_pred, average='weighted', zero_division=0)
    train_sizes, train_scores, val_scores = learning_curve(
        model, X_train, y_train, cv=3, n_jobs=-1,
        train_sizes=np.linspace(0.1, 1.0, 5)
    )
    return {
        'confusion_matrix': cm.tolist(),
        'accuracy': float(acc),
        'precision': float(prec),
        'recall': float(rec),
        'f1_score': float(f1),
        'learning_curve': {
            'train_sizes': train_sizes.tolist(),
            'train_scores_mean': np.mean(train_scores, axis=1).tolist(),
            'val_scores_mean': np.mean(val_scores, axis=1).tolist(),
        },
    }

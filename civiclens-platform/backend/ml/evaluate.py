"""
CivicLens ML evaluation: confusion matrix, precision, recall, F1, accuracy, learning curve.
Run from backend directory: python -m ml.evaluate
"""
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from ml.classifier import evaluate_model

if __name__ == '__main__':
    result = evaluate_model()
    print('Accuracy:', result['accuracy'])
    print('Precision:', result['precision'])
    print('Recall:', result['recall'])
    print('F1-Score:', result['f1_score'])
    print('Confusion matrix (rows=true, cols=pred):', result['confusion_matrix'])
    print('Learning curve train_sizes:', result['learning_curve']['train_sizes'])
    print('Train scores (mean):', result['learning_curve']['train_scores_mean'])
    print('Validation scores (mean):', result['learning_curve']['val_scores_mean'])

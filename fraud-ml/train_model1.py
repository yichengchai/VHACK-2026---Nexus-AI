import pandas as pd
import numpy as np
from datasets import load_dataset
from xgboost import XGBClassifier
from sklearn.model_selection import train_test_split, cross_val_score
from sklearn.metrics import classification_report
import joblib
import json
import warnings
warnings.filterwarnings('ignore')

dataset = load_dataset("electricsheepafrica/nigerian-telecom-fraudulent-activity-datasets")
df = pd.DataFrame(dataset['train'])

df['isFraud'] = df['severity'].apply(lambda x: 1 if x in ['high', 'critical'] else 0)
df['detected_at'] = pd.to_datetime(df['detected_at'])
df['hour'] = df['detected_at'].dt.hour
df['day_of_week'] = df['detected_at'].dt.dayofweek
df['is_weekend'] = (df['day_of_week'] >= 5).astype(int)

def smoothed_rate(group):
    successes = group['isFraud'].sum()
    total = len(group)
    return (successes + 1) / (total + 2)

df['ip_prefix'] = df['ip_address'].apply(lambda x: '.'.join(x.split('.')[:2]) if pd.notna(x) else 'unknown')
ip_smooth = df.groupby('ip_prefix').apply(smoothed_rate).to_dict()
df['ip_risk_smooth'] = df['ip_prefix'].map(ip_smooth)

device_smooth = df.groupby('device_imei').apply(smoothed_rate).to_dict()
df['device_risk_smooth'] = df['device_imei'].map(device_smooth)

location_smooth = df.groupby('location').apply(smoothed_rate).to_dict()
df['location_risk_smooth'] = df['location'].map(location_smooth)

df['ip_usage_freq'] = df.groupby('ip_prefix')['fraud_id'].transform('count')
df['device_usage_freq'] = df.groupby('device_imei')['fraud_id'].transform('count')

features = ['financial_loss_ngn', 'ip_risk_smooth', 'device_risk_smooth', 'location_risk_smooth', 
            'ip_usage_freq', 'hour', 'is_weekend']
X = df[features]
y = df['isFraud']

cv_scores = cross_val_score(XGBClassifier(random_state=42), X, y, cv=5, scoring='accuracy')
features_no_device = [f for f in features if f != 'device_risk_smooth']
X_no_device = df[features_no_device]
cv_scores_no_device = cross_val_score(XGBClassifier(random_state=42), X_no_device, y, cv=5, scoring='accuracy')

def calculate_risk_score(row):
    score = 0
    breakdown = {}
    
    device_score = row['device_risk_smooth'] * 60
    score += device_score
    breakdown['device'] = round(device_score, 1)
    
    ip_score = row['ip_risk_smooth'] * 20
    score += ip_score
    breakdown['network'] = round(ip_score, 1)
    
    loc_score = row['location_risk_smooth'] * 10
    score += loc_score
    breakdown['location'] = round(loc_score, 1)
    
    amount_norm = min(row['financial_loss_ngn'] / 500000, 1.0)
    amount_score = amount_norm * 8
    score += amount_score
    breakdown['amount'] = round(amount_score, 1)
    
    behavior_score = 0
    if row['ip_usage_freq'] > 5:
        behavior_score += 1
    if row['hour'] < 6 or row['hour'] > 22:
        behavior_score += 0.5
    if row['is_weekend'] == 1:
        behavior_score += 0.5
    score += behavior_score
    breakdown['behavior'] = round(behavior_score, 1)
    
    final_score = min(100, max(0, score))
    
    if final_score >= 50:
        decision = "BLOCK"
    elif final_score >= 35:
        decision = "FLAG"
    else:
        decision = "APPROVE"
    
    return {
        'total_score': round(final_score, 1),
        'breakdown': breakdown,
        'decision': decision
    }

risk_results = df.apply(calculate_risk_score, axis=1, result_type='expand')
df['risk_score'] = risk_results['total_score']
df['risk_decision'] = risk_results['decision']
df['risk_breakdown'] = risk_results['breakdown']

X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

model = XGBClassifier(n_estimators=100, max_depth=3, random_state=42)
model.fit(X_train, y_train)

y_pred = model.predict(X_test)

X_train_no = X_train[features_no_device]
X_test_no = X_test[features_no_device]

model_fallback = XGBClassifier(n_estimators=100, max_depth=3, random_state=42)
model_fallback.fit(X_train_no, y_train)

y_pred_fb = model_fallback.predict(X_test_no)

risk_config = {
    'weights': {
        'device': 60,
        'network': 20,
        'location': 10,
        'amount': 8,
        'behavior': 2
    },
    'thresholds': {
        'BLOCK': 50,
        'FLAG': 35,
        'APPROVE': 0
    },
    'features': features,
    'features_no_device': features_no_device
}

with open('risk_config.json', 'w') as f:
    json.dump(risk_config, f, indent=2)

joblib.dump(model, 'xgb_model.pkl')
joblib.dump(model_fallback, 'xgb_model_fallback.pkl')

with open('features.txt', 'w') as f:
    for feat in features:
        f.write(f"{feat}\n")
with open('features_fallback.txt', 'w') as f:
    for feat in features_no_device:
        f.write(f"{feat}\n")
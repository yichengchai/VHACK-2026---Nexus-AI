from fastapi import FastAPI, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import create_engine, Column, Integer, String, Float, DateTime, func, Boolean
from sqlalchemy.orm import sessionmaker, Session, declarative_base
import datetime as dt
import math
import numpy as np
import joblib
import os
import uuid
import json

# =========================
# Config & Model Loading
# =========================
MODEL_PATH = "ml_models/xgb_model.pkl"
MODEL_FALLBACK_PATH = "ml_models/xgb_model_fallback.pkl"
FEATURES_PATH = "ml_models/features.txt"
FEATURES_FB_PATH = "ml_models/features_fallback.txt"
CONFIG_PATH = "ml_models/risk_config.json"

model = joblib.load(MODEL_PATH) if os.path.exists(MODEL_PATH) else None
model_fallback = joblib.load(MODEL_FALLBACK_PATH) if os.path.exists(MODEL_FALLBACK_PATH) else None

if os.path.exists(FEATURES_PATH):
    with open(FEATURES_PATH, 'r') as f:
        features = [line.strip() for line in f]
else:
    features = []

if os.path.exists(FEATURES_FB_PATH):
    with open(FEATURES_FB_PATH, 'r') as f:
        features_fb = [line.strip() for line in f]
else:
    features_fb = []

if os.path.exists(CONFIG_PATH):
    with open(CONFIG_PATH, 'r') as f:
        risk_config = json.load(f)
else:
    risk_config = {'weights': {}, 'thresholds': {'BLOCK': 50, 'FLAG': 35, 'APPROVE': 0}}

DATABASE_URL = "sqlite:///./hackathon.db"
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

MYT_OFFSET_HOURS = 8  # UTC+8 for Malaysia
BLOCK_THRESHOLD = 76
OTP_THRESHOLD = 41

# =========================
# DB Models
# =========================
class UserProfile(Base):
    __tablename__ = "user_profiles"
    user_id = Column(String, primary_key=True, index=True)
    password = Column(String)  # NOTE: store hashed in production
    custom_limit = Column(Float)
    balance = Column(Float)
    home_lat = Column(Float)
    home_lon = Column(Float)
    last_ip = Column(String, default=None)

class TransactionRecord(Base):
    __tablename__ = "transactions"
    id = Column(Integer, primary_key=True, index=True)
    sender_id = Column(String, index=True)
    receiver_id = Column(String, index=True)
    amount = Column(Float)
    timestamp = Column(DateTime, default=dt.datetime.utcnow)

class PendingTransaction(Base):
    __tablename__ = "pending_transactions"
    id = Column(Integer, primary_key=True, index=True)
    otp_token = Column(String, unique=True, index=True)
    sender_id = Column(String, index=True)
    receiver_id = Column(String, index=True)
    amount = Column(Float)
    created_at = Column(DateTime, default=dt.datetime.utcnow)
    expires_at = Column(DateTime, index=True)
    otp_code = Column(String)  # demo only; use out-of-band delivery in production
    consumed = Column(Boolean, default=False)

Base.metadata.create_all(bind=engine)

# =========================
# Utilities
# =========================
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def get_distance(lat1, lon1, lat2, lon2):
    R = 6371.0
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = (
        math.sin(dlat / 2) ** 2
        + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon / 2) ** 2
    )
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return R * c

def now_utc():
    return dt.datetime.utcnow()

def now_myt():
    return now_utc() + dt.timedelta(hours=MYT_OFFSET_HOURS)

def myt_day_window_as_utc():
    n_myt = now_myt()
    start_myt = n_myt.replace(hour=0, minute=0, second=0, microsecond=0)
    end_myt = start_myt + dt.timedelta(days=1)
    start_utc = start_myt - dt.timedelta(hours=MYT_OFFSET_HOURS)
    end_utc = end_myt - dt.timedelta(hours=MYT_OFFSET_HOURS)
    return start_utc, end_utc

def get_client_ip(request: Request) -> str:
    xff = request.headers.get("x-forwarded-for", "")
    if xff:
        return xff.split(",")[0].strip()
    return request.client.host

# =========================
# Schemas (Pydantic)
# =========================
class InitUserIn(BaseModel):
    user_id: str
    password: str
    custom_limit: float
    balance: float
    home_lat: float
    home_lon: float

class AnalyzeIn(BaseModel):
    sender_id: str
    receiver_id: str
    amount: float = Field(gt=0)
    input_password: str
    current_lat: float
    current_lon: float
    # Optional test overrides (remove in prod)
    override_hour: int | None = None
    force_large_amount_rule: bool = False
    ip_risk: float | None = None
    device_risk: float | None = None
    location_risk: float | None = None
    ip_usage_freq: int | None = None

class AnalyzeOut(BaseModel):
    action: str
    risk_score: int
    ml_prediction: int
    reasons: list[str]
    audit_info: dict
    otp_token: str | None = None

class ConfirmOtpIn(BaseModel):
    otp_token: str
    otp_code: str

class BasicMsg(BaseModel):
    message: str

# =========================
# App
# =========================

from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="V-HACK 2026 Hybrid Fraud Detection Engine (API)")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_origin_regex=".*",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["*"],
    max_age=3600,
)

@app.get("/api/v1/health")
def health():
    return {"status": "ok", "model_loaded": bool(model)}

@app.post("/api/v1/init-user", response_model=BasicMsg)
def init_user(payload: InitUserIn, db: Session = Depends(get_db)):
    user = UserProfile(
        user_id=payload.user_id,
        password=payload.password,  # TODO: hash in prod
        custom_limit=payload.custom_limit,
        balance=payload.balance,
        home_lat=payload.home_lat,
        home_lon=payload.home_lon,
    )
    db.merge(user)
    db.commit()
    return {"message": f"User {payload.user_id} created"}

@app.post("/api/v1/analyze", response_model=AnalyzeOut)
def analyze_transaction(payload: AnalyzeIn, request: Request, db: Session = Depends(get_db)):
    client_ip = get_client_ip(request)

    sender = db.query(UserProfile).filter(UserProfile.user_id == payload.sender_id).first()
    receiver = db.query(UserProfile).filter(UserProfile.user_id == payload.receiver_id).first()
    if not sender or not receiver:
        raise HTTPException(status_code=404, detail="User not found")

    # Password check
    if payload.input_password != sender.password:
        return AnalyzeOut(
            action="REJECT",
            risk_score=0,
            ml_prediction=0,
            reasons=["Incorrect password"],
            audit_info={"ip": client_ip},
            otp_token=None
        )

    risk_score = 0
    reasons: list[str] = []

    # Daily window (MYT) applied to UTC timestamps
    start_utc, end_utc = myt_day_window_as_utc()
    today_spent = db.query(func.coalesce(func.sum(TransactionRecord.amount), 0.0)).filter(
        TransactionRecord.sender_id == payload.sender_id,
        TransactionRecord.timestamp >= start_utc,
        TransactionRecord.timestamp < end_utc
    ).scalar() or 0.0

    # Rule 1: Daily Limit
    if today_spent + payload.amount > sender.custom_limit:
        risk_score += 30
        reasons.append("Daily limit exceeded")

    # Rule 2: Location
    distance = get_distance(payload.current_lat, payload.current_lon, sender.home_lat, sender.home_lon)
    if distance > 100:
        risk_score += 40
        reasons.append("Unusual location")

    # Rule 3: Network change
    if sender.last_ip and sender.last_ip != client_ip:
        risk_score += 20
        reasons.append("New network detected")

    # Rule 4: Risk time (MYT 01:00–04:00)
    hour = payload.override_hour if payload.override_hour is not None else (now_myt().hour)
    if 1 <= hour <= 4:
        risk_score += 30
        reasons.append("High risk time")

    # Optional: Easy test rule to force block in demos
    if payload.force_large_amount_rule and payload.amount >= 50000:
        risk_score += 50
        reasons.append("Very large amount")

    # ML Section
    ml_prediction = 0
    ml_risk_score = 0

    if model is not None and model_fallback is not None:
        try:
            current_hour = payload.override_hour if payload.override_hour is not None else (now_myt().hour)
            is_weekend = 1 if now_myt().weekday() >= 5 else 0
            
            is_new_device = payload.device_risk is None or payload.device_risk == 0.5
            
            if is_new_device:
                features_array = np.array([[
                    payload.amount,
                    payload.ip_risk if payload.ip_risk is not None else 0.5,
                    payload.location_risk if payload.location_risk is not None else 0.5,
                    payload.ip_usage_freq if payload.ip_usage_freq is not None else 1,
                    current_hour,
                    is_weekend
                ]])
                proba = model_fallback.predict_proba(features_array)[0][1]
                reasons.append("New device - using fallback model")
            else:
                features_array = np.array([[
                    payload.amount,
                    payload.ip_risk,
                    payload.device_risk,
                    payload.location_risk,
                    payload.ip_usage_freq if payload.ip_usage_freq is not None else 1,
                    current_hour,
                    is_weekend
                ]])
                proba = model.predict_proba(features_array)[0][1]
            
            ml_prediction = 1 if proba > 0.5 else 0
            ml_risk_score = int(proba * 100)

            if 'weights' in risk_config:
                weights = risk_config['weights']
                device_score = (payload.device_risk if payload.device_risk is not None else 0.5) * weights.get('device', 60)
                ip_score = (payload.ip_risk if payload.ip_risk is not None else 0.5) * weights.get('network', 20)
                location_score = (payload.location_risk if payload.location_risk is not None else 0.5) * weights.get('location', 10)
                amount_score = min(payload.amount / 500000, 1.0) * weights.get('amount', 8)
                
                if ml_prediction == 1:
                    reasons.append(f"ML model triggered (confidence: {proba:.2f})")
                    reasons.append(f"Risk breakdown: Device={int(device_score)}, IP={int(ip_score)}, Location={int(location_score)}, Amount={int(amount_score)}")
            
        except Exception as e:
            ml_prediction = 0
            ml_risk_score = 0
            reasons.append(f"ML prediction unavailable: {str(e)}")
    
    if ml_risk_score > 0:
        risk_score += ml_risk_score
        reasons.append(f"ML risk score: {ml_risk_score}/100")

    # Decision
    block_threshold = risk_config.get('thresholds', {}).get('BLOCK', 50)
    flag_threshold = risk_config.get('thresholds', {}).get('FLAG', 35)
    
    if risk_score >= block_threshold:
        action = "BLOCK_TRANSACTION"
    elif risk_score >= flag_threshold:
        action = "REQUIRE_OTP"
    else:
        action = "ALLOW"

    # Apply effect
    otp_token = None
    if action == "ALLOW":
        # Move funds and record
        if sender.balance < payload.amount:
            # You may choose to auto-block or require OTP if insufficient
            risk_score += 10
            reasons.append("Insufficient funds")
            action = "BLOCK_TRANSACTION"
        else:
            sender.balance -= payload.amount
            # (Optional) credit receiver
            receiver.balance = (receiver.balance or 0) + payload.amount
            db.add(TransactionRecord(sender_id=payload.sender_id, receiver_id=payload.receiver_id, amount=payload.amount))

    elif action == "REQUIRE_OTP":
        # Do not move funds; create pending tx with a short-lived OTP
        otp_token = str(uuid.uuid4())
        otp_code = "123456"  # DEMO ONLY
        expires_at = now_utc() + dt.timedelta(minutes=5)

        pending = PendingTransaction(
            otp_token=otp_token,
            sender_id=payload.sender_id,
            receiver_id=payload.receiver_id,
            amount=payload.amount,
            otp_code=otp_code,
            expires_at=expires_at,
        )
        db.add(pending)
        reasons.append("OTP required - funds not moved until verification")

    # Update last IP and commit
    sender.last_ip = client_ip
    db.commit()

    return AnalyzeOut(
        action=action,
        risk_score=int(risk_score),
        ml_prediction=int(ml_prediction),
        reasons=reasons,
        audit_info={
            "distance_km": round(distance, 2),
            "hour": hour,
            "today_spent": float(today_spent + (payload.amount if action == "ALLOW" else 0)),
            "ip": client_ip
        },
        otp_token=otp_token
    )

@app.post("/api/v1/confirm-otp")
def confirm_otp(payload: ConfirmOtpIn, db: Session = Depends(get_db)):
    p = db.query(PendingTransaction).filter(
        PendingTransaction.otp_token == payload.otp_token
    ).first()
    if not p:
        raise HTTPException(status_code=404, detail="Invalid OTP token")
    if p.consumed:
        raise HTTPException(status_code=400, detail="OTP already used or transaction completed")
    if now_utc() > p.expires_at:
        raise HTTPException(status_code=400, detail="OTP expired")
    if payload.otp_code != p.otp_code:
        raise HTTPException(status_code=400, detail="Incorrect OTP")

    sender = db.query(UserProfile).filter(UserProfile.user_id == p.sender_id).first()
    receiver = db.query(UserProfile).filter(UserProfile.user_id == p.receiver_id).first()
    if not sender or not receiver:
        raise HTTPException(status_code=404, detail="User not found")

    if sender.balance < p.amount:
        raise HTTPException(status_code=400, detail="Insufficient funds at confirmation time")

    # Move funds & record
    sender.balance -= p.amount
    receiver.balance = (receiver.balance or 0) + p.amount
    db.add(TransactionRecord(sender_id=p.sender_id, receiver_id=p.receiver_id, amount=p.amount))

    p.consumed = True
    db.commit()
    return {"status": "CONFIRMED", "message": "Transaction executed"}
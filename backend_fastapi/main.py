from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import Optional
import sqlite3
from ml.prediction import predict_patient_adherence

app = FastAPI(title="MediTrack AI FastAPI Service", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class PredictionInput(BaseModel):
    Age_Group: str = "65+"
    Patient_Type: str = "Elderly"
    Medication_Frequency: int = Field(ge=1, le=6)
    Number_of_Medications: int = Field(ge=1, le=20)
    Previous_Missed_Doses: int = Field(ge=0)
    Previous_Late_Doses: int = Field(ge=0)
    Historical_Adherence: float = Field(ge=0, le=100)
    Reminder_Response_Time: int = Field(ge=0)
    Refill_History: str = "On Time"
    Days_Since_Last_Appointment: int = Field(ge=0)
    Forgetfulness: str = "Occasional"
    Socioeconomic_Factor: str = "Medium"
    Therapy_Complexity: str = "Moderate"
    Condition_Factor: str = "Chronic Multiple"
    Health_System_Factor: str = "Good Support"


@app.get("/health")
def health():
    return {"status": "ok", "service": "MediTrack AI FastAPI"}


@app.post("/predict")
def predict(payload: PredictionInput):
    try:
        return predict_patient_adherence(payload.model_dump())
    except FileNotFoundError as exc:
        raise HTTPException(status_code=503, detail=str(exc))

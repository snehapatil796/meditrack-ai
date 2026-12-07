import os
import joblib
import pandas as pd

MODEL_PATH = os.path.join("ml", "saved_models", "random_forest.joblib")


def predict_patient_adherence(features: dict) -> dict:
    model = joblib.load(MODEL_PATH)
    df = pd.DataFrame([features])
    pred_class = model.predict(df)[0]
    probs = model.predict_proba(df)[0]
    classes = list(model.classes_)
    prob_map = {c: round(float(p), 4) for c, p in zip(classes, probs)}

    risk = "Low" if pred_class == "GOOD" else "Moderate" if pred_class == "MODERATE" else "High"
    return {
        "predicted_class": pred_class,
        "risk_level": risk,
        "probabilities": prob_map,
    }

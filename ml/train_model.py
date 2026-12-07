import os
import joblib
import pandas as pd
import numpy as np
import matplotlib.pyplot as plt
import seaborn as sns
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import OrdinalEncoder
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline
from sklearn.impute import SimpleImputer
from sklearn.tree import DecisionTreeClassifier
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    confusion_matrix,
    classification_report,
)

DATASET_PATH = os.path.join("ml", "dataset", "meditrack_adherence_synthetic.csv")
MODEL_DIR = os.path.join("ml", "saved_models")


def train_and_evaluate():
    df = pd.read_csv(DATASET_PATH)

    feature_cols = [
        "Age_Group",
        "Patient_Type",
        "Medication_Frequency",
        "Number_of_Medications",
        "Previous_Missed_Doses",
        "Previous_Late_Doses",
        "Historical_Adherence",
        "Reminder_Response_Time",
        "Refill_History",
        "Days_Since_Last_Appointment",
        "Forgetfulness",
        "Socioeconomic_Factor",
        "Therapy_Complexity",
        "Condition_Factor",
        "Health_System_Factor",
    ]
    categorical_cols = [
        "Age_Group",
        "Patient_Type",
        "Refill_History",
        "Forgetfulness",
        "Socioeconomic_Factor",
        "Therapy_Complexity",
        "Condition_Factor",
        "Health_System_Factor",
    ]
    numeric_cols = [c for c in feature_cols if c not in categorical_cols]

    X = df[feature_cols]
    y = df["Adherence_Class"]

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    preprocessor = ColumnTransformer(
        transformers=[
            ("num", SimpleImputer(strategy="median"), numeric_cols),
            (
                "cat",
                Pipeline(
                    steps=[
                        ("imputer", SimpleImputer(strategy="most_frequent")),
                        ("encoder", OrdinalEncoder(handle_unknown="use_encoded_value", unknown_value=-1)),
                    ]
                ),
                categorical_cols,
            ),
        ]
    )

    dt_pipeline = Pipeline(
        steps=[
            ("prep", preprocessor),
            ("clf", DecisionTreeClassifier(max_depth=6, min_samples_split=8, random_state=42)),
        ]
    )

    rf_pipeline = Pipeline(
        steps=[
            ("prep", preprocessor),
            ("clf", RandomForestClassifier(n_estimators=100, max_depth=8, random_state=42)),
        ]
    )

    dt_pipeline.fit(X_train, y_train)
    rf_pipeline.fit(X_train, y_train)

    os.makedirs(MODEL_DIR, exist_ok=True)
    joblib.dump(dt_pipeline, os.path.join(MODEL_DIR, "decision_tree.joblib"))
    joblib.dump(rf_pipeline, os.path.join(MODEL_DIR, "random_forest.joblib"))

    labels = ["GOOD", "MODERATE", "POOR"]
    for name, model in [("Decision Tree", dt_pipeline), ("Random Forest", rf_pipeline)]:
        preds = model.predict(X_test)
        acc = accuracy_score(y_test, preds)
        prec = precision_score(y_test, preds, average="weighted", zero_division=0)
        rec = recall_score(y_test, preds, average="weighted", zero_division=0)
        f1 = f1_score(y_test, preds, average="weighted", zero_division=0)
        cm = confusion_matrix(y_test, preds, labels=labels)
        print(f"\n=== {name} Evaluation ===")
        print(f"Accuracy: {acc:.4f} | Precision: {prec:.4f} | Recall: {rec:.4f} | F1: {f1:.4f}")
        print(classification_report(y_test, preds, labels=labels, zero_division=0))

        plt.figure(figsize=(5, 4))
        sns.heatmap(cm, annot=True, fmt="d", cmap="Blues", xticklabels=labels, yticklabels=labels)
        plt.title(f"{name} Confusion Matrix")
        plt.xlabel("Predicted")
        plt.ylabel("Actual")
        plt.tight_layout()
        plt.savefig(os.path.join(MODEL_DIR, f"{name.lower().replace(' ', '_')}_cm.png"))
        plt.close()


if __name__ == "__main__":
    train_and_evaluate()

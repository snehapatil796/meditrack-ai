# Installation & Local Execution Guide

## 1. Web Application (Node.js + Express + React + SQLite + Live ML Engine)
```bash
npm install
npm run dev
```
Open `http://localhost:3000`. On startup, SQLite (`data/meditrack.db`) is automatically initialized with sample clinical accounts and 30-day dose logs, and the ML engine trains both Decision Tree and Random Forest classifiers on `ml/dataset/meditrack_adherence_synthetic.csv`.

## 2. Optional Prescription Scanner (OCR)
Set `GEMINI_API_KEY` in your environment secrets to enable Prescription Image OCR (`POST /api/prescriptions/scan`).

## 3. Standalone Python FastAPI & Scikit-Learn Pipeline
```bash
pip install -r backend_fastapi/requirements.txt
python ml/train_model.py
uvicorn backend_fastapi.main:app --reload --port 8000
```

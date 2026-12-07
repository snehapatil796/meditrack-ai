# MediTrack AI REST API Reference

## Authentication
- `POST /api/auth/register` — Register patient, caregiver, or admin account
- `POST /api/auth/login` — Authenticate and issue Bearer token
- `POST /api/auth/forgot-password` — Generate 6-digit password reset code
- `POST /api/auth/reset-password` — Complete password reset
- `GET /api/auth/profile` & `PUT /api/auth/profile` — Read/update user and patient clinical profile

## Medications & Refills
- `GET /api/medications` — List medications for accessible patient
- `POST /api/medications` — Create medication from authorised prescription
- `PUT /api/medications/:id` — Update medication
- `DELETE /api/medications/:id` — Remove medication
- `POST /api/medications/:id/refill` — Log medication refill
- `POST /api/prescriptions/scan` — OCR prescription image extraction (requires verification)

## Scheduler & Dose Logging
- `GET /api/schedule?days=1|7|30` — Fetch schedules and dose logs
- `POST /api/doses/confirm` — Log intake (`Taken on time`, `Taken late`, `Missed`) and decrement stock

## ML Prediction & Analytics
- `GET /api/ml/metrics` — Return Decision Tree & Random Forest test metrics & confusion matrix
- `POST /api/ml/predict` — Run live 15-feature prediction with explainable factors
- `POST /api/ml/retrain` — Admin-only model retrain on synthetic dataset
- `GET /api/analytics/patient` — 7/30/90-day trends, White-Coat detection, personalized reminder insight
- `GET /api/reports/export-csv` — Download patient dose history CSV

## Caregiver, Reminders, IoT & Admin
- `GET /api/notifications`, `POST /api/notifications/trigger`, `PUT /api/notifications/:id/read`
- `GET /api/caregiver/patients`, `POST /api/caregiver/connect`
- `GET /api/iot/events`, `POST /api/iot/event`
- `GET /api/admin/overview`, `PUT /api/admin/users/:id/role`

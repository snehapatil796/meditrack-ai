# MediTrack AI System Architecture

```
PATIENT / CAREGIVER / ADMIN
        |
        v
REACT + TAILWIND + RECHARTS WEB APP (Port 3000)
        |
        v
EXPRESS REST API / FASTAPI SERVICE (Bearer Auth + RBAC)
        |
        +---> SQLITE DATABASE (12 Normalized Tables)
        |
        +---> ML PREDICTION ENGINE (Decision Tree & Random Forest)
        |       └── 15 Features -> GOOD (>=80%) | MODERATE (60-79%) | POOR (<60%)
        |
        +---> SMART REMINDER ENGINE (Level 1 -> Level 2 -> Level 3 Caregiver Alert)
        |
        +---> GEMINI VISION OCR (Draft Prescription Extraction + Manual Verification)
        |
        +---> IOT SMART DISPENSER (ESP32 / Arduino Simulation & Telemetry)
```

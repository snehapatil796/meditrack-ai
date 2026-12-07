# MediTrack AI — Medication Adherence Prediction & Smart Reminder System

An AI/ML-powered healthcare platform built for patients (including elderly users and dependent children), caregivers, and healthcare professionals.

## Core Capabilities
- **Role-Based Authentication**: Patient, Caregiver, and Admin workspaces with scrypt-salted password hashing and HMAC Bearer sessions.
- **Medication & Refill Management**: Authorised prescription entry, search/filtering, low-stock & expiry warnings, and Gemini Vision OCR prescription scanning (with mandatory user review before saving).
- **Smart Medication Scheduler**: Daily, weekly, and monthly calendars comparing scheduled time vs. actual confirmation time (Taken on time, Taken late, Missed, Upcoming).
- **Machine Learning Prediction Engine**: Baseline Decision Tree Classifier and Random Forest Classifier trained on 15 clinical & behavioral attributes across a 600-row synthetic CSV dataset (`ml/dataset/meditrack_adherence_synthetic.csv`), complete with Confusion Matrix, Precision, Recall, F1-Score, Feature Importances, and Explainable AI risk breakdowns.
- **3-Level Smart Reminder Engine**: Escalating audio chimes, Speech Synthesis voice prompts, browser notifications, haptic feedback, and caregiver alerts.
- **Unique Analytics**: 7/30/90-day Adherence Trend Analyser, White-Coat Adherence Detection around clinic appointments, Personalized Reminder Timing Intelligence, and CSV/PDF reports.
- **Elderly Accessibility Mode**: High-contrast borders, enlarged typography/buttons, and spoken reminders.
- **ESP32 / Arduino Smart Dispenser Simulator**: Interactive hardware sequence distinguishing dispensed, sensor-detected, and user-confirmed events.

## Sample Demo Accounts
- **Patient**: `patient@meditrack.ai` / `Patient@123`
- **Caregiver**: `caregiver@meditrack.ai` / `Caregiver@123`
- **Admin / Clinician**: `admin@meditrack.ai` / `Admin@123`

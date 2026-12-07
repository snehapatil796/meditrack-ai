export type UserRole = "patient" | "caregiver" | "admin";

export type AdherenceClass = "GOOD" | "MODERATE" | "POOR";

export type DoseStatus = "Taken on time" | "Taken late" | "Missed" | "Upcoming";

export interface AuthUser {
  userId: number;
  name: string;
  email: string;
  role: UserRole;
  phone?: string;
  patientId?: number | null;
}

export interface PatientProfile {
  patient_id: number;
  user_id: number;
  name?: string;
  email?: string;
  phone?: string;
  age_group: string;
  patient_type: string;
  caregiver_id: number | null;
  days_since_last_appointment: number;
  socioeconomic_factor: string;
  condition_factor: string;
  health_system_factor: string;
  forgetfulness: string;
  next_appointment_date: string | null;
}

export interface Medication {
  medication_id: number;
  patient_id: number;
  medicine_name: string;
  category: string;
  prescribed_dosage: string;
  frequency: string;
  schedule_slots: string;
  start_date: string;
  end_date: string;
  prescribed_time: string;
  remaining_quantity: number;
  daily_units: number;
  refill_reminder_date: string;
  expiry_date: string;
  instructions: string;
  created_at: string;
}

export interface ScheduleItem {
  schedule_id: number;
  medication_id: number;
  patient_id: number;
  scheduled_time: string;
  schedule_date: string;
  status: DoseStatus;
  medicine_name: string;
  prescribed_dosage: string;
  category: string;
  instructions: string;
  remaining_quantity: number;
}

export interface DoseLog {
  log_id: number;
  patient_id: number;
  medication_id: number;
  schedule_id: number | null;
  scheduled_time: string;
  actual_time: string | null;
  dose_status: Exclude<DoseStatus, "Upcoming">;
  reminder_response_time: number;
  notes: string;
  logged_at: string;
  medicine_name: string;
  prescribed_dosage: string;
  category: string;
}

export interface MLFeatures {
  ageGroup: string;
  patientType: string;
  medicationFrequency: number;
  numberOfMedications: number;
  previousMissedDoses: number;
  previousLateDoses: number;
  historicalAdherence: number;
  reminderResponseTime: number;
  refillHistory: string;
  daysSinceLastAppointment: number;
  forgetfulness: string;
  socioeconomicFactor: string;
  therapyComplexity: string;
  conditionFactor: string;
  healthSystemFactor: string;
}

export interface PredictionResult {
  predictedClass: AdherenceClass;
  riskLevel: "Low" | "Moderate" | "High";
  confidence: number;
  classProbabilities: Record<AdherenceClass, number>;
  modelUsed: "Decision Tree" | "Random Forest";
  decisionTreeClass: AdherenceClass;
  randomForestClass: AdherenceClass;
  importantFactors: string[];
  decisionPath: string[];
  suggestedAction: string;
}

export interface ModelEvaluation {
  accuracy: number;
  precisionWeighted: number;
  recallWeighted: number;
  f1Weighted: number;
  confusionMatrix: number[][];
  labels: AdherenceClass[];
  perClass: Record<
    AdherenceClass,
    { precision: number; recall: number; f1Score: number; support: number }
  >;
  featureImportances: { feature: string; importance: number }[];
}

export interface PatientAnalytics {
  patientId: number;
  stats: {
    totalLogs: number;
    onTimeCount: number;
    lateCount: number;
    missedCount: number;
    adherencePercentage: number;
    avgResponseTime: number;
    activeMedsCount: number;
  };
  features: MLFeatures;
  prediction: PredictionResult;
  dailyTrends: {
    date: string;
    onTime: number;
    late: number;
    missed: number;
    total: number;
    adherenceRate: number;
  }[];
  windowTrends: {
    days7: number;
    days30: number;
    days90: number;
  };
  periodRisk: {
    period: string;
    total: number;
    riskRate: number;
    avgDelayMinutes: number;
  }[];
  personalizedSuggestion: string;
  whiteCoatDetection: {
    lastAppointmentDate: string;
    nextAppointmentDate: string | null;
    aroundAppointmentRate: number;
    baselineRate: number;
    delta: number;
    detected: boolean;
    summary: string;
  };
}

export interface NotificationItem {
  notification_id: number;
  patient_id: number;
  caregiver_id: number | null;
  notification_type: string;
  level: number;
  notification_message: string;
  notification_status: "Unread" | "Read" | "Acknowledged";
  created_at: string;
  patient_name: string;
}

export interface IoTEvent {
  event_id: number;
  patient_id: number;
  medication_id: number | null;
  event_type: string;
  sensor_state: string;
  led_state: string;
  lcd_message: string;
  created_at: string;
}

export interface CaregiverPatientSummary {
  patient_id: number;
  user_id: number;
  name: string;
  email: string;
  phone: string;
  age_group: string;
  patient_type: string;
  days_since_last_appointment: number;
  stats: PatientAnalytics["stats"];
  prediction: PredictionResult;
}

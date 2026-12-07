import "dotenv/config";
import crypto from "crypto";
import path from "path";
import express from "express";
import { createServer as createViteServer } from "vite";
import { db, initializeDatabase } from "./server/db.ts";
import {
  AuthenticatedRequest,
  hashPassword,
  requireAuth,
  requireRole,
  signToken,
  UserRole,
  verifyPassword,
} from "./server/auth.ts";
import {
  getTrainedModels,
  MLFeatures,
  predictAdherence,
  trainAndSaveModels,
} from "./server/ml.ts";
import {
  extractPrescriptionFromImage,
  GeminiOcrError,
} from "./server/gemini.ts";

initializeDatabase();
getTrainedModels();

const app = express();
app.use(express.json({ limit: "10mb" }));

function logAudit(userId: number | null, action: string, details: string): void {
  db.prepare("INSERT INTO audit_logs (user_id, action, details) VALUES (?, ?, ?)").run(
    userId,
    action,
    details
  );
}

function getPatientByUserId(userId: number) {
  return db
    .prepare(
      `SELECT p.*, u.name, u.email, u.phone
       FROM patients p
       JOIN users u ON u.user_id = p.user_id
       WHERE p.user_id = ?`
    )
    .get(userId) as Record<string, unknown> | undefined;
}

function canAccessPatient(
  user: AuthenticatedRequest["user"],
  patientId: number
): boolean {
  if (!user) return false;
  if (user.role === "admin") return true;
  if (user.role === "patient") {
    const p = db
      .prepare("SELECT patient_id FROM patients WHERE patient_id = ? AND user_id = ?")
      .get(patientId, user.userId);
    return Boolean(p);
  }
  if (user.role === "caregiver") {
    const assignment = db
      .prepare(
        "SELECT assignment_id FROM caregiver_assignments WHERE patient_id = ? AND caregiver_id = ? AND permission_status = 'Active'"
      )
      .get(patientId, user.userId);
    return Boolean(assignment);
  }
  return false;
}

function resolveTargetPatientId(
  req: AuthenticatedRequest,
  explicitPatientId?: number
): number | null {
  if (!req.user) return null;
  if (req.user.role === "patient") {
    const p = db
      .prepare("SELECT patient_id FROM patients WHERE user_id = ?")
      .get(req.user.userId) as { patient_id: number } | undefined;
    return p?.patient_id ?? null;
  }
  if (explicitPatientId && canAccessPatient(req.user, explicitPatientId)) {
    return explicitPatientId;
  }
  if (req.user.role === "caregiver") {
    const first = db
      .prepare(
        "SELECT patient_id FROM caregiver_assignments WHERE caregiver_id = ? AND permission_status = 'Active' ORDER BY patient_id ASC LIMIT 1"
      )
      .get(req.user.userId) as { patient_id: number } | undefined;
    return first?.patient_id ?? null;
  }
  if (req.user.role === "admin") {
    const first = db
      .prepare("SELECT patient_id FROM patients ORDER BY patient_id ASC LIMIT 1")
      .get() as { patient_id: number } | undefined;
    return first?.patient_id ?? null;
  }
  return null;
}

function buildPatientFeatures(patientId: number): {
  features: MLFeatures;
  stats: {
    totalLogs: number;
    onTimeCount: number;
    lateCount: number;
    missedCount: number;
    adherencePercentage: number;
    avgResponseTime: number;
    activeMedsCount: number;
  };
} {
  const patient = db
    .prepare("SELECT * FROM patients WHERE patient_id = ?")
    .get(patientId) as Record<string, unknown>;
  const meds = db
    .prepare("SELECT * FROM medications WHERE patient_id = ?")
    .all(patientId) as Record<string, unknown>[];
  const logs = db
    .prepare("SELECT * FROM dose_logs WHERE patient_id = ? ORDER BY logged_at DESC")
    .all(patientId) as Record<string, unknown>[];

  const onTimeCount = logs.filter((l) => l.dose_status === "Taken on time").length;
  const lateCount = logs.filter((l) => l.dose_status === "Taken late").length;
  const missedCount = logs.filter((l) => l.dose_status === "Missed").length;
  const totalLogs = logs.length;

  const adherencePercentage =
    totalLogs > 0
      ? Number((((onTimeCount + lateCount * 0.65) / totalLogs) * 100).toFixed(1))
      : 85;

  const responseTimes = logs
    .filter((l) => l.dose_status !== "Missed")
    .map((l) => Number(l.reminder_response_time) || 0);
  const avgResponseTime =
    responseTimes.length > 0
      ? Math.round(responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length)
      : 10;

  const maxFreq = meds.reduce((acc, m) => {
    const freq = String(m.frequency || "");
    const f = freq.includes("Three")
      ? 3
      : freq.includes("Twice")
      ? 2
      : freq.includes("Four")
      ? 4
      : 1;
    return Math.max(acc, f);
  }, 1);

  const lowStockCount = meds.filter((m) => Number(m.remaining_quantity) <= 7).length;
  const refillHistory =
    lowStockCount >= 2
      ? "Frequently Late"
      : lowStockCount === 1
      ? "Occasionally Delayed"
      : "On Time";

  const therapyComplexity =
    meds.length >= 4 || maxFreq >= 3
      ? "Complex"
      : meds.length >= 2 || maxFreq >= 2
      ? "Moderate"
      : "Simple";

  const features: MLFeatures = {
    ageGroup: String(patient?.age_group || "45-64"),
    patientType: String(patient?.patient_type || "Chronic Care"),
    medicationFrequency: maxFreq,
    numberOfMedications: meds.length,
    previousMissedDoses: missedCount,
    previousLateDoses: lateCount,
    historicalAdherence: adherencePercentage,
    reminderResponseTime: avgResponseTime,
    refillHistory,
    daysSinceLastAppointment: Number(patient?.days_since_last_appointment ?? 14),
    forgetfulness: String(patient?.forgetfulness || "Occasional"),
    socioeconomicFactor: String(patient?.socioeconomic_factor || "Medium"),
    therapyComplexity,
    conditionFactor: String(patient?.condition_factor || "Chronic Stable"),
    healthSystemFactor: String(patient?.health_system_factor || "Good Support"),
  };

  return {
    features,
    stats: {
      totalLogs,
      onTimeCount,
      lateCount,
      missedCount,
      adherencePercentage,
      avgResponseTime,
      activeMedsCount: meds.length,
    },
  };
}

// ==================== HEALTH & AUTH ROUTES ====================
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", service: "MediTrack AI" });
});

app.post("/api/auth/register", (req, res) => {
  const {
    name,
    email,
    password,
    role,
    phone = "",
    ageGroup = "45-64",
    patientType = "Chronic Care",
  } = req.body ?? {};

  if (!name || !email || !password) {
    res.status(400).json({ error: "Name, email, and password are required." });
    return;
  }
  const normalizedEmail = String(email).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    res.status(400).json({ error: "Invalid email format." });
    return;
  }
  if (String(password).length < 6) {
    res.status(400).json({ error: "Password must be at least 6 characters." });
    return;
  }

  const allowedRole: UserRole =
    role === "caregiver" || role === "admin" ? role : "patient";

  const existing = db
    .prepare("SELECT user_id FROM users WHERE email = ?")
    .get(normalizedEmail);
  if (existing) {
    res.status(409).json({ error: "An account with this email already exists." });
    return;
  }

  const info = db
    .prepare(
      "INSERT INTO users (name, email, password_hash, role, phone) VALUES (?, ?, ?, ?, ?)"
    )
    .run(
      String(name).trim(),
      normalizedEmail,
      hashPassword(String(password)),
      allowedRole,
      String(phone).trim()
    );
  const userId = Number(info.lastInsertRowid);

  if (allowedRole === "patient") {
    const defaultCaregiver = db
      .prepare("SELECT user_id FROM users WHERE role = 'caregiver' LIMIT 1")
      .get() as { user_id: number } | undefined;

    const pInfo = db
      .prepare(
        `INSERT INTO patients (user_id, age_group, patient_type, caregiver_id)
         VALUES (?, ?, ?, ?)`
      )
      .run(
        userId,
        String(ageGroup),
        String(patientType),
        defaultCaregiver?.user_id ?? null
      );

    if (defaultCaregiver) {
      db.prepare(
        "INSERT OR IGNORE INTO caregiver_assignments (patient_id, caregiver_id, permission_status) VALUES (?, ?, 'Active')"
      ).run(Number(pInfo.lastInsertRowid), defaultCaregiver.user_id);
    }
  }

  logAudit(userId, "USER_REGISTER", `New ${allowedRole} account registered: ${normalizedEmail}`);

  const token = signToken({
    userId,
    email: normalizedEmail,
    name: String(name).trim(),
    role: allowedRole,
  });

  res.status(201).json({
    token,
    user: {
      userId,
      name: String(name).trim(),
      email: normalizedEmail,
      role: allowedRole,
      phone: String(phone).trim(),
    },
  });
});

app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body ?? {};
  if (!email || !password) {
    res.status(400).json({ error: "Email and password are required." });
    return;
  }
  const normalizedEmail = String(email).trim().toLowerCase();
  const user = db
    .prepare("SELECT * FROM users WHERE email = ?")
    .get(normalizedEmail) as
    | {
        user_id: number;
        name: string;
        email: string;
        password_hash: string;
        role: UserRole;
        phone: string;
      }
    | undefined;

  if (!user || !verifyPassword(String(password), user.password_hash)) {
    res.status(401).json({ error: "Invalid email or password." });
    return;
  }

  const token = signToken({
    userId: user.user_id,
    email: user.email,
    name: user.name,
    role: user.role,
  });

  logAudit(user.user_id, "USER_LOGIN", `${user.role} signed in`);

  const patientProfile =
    user.role === "patient" ? getPatientByUserId(user.user_id) : null;

  res.json({
    token,
    user: {
      userId: user.user_id,
      name: user.name,
      email: user.email,
      role: user.role,
      phone: user.phone,
      patientId: patientProfile?.patient_id ?? null,
    },
  });
});

app.post("/api/auth/forgot-password", (req, res) => {
  const { email } = req.body ?? {};
  if (!email) {
    res.status(400).json({ error: "Email is required." });
    return;
  }
  const normalizedEmail = String(email).trim().toLowerCase();
  const user = db
    .prepare("SELECT user_id, email FROM users WHERE email = ?")
    .get(normalizedEmail) as { user_id: number; email: string } | undefined;

  if (!user) {
    // Return uniform response without leaking account existence
    res.json({
      message:
        "If an account exists for that email, a reset verification code has been generated.",
    });
    return;
  }

  const code = crypto.randomInt(100000, 999999).toString();
  const expiresAt = Date.now() + 15 * 60 * 1000;
  db.prepare(
    "INSERT INTO password_resets (user_id, token, expires_at) VALUES (?, ?, ?)"
  ).run(user.user_id, code, expiresAt);

  logAudit(user.user_id, "PASSWORD_RESET_REQUEST", "Password reset code issued");

  res.json({
    message:
      "Reset verification code generated. Enter the code below to set a new password.",
    demoVerificationCode: code,
  });
});

app.post("/api/auth/reset-password", (req, res) => {
  const { email, code, newPassword } = req.body ?? {};
  if (!email || !code || !newPassword) {
    res.status(400).json({ error: "Email, code, and new password are required." });
    return;
  }
  if (String(newPassword).length < 6) {
    res.status(400).json({ error: "New password must be at least 6 characters." });
    return;
  }

  const user = db
    .prepare("SELECT user_id FROM users WHERE email = ?")
    .get(String(email).trim().toLowerCase()) as { user_id: number } | undefined;
  if (!user) {
    res.status(400).json({ error: "Invalid verification code." });
    return;
  }

  const reset = db
    .prepare(
      "SELECT * FROM password_resets WHERE user_id = ? AND token = ? AND used = 0 ORDER BY reset_id DESC LIMIT 1"
    )
    .get(user.user_id, String(code).trim()) as
    | { reset_id: number; expires_at: number }
    | undefined;

  if (!reset || reset.expires_at < Date.now()) {
    res.status(400).json({ error: "Invalid or expired verification code." });
    return;
  }

  db.prepare("UPDATE users SET password_hash = ? WHERE user_id = ?").run(
    hashPassword(String(newPassword)),
    user.user_id
  );
  db.prepare("UPDATE password_resets SET used = 1 WHERE reset_id = ?").run(
    reset.reset_id
  );
  logAudit(user.user_id, "PASSWORD_RESET_COMPLETE", "User password updated");

  res.json({ message: "Password updated successfully. You can now log in." });
});

app.get("/api/auth/profile", requireAuth, (req: AuthenticatedRequest, res) => {
  const user = db
    .prepare("SELECT user_id, name, email, role, phone, created_at FROM users WHERE user_id = ?")
    .get(req.user!.userId) as Record<string, unknown> | undefined;
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  const patientProfile =
    req.user!.role === "patient" ? getPatientByUserId(req.user!.userId) : null;
  res.json({ user, patientProfile });
});

app.put("/api/auth/profile", requireAuth, (req: AuthenticatedRequest, res) => {
  const {
    name,
    phone,
    ageGroup,
    patientType,
    forgetfulness,
    socioeconomicFactor,
    conditionFactor,
    healthSystemFactor,
    daysSinceLastAppointment,
    nextAppointmentDate,
  } = req.body ?? {};

  if (name) {
    db.prepare("UPDATE users SET name = ?, phone = ? WHERE user_id = ?").run(
      String(name).trim(),
      String(phone ?? "").trim(),
      req.user!.userId
    );
  }

  if (req.user!.role === "patient") {
    db.prepare(
      `UPDATE patients
       SET age_group = COALESCE(?, age_group),
           patient_type = COALESCE(?, patient_type),
           forgetfulness = COALESCE(?, forgetfulness),
           socioeconomic_factor = COALESCE(?, socioeconomic_factor),
           condition_factor = COALESCE(?, condition_factor),
           health_system_factor = COALESCE(?, health_system_factor),
           days_since_last_appointment = COALESCE(?, days_since_last_appointment),
           next_appointment_date = COALESCE(?, next_appointment_date)
       WHERE user_id = ?`
    ).run(
      ageGroup ?? null,
      patientType ?? null,
      forgetfulness ?? null,
      socioeconomicFactor ?? null,
      conditionFactor ?? null,
      healthSystemFactor ?? null,
      daysSinceLastAppointment !== undefined ? Number(daysSinceLastAppointment) : null,
      nextAppointmentDate ?? null,
      req.user!.userId
    );
  }

  logAudit(req.user!.userId, "PROFILE_UPDATE", "User updated profile settings");
  res.json({ message: "Profile updated successfully" });
});

// ==================== MEDICATIONS MODULE ====================
app.get("/api/medications", requireAuth, (req: AuthenticatedRequest, res) => {
  const requestedId = req.query.patientId ? Number(req.query.patientId) : undefined;
  const patientId = resolveTargetPatientId(req, requestedId);
  if (!patientId) {
    res.status(403).json({ error: "No accessible patient record found" });
    return;
  }
  const meds = db
    .prepare("SELECT * FROM medications WHERE patient_id = ? ORDER BY prescribed_time ASC")
    .all(patientId);
  res.json({ patientId, medications: meds });
});

app.post("/api/medications", requireAuth, (req: AuthenticatedRequest, res) => {
  const requestedId = req.body?.patientId ? Number(req.body.patientId) : undefined;
  const patientId = resolveTargetPatientId(req, requestedId);
  if (!patientId || !canAccessPatient(req.user, patientId)) {
    res.status(403).json({ error: "Not authorized to add medications for this patient" });
    return;
  }

  const {
    medicineName,
    category = "Chronic Care",
    prescribedDosage,
    frequency,
    scheduleSlots = "Morning",
    startDate,
    endDate,
    prescribedTime = "08:00",
    remainingQuantity = 30,
    dailyUnits = 1,
    refillReminderDate,
    expiryDate,
    instructions = "",
  } = req.body ?? {};

  if (!medicineName || !prescribedDosage || !frequency || !startDate || !endDate) {
    res.status(400).json({
      error:
        "Medicine name, prescribed dosage, frequency, start date, and end date are required from an authorised prescription.",
    });
    return;
  }

  const parseTimeList = (raw: unknown): string[] => {
    const parts = Array.isArray(raw)
      ? raw.map(String)
      : String(raw || "08:00").split(",");
    const valid = parts
      .map((t) => t.trim())
      .filter((t) => /^\d{2}:\d{2}$/.test(t));
    return valid.length > 0 ? Array.from(new Set(valid)) : ["08:00"];
  };

  const timesList = parseTimeList(prescribedTime);
  const normalizedTimes = timesList.join(", ");
  const todayStr = new Date().toISOString().slice(0, 10);
  const safeRefillDate = refillReminderDate || endDate;
  const safeExpiryDate = expiryDate || endDate;

  const info = db
    .prepare(
      `INSERT INTO medications (
        patient_id, medicine_name, category, prescribed_dosage, frequency,
        schedule_slots, start_date, end_date, prescribed_time,
        remaining_quantity, daily_units, refill_reminder_date, expiry_date, instructions
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      patientId,
      String(medicineName).trim(),
      String(category).trim(),
      String(prescribedDosage).trim(),
      String(frequency).trim(),
      String(scheduleSlots).trim(),
      String(startDate),
      String(endDate),
      normalizedTimes,
      Number(remainingQuantity),
      Number(dailyUnits) || timesList.length,
      String(safeRefillDate),
      String(safeExpiryDate),
      String(instructions).trim()
    );

  const medId = Number(info.lastInsertRowid);

  // Create today's schedule entry for each prescribed time
  const insertSched = db.prepare(
    "INSERT INTO medication_schedules (medication_id, patient_id, scheduled_time, schedule_date, status) VALUES (?, ?, ?, ?, 'Upcoming')"
  );
  for (const t of timesList) {
    insertSched.run(medId, patientId, t, todayStr);
  }

  logAudit(
    req.user!.userId,
    "MEDICATION_CREATED",
    `Added ${medicineName} (${prescribedDosage}) at ${normalizedTimes} for patient #${patientId}`
  );

  const created = db
    .prepare("SELECT * FROM medications WHERE medication_id = ?")
    .get(medId);
  res.status(201).json({ medication: created });
});

app.put("/api/medications/:id", requireAuth, (req: AuthenticatedRequest, res) => {
  const medId = Number(req.params.id);
  const existing = db
    .prepare("SELECT * FROM medications WHERE medication_id = ?")
    .get(medId) as Record<string, unknown> | undefined;
  if (!existing) {
    res.status(404).json({ error: "Medication not found" });
    return;
  }
  if (!canAccessPatient(req.user, Number(existing.patient_id))) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const {
    medicineName,
    category,
    prescribedDosage,
    frequency,
    scheduleSlots,
    startDate,
    endDate,
    prescribedTime,
    remainingQuantity,
    dailyUnits,
    refillReminderDate,
    expiryDate,
    instructions,
  } = req.body ?? {};

  let normalizedTimes: string | null = null;
  let parsedTimes: string[] | null = null;
  if (prescribedTime !== undefined && prescribedTime !== null) {
    const rawParts = Array.isArray(prescribedTime)
      ? prescribedTime.map(String)
      : String(prescribedTime).split(",");
    const valid = rawParts
      .map((t) => t.trim())
      .filter((t) => /^\d{2}:\d{2}$/.test(t));
    if (valid.length > 0) {
      parsedTimes = Array.from(new Set(valid));
      normalizedTimes = parsedTimes.join(", ");
    }
  }

  db.prepare(
    `UPDATE medications SET
      medicine_name = COALESCE(?, medicine_name),
      category = COALESCE(?, category),
      prescribed_dosage = COALESCE(?, prescribed_dosage),
      frequency = COALESCE(?, frequency),
      schedule_slots = COALESCE(?, schedule_slots),
      start_date = COALESCE(?, start_date),
      end_date = COALESCE(?, end_date),
      prescribed_time = COALESCE(?, prescribed_time),
      remaining_quantity = COALESCE(?, remaining_quantity),
      daily_units = COALESCE(?, daily_units),
      refill_reminder_date = COALESCE(?, refill_reminder_date),
      expiry_date = COALESCE(?, expiry_date),
      instructions = COALESCE(?, instructions)
     WHERE medication_id = ?`
  ).run(
    medicineName ?? null,
    category ?? null,
    prescribedDosage ?? null,
    frequency ?? null,
    scheduleSlots ?? null,
    startDate ?? null,
    endDate ?? null,
    normalizedTimes,
    remainingQuantity !== undefined ? Number(remainingQuantity) : null,
    dailyUnits !== undefined
      ? Number(dailyUnits)
      : parsedTimes
      ? parsedTimes.length
      : null,
    refillReminderDate ?? null,
    expiryDate ?? null,
    instructions ?? null,
    medId
  );

  // Sync today's upcoming schedules if times changed
  if (parsedTimes) {
    const todayStr = new Date().toISOString().slice(0, 10);
    db.prepare(
      "DELETE FROM medication_schedules WHERE medication_id = ? AND schedule_date = ? AND status = 'Upcoming'"
    ).run(medId, todayStr);
    const existingToday = db
      .prepare(
        "SELECT scheduled_time FROM medication_schedules WHERE medication_id = ? AND schedule_date = ?"
      )
      .all(medId, todayStr) as { scheduled_time: string }[];
    const loggedTimes = new Set(existingToday.map((r) => r.scheduled_time));
    const insertSched = db.prepare(
      "INSERT INTO medication_schedules (medication_id, patient_id, scheduled_time, schedule_date, status) VALUES (?, ?, ?, ?, 'Upcoming')"
    );
    for (const t of parsedTimes) {
      if (!loggedTimes.has(t)) {
        insertSched.run(medId, Number(existing.patient_id), t, todayStr);
      }
    }
  }

  const updated = db
    .prepare("SELECT * FROM medications WHERE medication_id = ?")
    .get(medId);
  res.json({ medication: updated });
});

app.delete("/api/medications/:id", requireAuth, (req: AuthenticatedRequest, res) => {
  const medId = Number(req.params.id);
  const existing = db
    .prepare("SELECT * FROM medications WHERE medication_id = ?")
    .get(medId) as Record<string, unknown> | undefined;
  if (!existing) {
    res.status(404).json({ error: "Medication not found" });
    return;
  }
  if (!canAccessPatient(req.user, Number(existing.patient_id))) {
    res.status(403).json({ error: "Access denied" });
    return;
  }
  db.prepare("DELETE FROM medications WHERE medication_id = ?").run(medId);
  logAudit(req.user!.userId, "MEDICATION_DELETED", `Removed medication #${medId}`);
  res.json({ message: "Medication deleted" });
});

app.post("/api/medications/:id/refill", requireAuth, (req: AuthenticatedRequest, res) => {
  const medId = Number(req.params.id);
  const addQty = Number(req.body?.quantity ?? 30);
  const med = db
    .prepare("SELECT * FROM medications WHERE medication_id = ?")
    .get(medId) as Record<string, unknown> | undefined;
  if (!med) {
    res.status(404).json({ error: "Medication not found" });
    return;
  }
  if (!canAccessPatient(req.user, Number(med.patient_id))) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const newQty = Number(med.remaining_quantity) + Math.max(1, addQty);
  const daysRemaining = Math.floor(newQty / (Number(med.daily_units) || 1));
  const nextRefill = new Date();
  nextRefill.setDate(nextRefill.getDate() + Math.max(1, daysRemaining - 5));

  db.prepare(
    "UPDATE medications SET remaining_quantity = ?, refill_reminder_date = ? WHERE medication_id = ?"
  ).run(newQty, nextRefill.toISOString().slice(0, 10), medId);

  db.prepare(
    "INSERT INTO refill_records (patient_id, medication_id, refill_date, quantity) VALUES (?, ?, ?, ?)"
  ).run(
    Number(med.patient_id),
    medId,
    new Date().toISOString().slice(0, 10),
    Math.max(1, addQty)
  );

  res.json({ remainingQuantity: newQty, message: "Refill recorded successfully" });
});

// ==================== SCHEDULE & DOSE TRACKING MODULE ====================
app.get("/api/schedule", requireAuth, (req: AuthenticatedRequest, res) => {
  const requestedId = req.query.patientId ? Number(req.query.patientId) : undefined;
  const patientId = resolveTargetPatientId(req, requestedId);
  if (!patientId) {
    res.status(403).json({ error: "No accessible patient record" });
    return;
  }

  const days = Math.min(90, Math.max(1, Number(req.query.days ?? 30)));
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);
  const startStr = startDate.toISOString().slice(0, 10);

  const schedules = db
    .prepare(
      `SELECT s.*, m.medicine_name, m.prescribed_dosage, m.category, m.instructions, m.remaining_quantity
       FROM medication_schedules s
       JOIN medications m ON m.medication_id = s.medication_id
       WHERE s.patient_id = ? AND s.schedule_date >= ?
       ORDER BY s.schedule_date DESC, s.scheduled_time ASC`
    )
    .all(patientId, startStr);

  const logs = db
    .prepare(
      `SELECT l.*, m.medicine_name, m.prescribed_dosage, m.category
       FROM dose_logs l
       JOIN medications m ON m.medication_id = l.medication_id
       WHERE l.patient_id = ?
       ORDER BY l.logged_at DESC
       LIMIT 200`
    )
    .all(patientId);

  res.json({ patientId, schedules, logs });
});

app.post("/api/doses/confirm", requireAuth, (req: AuthenticatedRequest, res) => {
  const {
    scheduleId,
    medicationId,
    statusOverride,
    delayMinutes,
    notes = "",
  } = req.body ?? {};

  const schedule = scheduleId
    ? (db
        .prepare("SELECT * FROM medication_schedules WHERE schedule_id = ?")
        .get(Number(scheduleId)) as Record<string, unknown> | undefined)
    : undefined;

  const targetMedId = Number(medicationId || schedule?.medication_id);
  const med = db
    .prepare("SELECT * FROM medications WHERE medication_id = ?")
    .get(targetMedId) as Record<string, unknown> | undefined;

  if (!med) {
    res.status(404).json({ error: "Medication not found" });
    return;
  }
  const patientId = Number(med.patient_id);
  if (!canAccessPatient(req.user, patientId)) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const now = new Date();
  const dateStr = String(schedule?.schedule_date || now.toISOString().slice(0, 10));
  const schedTime = String(schedule?.scheduled_time || med.prescribed_time || "08:00");
  const scheduledDateTime = new Date(`${dateStr}T${schedTime}:00`);

  let responseMinutes =
    delayMinutes !== undefined
      ? Number(delayMinutes)
      : Math.round((now.getTime() - scheduledDateTime.getTime()) / 60000);
  if (Number.isNaN(responseMinutes)) responseMinutes = 0;

  let doseStatus: "Taken on time" | "Taken late" | "Missed" = "Taken on time";
  if (statusOverride === "Missed" || statusOverride === "Taken late" || statusOverride === "Taken on time") {
    doseStatus = statusOverride;
    if (doseStatus === "Taken late" && responseMinutes < 16) responseMinutes = 25;
    if (doseStatus === "Missed") responseMinutes = 120;
  } else {
    if (Math.abs(responseMinutes) <= 15 || responseMinutes < 0) {
      doseStatus = "Taken on time";
      responseMinutes = Math.max(1, Math.abs(responseMinutes));
    } else {
      doseStatus = "Taken late";
    }
  }

  const actualTimeStr =
    doseStatus === "Missed"
      ? null
      : `${now.toISOString().slice(0, 10)} ${String(now.getHours()).padStart(2, "0")}:${String(
          now.getMinutes()
        ).padStart(2, "0")}`;

  if (schedule) {
    db.prepare("UPDATE medication_schedules SET status = ? WHERE schedule_id = ?").run(
      doseStatus,
      Number(schedule.schedule_id)
    );
  }

  const logInfo = db
    .prepare(
      `INSERT INTO dose_logs (
        patient_id, medication_id, schedule_id, scheduled_time, actual_time,
        dose_status, reminder_response_time, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      patientId,
      targetMedId,
      schedule ? Number(schedule.schedule_id) : null,
      `${dateStr} ${schedTime}`,
      actualTimeStr,
      doseStatus,
      Math.max(0, responseMinutes),
      String(notes || `Recorded as ${doseStatus}`)
    );

  // Decrement inventory if taken and trigger low-stock alert
  if (doseStatus !== "Missed") {
    const newQty = Math.max(0, Number(med.remaining_quantity) - 1);
    db.prepare("UPDATE medications SET remaining_quantity = ? WHERE medication_id = ?").run(
      newQty,
      targetMedId
    );
    if (newQty <= 7) {
      const patient = db
        .prepare("SELECT caregiver_id FROM patients WHERE patient_id = ?")
        .get(patientId) as { caregiver_id: number | null } | undefined;
      db.prepare(
        `INSERT INTO notifications (patient_id, caregiver_id, notification_type, level, notification_message)
         VALUES (?, ?, 'Refill Alert', 2, ?)`
      ).run(
        patientId,
        patient?.caregiver_id ?? null,
        `Low stock for ${med.medicine_name}: ${newQty} doses remaining.`
      );
    }
  } else {
    // Missed dose -> create caregiver escalation notification
    const patient = db
      .prepare(
        "SELECT p.caregiver_id, u.name FROM patients p JOIN users u ON u.user_id = p.user_id WHERE p.patient_id = ?"
      )
      .get(patientId) as { caregiver_id: number | null; name: string } | undefined;
    db.prepare(
      `INSERT INTO notifications (patient_id, caregiver_id, notification_type, level, notification_message)
       VALUES (?, ?, 'Missed Dose Alert', 3, ?)`
    ).run(
      patientId,
      patient?.caregiver_id ?? null,
      `${patient?.name || "Patient"} missed ${med.medicine_name} scheduled at ${schedTime}. Do not double the next dose.`
    );
  }

  logAudit(req.user!.userId, "DOSE_LOGGED", `Dose #${logInfo.lastInsertRowid} marked ${doseStatus}`);
  res.json({
    logId: Number(logInfo.lastInsertRowid),
    doseStatus,
    responseMinutes,
  });
});

// ==================== ML PREDICTION & ANALYTICS MODULE ====================
app.get("/api/ml/metrics", requireAuth, (_req, res) => {
  const model = getTrainedModels();
  res.json({
    trainedAt: model.trainedAt,
    datasetRows: model.datasetRows,
    trainRows: model.trainRows,
    testRows: model.testRows,
    evaluation: model.evaluation,
  });
});

app.post("/api/ml/retrain", requireAuth, requireRole("admin"), (req: AuthenticatedRequest, res) => {
  const artifact = trainAndSaveModels();
  logAudit(req.user!.userId, "ML_RETRAIN", "Retrained Decision Tree & Random Forest models on synthetic dataset");
  res.json({
    message: "Models retrained on synthetic dataset",
    trainedAt: artifact.trainedAt,
    evaluation: artifact.evaluation,
  });
});

app.post("/api/ml/predict", requireAuth, (req: AuthenticatedRequest, res) => {
  const requestedId = req.body?.patientId ? Number(req.body.patientId) : undefined;
  const patientId = resolveTargetPatientId(req, requestedId);
  if (!patientId || !canAccessPatient(req.user, patientId)) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const modelChoice =
    req.body?.modelChoice === "Decision Tree" ? "Decision Tree" : "Random Forest";

  const { features: autoFeatures, stats } = buildPatientFeatures(patientId);
  const custom = req.body?.overrideFeatures as Partial<MLFeatures> | undefined;
  const mergedFeatures: MLFeatures = {
    ...autoFeatures,
    ...(custom || {}),
  };

  const prediction = predictAdherence(mergedFeatures, modelChoice);

  db.prepare(
    `INSERT INTO adherence_predictions (
      patient_id, adherence_percentage, predicted_class, risk_level,
      model_used, confidence, important_factors, suggested_action
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    patientId,
    mergedFeatures.historicalAdherence,
    prediction.predictedClass,
    prediction.riskLevel,
    prediction.modelUsed,
    prediction.confidence,
    JSON.stringify(prediction.importantFactors),
    prediction.suggestedAction
  );

  res.json({
    patientId,
    features: mergedFeatures,
    stats,
    prediction,
  });
});

app.get("/api/analytics/patient", requireAuth, (req: AuthenticatedRequest, res) => {
  const requestedId = req.query.patientId ? Number(req.query.patientId) : undefined;
  const patientId = resolveTargetPatientId(req, requestedId);
  if (!patientId || !canAccessPatient(req.user, patientId)) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const { features, stats } = buildPatientFeatures(patientId);
  const prediction = predictAdherence(features, "Random Forest");

  const logs = db
    .prepare(
      `SELECT l.*, m.medicine_name
       FROM dose_logs l
       JOIN medications m ON m.medication_id = l.medication_id
       WHERE l.patient_id = ?
       ORDER BY l.logged_at ASC`
    )
    .all(patientId) as Record<string, unknown>[];

  // Build daily trend series (last 30 days)
  const dayMap = new Map<
    string,
    { date: string; onTime: number; late: number; missed: number; total: number }
  >();
  for (const l of logs) {
    const day = String(l.scheduled_time).slice(0, 10);
    if (!dayMap.has(day)) {
      dayMap.set(day, { date: day, onTime: 0, late: 0, missed: 0, total: 0 });
    }
    const bucket = dayMap.get(day)!;
    bucket.total++;
    if (l.dose_status === "Taken on time") bucket.onTime++;
    else if (l.dose_status === "Taken late") bucket.late++;
    else bucket.missed++;
  }

  const dailyTrends = Array.from(dayMap.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-30)
    .map((d) => ({
      ...d,
      adherenceRate: Math.round(((d.onTime + d.late * 0.65) / (d.total || 1)) * 100),
    }));

  // 7, 30, 90 day windows
  const calcWindow = (numDays: number) => {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - numDays);
    const cutoffStr = cutoff.toISOString().slice(0, 10);
    const subset = logs.filter((l) => String(l.scheduled_time).slice(0, 10) >= cutoffStr);
    if (subset.length === 0) return stats.adherencePercentage;
    const ok = subset.filter((l) => l.dose_status === "Taken on time").length;
    const late = subset.filter((l) => l.dose_status === "Taken late").length;
    return Number((((ok + late * 0.65) / subset.length) * 100).toFixed(1));
  };

  // Time-of-day risk breakdown + Personalized Reminder Intelligence
  const slots: Record<string, { total: number; missedOrLate: number; avgDelay: number }> = {
    Morning: { total: 0, missedOrLate: 0, avgDelay: 0 },
    Afternoon: { total: 0, missedOrLate: 0, avgDelay: 0 },
    Night: { total: 0, missedOrLate: 0, avgDelay: 0 },
  };
  for (const l of logs) {
    const hour = Number(String(l.scheduled_time).slice(11, 13)) || 8;
    const slot = hour < 12 ? "Morning" : hour < 17 ? "Afternoon" : "Night";
    slots[slot].total++;
    slots[slot].avgDelay += Number(l.reminder_response_time) || 0;
    if (l.dose_status !== "Taken on time") slots[slot].missedOrLate++;
  }

  const periodRisk = Object.entries(slots).map(([period, val]) => ({
    period,
    total: val.total,
    riskRate: val.total ? Math.round((val.missedOrLate / val.total) * 100) : 0,
    avgDelayMinutes: val.total ? Math.round(val.avgDelay / val.total) : 0,
  }));

  const highestRiskPeriod = [...periodRisk].sort((a, b) => b.riskRate - a.riskRate)[0];
  const personalizedSuggestion =
    highestRiskPeriod && highestRiskPeriod.riskRate > 25
      ? `Doses in the ${highestRiskPeriod.period} show a ${highestRiskPeriod.riskRate}% late/missed rate (avg response ${highestRiskPeriod.avgDelayMinutes} min). Suggested: send reminder 15 minutes earlier while keeping prescribed intake time unchanged.`
      : "Current reminder timing aligns well with patient confirmation patterns.";

  // White Coat Adherence Detection (comparing 5 days around last appointment vs baseline)
  const patientRow = db
    .prepare("SELECT days_since_last_appointment, next_appointment_date FROM patients WHERE patient_id = ?")
    .get(patientId) as { days_since_last_appointment: number; next_appointment_date: string } | undefined;

  const apptDaysAgo = Number(patientRow?.days_since_last_appointment ?? 18);
  const apptDate = new Date();
  apptDate.setDate(apptDate.getDate() - apptDaysAgo);
  const apptIso = apptDate.toISOString().slice(0, 10);

  let aroundApptTotal = 0;
  let aroundApptOnTime = 0;
  let baselineTotal = 0;
  let baselineOnTime = 0;
  for (const l of logs) {
    const dStr = String(l.scheduled_time).slice(0, 10);
    const diffDays = Math.abs(
      (new Date(dStr).getTime() - apptDate.getTime()) / (1000 * 60 * 60 * 24)
    );
    if (diffDays <= 4) {
      aroundApptTotal++;
      if (l.dose_status === "Taken on time") aroundApptOnTime++;
    } else {
      baselineTotal++;
      if (l.dose_status === "Taken on time") baselineOnTime++;
    }
  }
  const aroundApptRate = aroundApptTotal
    ? Math.round((aroundApptOnTime / aroundApptTotal) * 100)
    : Math.round(stats.adherencePercentage);
  const baselineRate = baselineTotal
    ? Math.round((baselineOnTime / baselineTotal) * 100)
    : Math.round(stats.adherencePercentage);

  const whiteCoatDelta = aroundApptRate - baselineRate;

  res.json({
    patientId,
    stats,
    features,
    prediction,
    dailyTrends,
    windowTrends: {
      days7: calcWindow(7),
      days30: calcWindow(30),
      days90: calcWindow(90),
    },
    periodRisk,
    personalizedSuggestion,
    whiteCoatDetection: {
      lastAppointmentDate: apptIso,
      nextAppointmentDate: patientRow?.next_appointment_date ?? null,
      aroundAppointmentRate: aroundApptRate,
      baselineRate,
      delta: whiteCoatDelta,
      detected: whiteCoatDelta >= 12,
      summary:
        whiteCoatDelta >= 12
          ? `Adherence rose +${whiteCoatDelta}% within 4 days of the clinic visit (${aroundApptRate}% vs ${baselineRate}% baseline), indicating a White-Coat Adherence spike.`
          : "Adherence remains steady before and after clinic appointments.",
    },
  });
});

app.get("/api/reports/export-csv", requireAuth, (req: AuthenticatedRequest, res) => {
  const requestedId = req.query.patientId ? Number(req.query.patientId) : undefined;
  const patientId = resolveTargetPatientId(req, requestedId);
  if (!patientId || !canAccessPatient(req.user, patientId)) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const logs = db
    .prepare(
      `SELECT l.log_id, m.medicine_name, m.prescribed_dosage, l.scheduled_time, l.actual_time,
              l.dose_status, l.reminder_response_time, l.notes
       FROM dose_logs l
       JOIN medications m ON m.medication_id = l.medication_id
       WHERE l.patient_id = ?
       ORDER BY l.logged_at DESC`
    )
    .all(patientId) as Record<string, unknown>[];

  const headers = [
    "Log_ID",
    "Medicine_Name",
    "Prescribed_Dosage",
    "Scheduled_Time",
    "Actual_Time",
    "Status",
    "Response_Delay_Min",
    "Notes",
  ];
  const csvRows = [headers.join(",")];
  for (const row of logs) {
    csvRows.push(
      [
        row.log_id,
        `"${String(row.medicine_name).replace(/"/g, '""')}"`,
        `"${String(row.prescribed_dosage).replace(/"/g, '""')}"`,
        row.scheduled_time,
        row.actual_time ?? "",
        row.dose_status,
        row.reminder_response_time,
        `"${String(row.notes ?? "").replace(/"/g, '""')}"`,
      ].join(",")
    );
  }

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="meditrack_patient_${patientId}_report.csv"`
  );
  res.send(csvRows.join("\n"));
});

// ==================== NOTIFICATIONS & SMART REMINDER ENGINE ====================
app.get("/api/notifications", requireAuth, (req: AuthenticatedRequest, res) => {
  if (req.user!.role === "patient") {
    const p = db
      .prepare("SELECT patient_id FROM patients WHERE user_id = ?")
      .get(req.user!.userId) as { patient_id: number } | undefined;
    if (!p) {
      res.json({ notifications: [] });
      return;
    }
    const items = db
      .prepare(
        `SELECT n.*, u.name as patient_name
         FROM notifications n
         JOIN patients pt ON pt.patient_id = n.patient_id
         JOIN users u ON u.user_id = pt.user_id
         WHERE n.patient_id = ?
         ORDER BY n.created_at DESC LIMIT 50`
      )
      .all(p.patient_id);
    res.json({ notifications: items });
    return;
  }

  if (req.user!.role === "caregiver") {
    const items = db
      .prepare(
        `SELECT n.*, u.name as patient_name
         FROM notifications n
         JOIN caregiver_assignments ca ON ca.patient_id = n.patient_id
         JOIN patients pt ON pt.patient_id = n.patient_id
         JOIN users u ON u.user_id = pt.user_id
         WHERE ca.caregiver_id = ? AND ca.permission_status = 'Active'
         ORDER BY n.created_at DESC LIMIT 60`
      )
      .all(req.user!.userId);
    res.json({ notifications: items });
    return;
  }

  const allItems = db
    .prepare(
      `SELECT n.*, u.name as patient_name
       FROM notifications n
       JOIN patients pt ON pt.patient_id = n.patient_id
       JOIN users u ON u.user_id = pt.user_id
       ORDER BY n.created_at DESC LIMIT 80`
    )
    .all();
  res.json({ notifications: allItems });
});

app.post("/api/notifications/trigger", requireAuth, (req: AuthenticatedRequest, res) => {
  const { patientId: rawId, level = 1, message, type = "Smart Reminder" } = req.body ?? {};
  const patientId = resolveTargetPatientId(req, rawId ? Number(rawId) : undefined);
  if (!patientId || !canAccessPatient(req.user, patientId)) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const p = db
    .prepare("SELECT caregiver_id FROM patients WHERE patient_id = ?")
    .get(patientId) as { caregiver_id: number | null } | undefined;

  const info = db
    .prepare(
      `INSERT INTO notifications (patient_id, caregiver_id, notification_type, level, notification_message)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(
      patientId,
      p?.caregiver_id ?? null,
      String(type),
      Number(level),
      String(message || "Medication reminder triggered")
    );

  res.status(201).json({ notificationId: Number(info.lastInsertRowid) });
});

app.put("/api/notifications/:id/read", requireAuth, (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const notif = db
    .prepare("SELECT patient_id FROM notifications WHERE notification_id = ?")
    .get(id) as { patient_id: number } | undefined;
  if (!notif || !canAccessPatient(req.user, notif.patient_id)) {
    res.status(403).json({ error: "Access denied" });
    return;
  }
  db.prepare(
    "UPDATE notifications SET notification_status = 'Acknowledged' WHERE notification_id = ?"
  ).run(id);
  res.json({ message: "Notification acknowledged" });
});

// ==================== CAREGIVER MODULE ====================
app.get(
  "/api/caregiver/patients",
  requireAuth,
  requireRole("caregiver", "admin"),
  (req: AuthenticatedRequest, res) => {
    const query =
      req.user!.role === "admin"
        ? `SELECT p.*, u.name, u.email, u.phone
           FROM patients p
           JOIN users u ON u.user_id = p.user_id
           ORDER BY p.patient_id ASC`
        : `SELECT p.*, u.name, u.email, u.phone
           FROM caregiver_assignments ca
           JOIN patients p ON p.patient_id = ca.patient_id
           JOIN users u ON u.user_id = p.user_id
           WHERE ca.caregiver_id = ? AND ca.permission_status = 'Active'
           ORDER BY p.patient_id ASC`;

    const patients = (
      req.user!.role === "admin"
        ? db.prepare(query).all()
        : db.prepare(query).all(req.user!.userId)
    ) as Record<string, unknown>[];

    const enriched = patients.map((p) => {
      const pid = Number(p.patient_id);
      const { features, stats } = buildPatientFeatures(pid);
      const prediction = predictAdherence(features, "Random Forest");
      return {
        ...p,
        stats,
        prediction,
      };
    });

    res.json({ patients: enriched });
  }
);

app.post(
  "/api/caregiver/connect",
  requireAuth,
  requireRole("caregiver", "admin"),
  (req: AuthenticatedRequest, res) => {
    const { patientEmail } = req.body ?? {};
    if (!patientEmail) {
      res.status(400).json({ error: "Patient email is required" });
      return;
    }
    const patientRow = db
      .prepare(
        `SELECT p.patient_id, u.name
         FROM patients p
         JOIN users u ON u.user_id = p.user_id
         WHERE u.email = ?`
      )
      .get(String(patientEmail).trim().toLowerCase()) as
      | { patient_id: number; name: string }
      | undefined;

    if (!patientRow) {
      res.status(404).json({ error: "No patient registered with that email." });
      return;
    }

    db.prepare(
      `INSERT INTO caregiver_assignments (patient_id, caregiver_id, permission_status)
       VALUES (?, ?, 'Active')
       ON CONFLICT(patient_id, caregiver_id) DO UPDATE SET permission_status = 'Active'`
    ).run(patientRow.patient_id, req.user!.userId);

    logAudit(
      req.user!.userId,
      "CAREGIVER_CONNECTED",
      `Connected caregiver to patient ${patientRow.name}`
    );

    res.json({ message: `Connected to ${patientRow.name}` });
  }
);

// ==================== PRESCRIPTION OCR SCANNER (GEMINI) ====================
app.post("/api/prescriptions/scan", requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { imageBase64, mimeType } = req.body ?? {};
    if (!imageBase64) {
      res.status(400).json({ error: "Prescription image data is required." });
      return;
    }
    const extracted = await extractPrescriptionFromImage(
      String(imageBase64),
      String(mimeType || "image/png")
    );
    logAudit(req.user!.userId, "PRESCRIPTION_OCR_SCAN", "Scanned prescription image for review");
    res.json({
      extracted,
      requiresVerification: true,
      notice:
        "Review and verify every extracted field against the original authorised prescription before saving.",
    });
  } catch (err) {
    if (err instanceof GeminiOcrError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    const msg = err instanceof Error ? err.message : "Failed to extract prescription.";
    res.status(500).json({ error: msg });
  }
});

// ==================== IOT HARDWARE SIMULATION MODULE ====================
app.get("/api/iot/events", requireAuth, (req: AuthenticatedRequest, res) => {
  const requestedId = req.query.patientId ? Number(req.query.patientId) : undefined;
  const patientId = resolveTargetPatientId(req, requestedId);
  if (!patientId || !canAccessPatient(req.user, patientId)) {
    res.status(403).json({ error: "Access denied" });
    return;
  }
  const events = db
    .prepare("SELECT * FROM iot_events WHERE patient_id = ? ORDER BY event_id DESC LIMIT 30")
    .all(patientId);
  res.json({ patientId, events });
});

app.post("/api/iot/event", requireAuth, (req: AuthenticatedRequest, res) => {
  const {
    patientId: rawId,
    medicationId,
    eventType,
    sensorState,
    ledState,
    lcdMessage,
  } = req.body ?? {};
  const patientId = resolveTargetPatientId(req, rawId ? Number(rawId) : undefined);
  if (!patientId || !canAccessPatient(req.user, patientId)) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  const info = db
    .prepare(
      `INSERT INTO iot_events (patient_id, medication_id, event_type, sensor_state, led_state, lcd_message)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(
      patientId,
      medicationId ? Number(medicationId) : null,
      String(eventType || "Compartment Dispensed"),
      String(sensorState || "Servo Active"),
      String(ledState || "Red LED"),
      String(lcdMessage || "DOSE READY - CONFIRM IN APP")
    );

  res.status(201).json({ eventId: Number(info.lastInsertRowid) });
});

// ==================== ADMIN DASHBOARD MODULE ====================
app.get(
  "/api/admin/overview",
  requireAuth,
  requireRole("admin"),
  (_req, res) => {
    const users = db
      .prepare(
        "SELECT user_id, name, email, role, phone, created_at FROM users ORDER BY user_id ASC"
      )
      .all();

    const patients = db
      .prepare(
        `SELECT p.*, u.name, u.email
         FROM patients p
         JOIN users u ON u.user_id = p.user_id`
      )
      .all() as Record<string, unknown>[];

    const patientSummaries = patients.map((p) => {
      const pid = Number(p.patient_id);
      const { features, stats } = buildPatientFeatures(pid);
      const prediction = predictAdherence(features, "Random Forest");
      return {
        patientId: pid,
        name: p.name,
        email: p.email,
        ageGroup: p.age_group,
        patientType: p.patient_type,
        adherencePercentage: stats.adherencePercentage,
        predictedClass: prediction.predictedClass,
        riskLevel: prediction.riskLevel,
        missedCount: stats.missedCount,
        lateCount: stats.lateCount,
        onTimeCount: stats.onTimeCount,
      };
    });

    const avgAdherence =
      patientSummaries.length > 0
        ? Number(
            (
              patientSummaries.reduce((a, b) => a + b.adherencePercentage, 0) /
              patientSummaries.length
            ).toFixed(1)
          )
        : 0;

    const auditLogs = db
      .prepare(
        `SELECT a.*, u.name as actor_name, u.role as actor_role
         FROM audit_logs a
         LEFT JOIN users u ON u.user_id = a.user_id
         ORDER BY a.audit_id DESC LIMIT 40`
      )
      .all();

    const model = getTrainedModels();

    res.json({
      users,
      patientSummaries,
      overallAdherence: avgAdherence,
      highRiskCount: patientSummaries.filter((p) => p.predictedClass === "POOR").length,
      moderateRiskCount: patientSummaries.filter((p) => p.predictedClass === "MODERATE").length,
      goodCount: patientSummaries.filter((p) => p.predictedClass === "GOOD").length,
      auditLogs,
      modelEvaluation: model.evaluation,
    });
  }
);

app.put(
  "/api/admin/users/:id/role",
  requireAuth,
  requireRole("admin"),
  (req: AuthenticatedRequest, res) => {
    const targetId = Number(req.params.id);
    const { role } = req.body ?? {};
    if (!["patient", "caregiver", "admin"].includes(String(role))) {
      res.status(400).json({ error: "Invalid role" });
      return;
    }
    db.prepare("UPDATE users SET role = ? WHERE user_id = ?").run(
      String(role),
      targetId
    );
    logAudit(
      req.user!.userId,
      "ROLE_UPDATED",
      `Updated user #${targetId} role to ${role}`
    );
    res.json({ message: "User role updated" });
  }
);

// ==================== SERVER STARTUP & VITE ====================
async function startServer() {
  const PORT = 3000;

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.get("/{*path}", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`MediTrack AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();

import fs from "fs";
import path from "path";
import { DatabaseSync } from "node:sqlite";
import { hashPassword } from "./auth.ts";

const dataDir = path.resolve(process.cwd(), "data");
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, "meditrack.db");
export const db = new DatabaseSync(dbPath);

db.exec("PRAGMA foreign_keys = ON;");

export function initializeDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      user_id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('patient', 'caregiver', 'admin')),
      phone TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS patients (
      patient_id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      age_group TEXT NOT NULL DEFAULT '65+',
      patient_type TEXT NOT NULL DEFAULT 'Elderly',
      caregiver_id INTEGER,
      days_since_last_appointment INTEGER NOT NULL DEFAULT 14,
      socioeconomic_factor TEXT NOT NULL DEFAULT 'Medium',
      condition_factor TEXT NOT NULL DEFAULT 'Chronic Stable',
      health_system_factor TEXT NOT NULL DEFAULT 'Good Support',
      forgetfulness TEXT NOT NULL DEFAULT 'Occasional',
      next_appointment_date TEXT,
      FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
      FOREIGN KEY (caregiver_id) REFERENCES users(user_id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS medications (
      medication_id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER NOT NULL,
      medicine_name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Chronic Care',
      prescribed_dosage TEXT NOT NULL,
      frequency TEXT NOT NULL,
      schedule_slots TEXT NOT NULL DEFAULT 'Morning',
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      prescribed_time TEXT NOT NULL DEFAULT '08:00',
      remaining_quantity INTEGER NOT NULL DEFAULT 30,
      daily_units REAL NOT NULL DEFAULT 1,
      refill_reminder_date TEXT NOT NULL,
      expiry_date TEXT NOT NULL,
      instructions TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (patient_id) REFERENCES patients(patient_id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS medication_schedules (
      schedule_id INTEGER PRIMARY KEY AUTOINCREMENT,
      medication_id INTEGER NOT NULL,
      patient_id INTEGER NOT NULL,
      scheduled_time TEXT NOT NULL,
      schedule_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Upcoming' CHECK(status IN ('Taken on time', 'Taken late', 'Missed', 'Upcoming')),
      FOREIGN KEY (medication_id) REFERENCES medications(medication_id) ON DELETE CASCADE,
      FOREIGN KEY (patient_id) REFERENCES patients(patient_id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS dose_logs (
      log_id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER NOT NULL,
      medication_id INTEGER NOT NULL,
      schedule_id INTEGER,
      scheduled_time TEXT NOT NULL,
      actual_time TEXT,
      dose_status TEXT NOT NULL CHECK(dose_status IN ('Taken on time', 'Taken late', 'Missed')),
      reminder_response_time INTEGER NOT NULL DEFAULT 0,
      notes TEXT DEFAULT '',
      logged_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (patient_id) REFERENCES patients(patient_id) ON DELETE CASCADE,
      FOREIGN KEY (medication_id) REFERENCES medications(medication_id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS adherence_predictions (
      prediction_id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER NOT NULL,
      adherence_percentage REAL NOT NULL,
      predicted_class TEXT NOT NULL CHECK(predicted_class IN ('GOOD', 'MODERATE', 'POOR')),
      risk_level TEXT NOT NULL,
      model_used TEXT NOT NULL,
      confidence REAL NOT NULL,
      prediction_date TEXT NOT NULL DEFAULT (datetime('now')),
      important_factors TEXT NOT NULL,
      suggested_action TEXT NOT NULL,
      FOREIGN KEY (patient_id) REFERENCES patients(patient_id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notifications (
      notification_id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER NOT NULL,
      caregiver_id INTEGER,
      notification_type TEXT NOT NULL,
      level INTEGER NOT NULL DEFAULT 1,
      notification_message TEXT NOT NULL,
      notification_status TEXT NOT NULL DEFAULT 'Unread' CHECK(notification_status IN ('Unread', 'Read', 'Acknowledged')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (patient_id) REFERENCES patients(patient_id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS refill_records (
      refill_id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER NOT NULL,
      medication_id INTEGER NOT NULL,
      refill_date TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      FOREIGN KEY (patient_id) REFERENCES patients(patient_id) ON DELETE CASCADE,
      FOREIGN KEY (medication_id) REFERENCES medications(medication_id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS caregiver_assignments (
      assignment_id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER NOT NULL,
      caregiver_id INTEGER NOT NULL,
      permission_status TEXT NOT NULL DEFAULT 'Active' CHECK(permission_status IN ('Active', 'Pending', 'Revoked')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(patient_id, caregiver_id),
      FOREIGN KEY (patient_id) REFERENCES patients(patient_id) ON DELETE CASCADE,
      FOREIGN KEY (caregiver_id) REFERENCES users(user_id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS iot_events (
      event_id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER NOT NULL,
      medication_id INTEGER,
      event_type TEXT NOT NULL,
      sensor_state TEXT NOT NULL,
      led_state TEXT NOT NULL,
      lcd_message TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (patient_id) REFERENCES patients(patient_id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS password_resets (
      reset_id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      token TEXT NOT NULL UNIQUE,
      expires_at INTEGER NOT NULL,
      used INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      audit_id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      action TEXT NOT NULL,
      details TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const countRow = db.prepare("SELECT COUNT(*) as count FROM users").get() as {
    count: number;
  };
  if (countRow.count === 0) {
    seedDemoData();
  }
}

function isoDateOffset(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return d.toISOString().slice(0, 10);
}

function seedDemoData(): void {
  const insertUser = db.prepare(
    "INSERT INTO users (name, email, password_hash, role, phone) VALUES (?, ?, ?, ?, ?)"
  );

  const caregiverId = Number(
    insertUser.run(
      "Sarah Jenkins, RN",
      "caregiver@meditrack.ai",
      hashPassword("Caregiver@123"),
      "caregiver",
      "+1-555-0142"
    ).lastInsertRowid
  );

  const adminId = Number(
    insertUser.run(
      "Dr. Evelyn Reed, MD",
      "admin@meditrack.ai",
      hashPassword("Admin@123"),
      "admin",
      "+1-555-0101"
    ).lastInsertRowid
  );

  const p1UserId = Number(
    insertUser.run(
      "Margaret Vance",
      "patient@meditrack.ai",
      hashPassword("Patient@123"),
      "patient",
      "+1-555-0188"
    ).lastInsertRowid
  );

  const p2UserId = Number(
    insertUser.run(
      "Leo Morales",
      "leo@meditrack.ai",
      hashPassword("Patient@123"),
      "patient",
      "+1-555-0194"
    ).lastInsertRowid
  );

  const p3UserId = Number(
    insertUser.run(
      "Arthur Chen",
      "arthur@meditrack.ai",
      hashPassword("Patient@123"),
      "patient",
      "+1-555-0177"
    ).lastInsertRowid
  );

  const insertPatient = db.prepare(`
    INSERT INTO patients (
      user_id, age_group, patient_type, caregiver_id,
      days_since_last_appointment, socioeconomic_factor,
      condition_factor, health_system_factor, forgetfulness, next_appointment_date
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const p1Id = Number(
    insertPatient.run(
      p1UserId,
      "65+",
      "Elderly",
      caregiverId,
      18,
      "Medium",
      "Chronic Multiple",
      "Good Support",
      "Occasional",
      isoDateOffset(5)
    ).lastInsertRowid
  );

  const p2Id = Number(
    insertPatient.run(
      p2UserId,
      "0-17",
      "Pediatric Dependent",
      caregiverId,
      9,
      "High",
      "Chronic Stable",
      "Strong Clinic Follow-up",
      "Low",
      isoDateOffset(12)
    ).lastInsertRowid
  );

  const p3Id = Number(
    insertPatient.run(
      p3UserId,
      "45-64",
      "Chronic Care",
      caregiverId,
      42,
      "Low",
      "Complex Regimen",
      "Limited Access",
      "Frequent",
      isoDateOffset(2)
    ).lastInsertRowid
  );

  const insertAssignment = db.prepare(
    "INSERT INTO caregiver_assignments (patient_id, caregiver_id, permission_status) VALUES (?, ?, 'Active')"
  );
  insertAssignment.run(p1Id, caregiverId);
  insertAssignment.run(p2Id, caregiverId);
  insertAssignment.run(p3Id, caregiverId);

  const insertMed = db.prepare(`
    INSERT INTO medications (
      patient_id, medicine_name, category, prescribed_dosage, frequency,
      schedule_slots, start_date, end_date, prescribed_time,
      remaining_quantity, daily_units, refill_reminder_date, expiry_date, instructions
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const m1 = Number(
    insertMed.run(
      p1Id,
      "Metformin Hydrochloride",
      "Diabetes",
      "500 mg tablet",
      "Twice Daily",
      "Morning, Night",
      isoDateOffset(-45),
      isoDateOffset(120),
      "08:00",
      18,
      2,
      isoDateOffset(6),
      isoDateOffset(240),
      "Take with breakfast and evening meal per prescription."
    ).lastInsertRowid
  );

  const m2 = Number(
    insertMed.run(
      p1Id,
      "Lisinopril",
      "Cardiovascular",
      "10 mg tablet",
      "Once Daily",
      "Morning",
      isoDateOffset(-60),
      isoDateOffset(150),
      "09:00",
      24,
      1,
      isoDateOffset(18),
      isoDateOffset(300),
      "Take every morning with a full glass of water."
    ).lastInsertRowid
  );

  const m3 = Number(
    insertMed.run(
      p1Id,
      "Atorvastatin Calcium",
      "Cholesterol",
      "20 mg tablet",
      "Once Daily",
      "Night",
      isoDateOffset(-60),
      isoDateOffset(150),
      "21:00",
      6,
      1,
      isoDateOffset(2),
      isoDateOffset(180),
      "Take once nightly before bedtime."
    ).lastInsertRowid
  );

  const m4 = Number(
    insertMed.run(
      p1Id,
      "Vitamin D3",
      "Supplement",
      "1000 IU softgel",
      "Once Daily",
      "Afternoon",
      isoDateOffset(-30),
      isoDateOffset(90),
      "13:30",
      42,
      1,
      isoDateOffset(35),
      isoDateOffset(360),
      "Take after lunch."
    ).lastInsertRowid
  );

  const m5 = Number(
    insertMed.run(
      p2Id,
      "Montelukast Sodium",
      "Respiratory",
      "5 mg chewable",
      "Once Daily",
      "Night",
      isoDateOffset(-25),
      isoDateOffset(90),
      "20:00",
      22,
      1,
      isoDateOffset(16),
      isoDateOffset(210),
      "Administer under caregiver supervision each evening."
    ).lastInsertRowid
  );

  const m6 = Number(
    insertMed.run(
      p3Id,
      "Carvedilol",
      "Cardiovascular",
      "12.5 mg tablet",
      "Twice Daily",
      "Morning, Night",
      isoDateOffset(-50),
      isoDateOffset(90),
      "07:30",
      5,
      2,
      isoDateOffset(1),
      isoDateOffset(190),
      "Take with food morning and evening."
    ).lastInsertRowid
  );

  const m7 = Number(
    insertMed.run(
      p3Id,
      "Clopidogrel",
      "Antiplatelet",
      "75 mg tablet",
      "Once Daily",
      "Afternoon",
      isoDateOffset(-50),
      isoDateOffset(120),
      "14:00",
      9,
      1,
      isoDateOffset(4),
      isoDateOffset(220),
      "Take at the same time each afternoon."
    ).lastInsertRowid
  );

  const insertSchedule = db.prepare(`
    INSERT INTO medication_schedules (medication_id, patient_id, scheduled_time, schedule_date, status)
    VALUES (?, ?, ?, ?, ?)
  `);
  const insertLog = db.prepare(`
    INSERT INTO dose_logs (
      patient_id, medication_id, schedule_id, scheduled_time, actual_time,
      dose_status, reminder_response_time, notes, logged_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  // Build 30 days of historical logs for Margaret (p1Id) showing ~73% moderate adherence + white coat spike around day -18
  const todayStr = isoDateOffset(0);
  const p1Meds = [
    { id: m1, time: "08:00" },
    { id: m2, time: "09:00" },
    { id: m4, time: "13:30" },
    { id: m3, time: "21:00" },
  ];

  for (let offset = -30; offset <= 0; offset++) {
    const dateStr = isoDateOffset(offset);
    for (const med of p1Meds) {
      if (offset === 0) {
        // Today's schedule: morning taken, afternoon & night upcoming
        if (med.time === "08:00") {
          const schedId = Number(
            insertSchedule.run(med.id, p1Id, med.time, dateStr, "Taken on time")
              .lastInsertRowid
          );
          insertLog.run(
            p1Id,
            med.id,
            schedId,
            `${dateStr} ${med.time}`,
            `${dateStr} 08:06`,
            "Taken on time",
            6,
            "Confirmed via smart reminder",
            `${dateStr}T08:06:00`
          );
        } else if (med.time === "09:00") {
          const schedId = Number(
            insertSchedule.run(med.id, p1Id, med.time, dateStr, "Taken late")
              .lastInsertRowid
          );
          insertLog.run(
            p1Id,
            med.id,
            schedId,
            `${dateStr} ${med.time}`,
            `${dateStr} 09:42`,
            "Taken late",
            42,
            "Delayed after repeated reminder",
            `${dateStr}T09:42:00`
          );
        } else {
          insertSchedule.run(med.id, p1Id, med.time, dateStr, "Upcoming");
        }
        continue;
      }

      // Past 30 days: around appointment (-18 days) adherence spikes (white-coat pattern), evening doses more often late/missed
      const nearAppointment = Math.abs(offset + 18) <= 3;
      const isNight = med.time === "21:00";
      let status: "Taken on time" | "Taken late" | "Missed" = "Taken on time";
      let delay = 5;

      const hash = Math.abs(offset * 7 + med.id * 13) % 10;
      if (nearAppointment) {
        status = hash === 0 ? "Taken late" : "Taken on time";
        delay = status === "Taken late" ? 22 : 4;
      } else if (isNight) {
        if (hash < 3) {
          status = "Missed";
          delay = 120;
        } else if (hash < 6) {
          status = "Taken late";
          delay = 38;
        } else {
          status = "Taken on time";
          delay = 8;
        }
      } else {
        if (hash === 0) {
          status = "Missed";
          delay = 120;
        } else if (hash <= 2) {
          status = "Taken late";
          delay = 28;
        } else {
          status = "Taken on time";
          delay = 6;
        }
      }

      const schedId = Number(
        insertSchedule.run(med.id, p1Id, med.time, dateStr, status).lastInsertRowid
      );

      const [hh, mm] = med.time.split(":").map(Number);
      const actualDate = new Date(`${dateStr}T${med.time}:00`);
      actualDate.setMinutes(actualDate.getMinutes() + delay);
      const actualStr =
        status === "Missed"
          ? null
          : `${dateStr} ${String(actualDate.getHours()).padStart(2, "0")}:${String(
              actualDate.getMinutes()
            ).padStart(2, "0")}`;

      insertLog.run(
        p1Id,
        med.id,
        schedId,
        `${dateStr} ${med.time}`,
        actualStr,
        status,
        delay,
        status === "Missed"
          ? "Dose unconfirmed within reminder window"
          : "Recorded in patient log",
        `${dateStr}T${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}:00`
      );
    }
  }

  // Seed 20 days for Leo (p2Id - high adherence ~90%) and Arthur (p3Id - poor adherence ~52%)
  for (let offset = -20; offset <= 0; offset++) {
    const dateStr = isoDateOffset(offset);
    if (offset === 0) {
      insertSchedule.run(m5, p2Id, "20:00", dateStr, "Upcoming");
      insertSchedule.run(m6, p3Id, "07:30", dateStr, "Missed");
      insertLog.run(
        p3Id,
        m6,
        null,
        `${dateStr} 07:30`,
        null,
        "Missed",
        120,
        "Unconfirmed morning dose; caregiver notified",
        `${dateStr}T09:30:00`
      );
      insertSchedule.run(m7, p3Id, "14:00", dateStr, "Upcoming");
      continue;
    }

    const p2Hash = Math.abs(offset * 5) % 10;
    const p2Status = p2Hash === 0 ? "Taken late" : "Taken on time";
    const s2 = Number(
      insertSchedule.run(m5, p2Id, "20:00", dateStr, p2Status).lastInsertRowid
    );
    insertLog.run(
      p2Id,
      m5,
      s2,
      `${dateStr} 20:00`,
      p2Status === "Taken late" ? `${dateStr} 20:25` : `${dateStr} 20:04`,
      p2Status,
      p2Status === "Taken late" ? 25 : 4,
      "Caregiver confirmed",
      `${dateStr}T20:05:00`
    );

    for (const m of [
      { id: m6, time: "07:30" },
      { id: m7, time: "14:00" },
    ]) {
      const p3Hash = Math.abs(offset * 11 + m.id) % 10;
      const p3Status =
        p3Hash < 4 ? "Missed" : p3Hash < 7 ? "Taken late" : "Taken on time";
      const delay = p3Status === "Missed" ? 120 : p3Status === "Taken late" ? 49 : 9;
      const s3 = Number(
        insertSchedule.run(m.id, p3Id, m.time, dateStr, p3Status).lastInsertRowid
      );
      insertLog.run(
        p3Id,
        m.id,
        s3,
        `${dateStr} ${m.time}`,
        p3Status === "Missed" ? null : `${dateStr} ${m.time}`,
        p3Status,
        delay,
        p3Status === "Missed" ? "Missed reminder escalation" : "Confirmed",
        `${dateStr}T${m.time}:00`
      );
    }
  }

  // Notifications
  const insertNotif = db.prepare(`
    INSERT INTO notifications (
      patient_id, caregiver_id, notification_type, level, notification_message, notification_status
    ) VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertNotif.run(
    p1Id,
    caregiverId,
    "Refill Alert",
    2,
    "Atorvastatin Calcium has 6 tablets remaining. Refill recommended within 2 days.",
    "Unread"
  );
  insertNotif.run(
    p1Id,
    caregiverId,
    "Late Dose Warning",
    2,
    "Margaret Vance confirmed Lisinopril 10 mg 42 minutes after scheduled 09:00 window.",
    "Unread"
  );
  insertNotif.run(
    p3Id,
    caregiverId,
    "Caregiver Escalation",
    3,
    "Arthur Chen missed Carvedilol 12.5 mg (07:30) and remains in Poor Adherence risk category.",
    "Unread"
  );

  // Refill records
  const insertRefill = db.prepare(
    "INSERT INTO refill_records (patient_id, medication_id, refill_date, quantity) VALUES (?, ?, ?, ?)"
  );
  insertRefill.run(p1Id, m1, isoDateOffset(-30), 60);
  insertRefill.run(p1Id, m2, isoDateOffset(-30), 30);
  insertRefill.run(p1Id, m3, isoDateOffset(-25), 30);

  // IoT initial hardware event
  db.prepare(`
    INSERT INTO iot_events (patient_id, medication_id, event_type, sensor_state, led_state, lcd_message)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    p1Id,
    m1,
    "Dose Confirmed",
    "IR Hand Detected -> User App Confirmed",
    "Green LED",
    `08:06 METFORMIN CONFIRMED (${todayStr})`
  );

  // Audit logs
  db.prepare("INSERT INTO audit_logs (user_id, action, details) VALUES (?, ?, ?)").run(
    adminId,
    "SYSTEM_INIT",
    "Initial clinical demonstration dataset and sample accounts provisioned."
  );
}

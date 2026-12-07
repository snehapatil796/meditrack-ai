import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, ArrowRight, UserPlus, Users } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";
import { CaregiverPatientSummary, NotificationItem } from "../types";
import { AdherenceClassLabel } from "../components/StatusLabel";
import { AppPageId } from "../components/LayoutShell";

interface CaregiverDashboardProps {
  onNavigate: (page: AppPageId) => void;
}

export default function CaregiverDashboard({
  onNavigate,
}: CaregiverDashboardProps) {
  const { selectedPatientId, setSelectedPatientId } = useAuth();
  const [patients, setPatients] = useState<CaregiverPatientSummary[]>([]);
  const [alerts, setAlerts] = useState<NotificationItem[]>([]);
  const [connectEmail, setConnectEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadCaregiverData = useCallback(async () => {
    setLoading(true);
    try {
      const [patRes, notifRes] = await Promise.all([
        apiRequest<{ patients: CaregiverPatientSummary[] }>(
          "/api/caregiver/patients"
        ),
        apiRequest<{ notifications: NotificationItem[] }>("/api/notifications"),
      ]);
      setPatients(patRes.patients);
      setAlerts(notifRes.notifications);
      if (!selectedPatientId && patRes.patients.length > 0) {
        setSelectedPatientId(patRes.patients[0].patient_id);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedPatientId, setSelectedPatientId]);

  useEffect(() => {
    loadCaregiverData();
  }, [loadCaregiverData]);

  const handleConnectPatient = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      const res = await apiRequest<{ message: string }>("/api/caregiver/connect", {
        method: "POST",
        body: JSON.stringify({ patientEmail: connectEmail }),
      });
      setMessage(res.message);
      setConnectEmail("");
      await loadCaregiverData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not connect patient");
    }
  };

  const inspectPatient = (patientId: number, page: AppPageId) => {
    setSelectedPatientId(patientId);
    onNavigate(page);
  };

  const highRiskPatients = patients.filter(
    (p) => p.prediction.predictedClass === "POOR"
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Caregiver Monitoring Hub
          </h1>
          <p className="text-sm text-slate-600">
            Monitor authorised patients, missed-dose escalations, and adherence risk
            predictions in real time.
          </p>
        </div>

        <form onSubmit={handleConnectPatient} className="flex items-center gap-2">
          <input
            type="email"
            required
            value={connectEmail}
            onChange={(e) => setConnectEmail(e.target.value)}
            placeholder="Connect patient email..."
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700 whitespace-nowrap"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Authorize Patient
          </button>
        </form>
      </div>

      {message && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* High Risk Banner */}
      {highRiskPatients.length > 0 && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-sm text-red-900">
            <AlertTriangle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">
                High-Risk Adherence Alert ({highRiskPatients.length} patient
                {highRiskPatients.length > 1 ? "s" : ""})
              </p>
              <p className="text-xs text-red-800 mt-0.5">
                {highRiskPatients.map((p) => p.name).join(", ")} flagged in Poor
                Adherence category. Immediate caregiver outreach recommended.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              inspectPatient(highRiskPatients[0].patient_id, "prediction")
            }
            className="rounded-lg bg-red-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-800 shrink-0"
          >
            Inspect Risk Factors
          </button>
        </div>
      )}

      {/* Patient Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-52 rounded-xl border border-slate-200 bg-white animate-pulse"
            />
          ))}
        </div>
      ) : patients.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center space-y-2">
          <Users className="h-8 w-8 text-slate-400 mx-auto" />
          <p className="text-sm text-slate-600">
            No authorised patients connected yet. Connect a registered patient email
            above.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {patients.map((p) => {
            const isSelected = selectedPatientId === p.patient_id;
            return (
              <div
                key={p.patient_id}
                className={`surface-card rounded-xl border bg-white p-6 flex flex-col justify-between space-y-4 ${
                  isSelected ? "border-teal-600 ring-1 ring-teal-600" : "border-slate-200"
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="font-display text-lg font-bold text-slate-900">
                        {p.name}
                      </h2>
                      <p className="text-xs text-slate-500">
                        {p.patient_type} · Age {p.age_group}
                      </p>
                    </div>
                    {isSelected && (
                      <span className="text-[11px] font-semibold text-teal-700">
                        Active Focus
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                    <div>
                      <p className="text-xs text-slate-500">Adherence</p>
                      <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                        {p.stats.adherencePercentage}%
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Missed / Late</p>
                      <p className="font-mono text-lg font-semibold text-slate-800 tabular-nums">
                        {p.stats.missedCount} / {p.stats.lateCount}
                      </p>
                    </div>
                  </div>

                  <div>
                    <AdherenceClassLabel cls={p.prediction.predictedClass} />
                    <p className="mt-1 text-xs text-slate-600 line-clamp-2">
                      {p.prediction.importantFactors[0]}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => inspectPatient(p.patient_id, "schedule")}
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    Schedule
                  </button>
                  <button
                    type="button"
                    onClick={() => inspectPatient(p.patient_id, "analytics")}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                  >
                    Analytics
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Caregiver Notification Timeline */}
      <div className="surface-card rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-slate-900">
            Recent Caregiver Notifications & Activity Timeline
          </h2>
          <button
            type="button"
            onClick={() => onNavigate("reminders")}
            className="text-xs font-semibold text-teal-700 hover:underline"
          >
            Manage Alerts
          </button>
        </div>
        <div className="divide-y divide-slate-100">
          {alerts.slice(0, 10).map((a) => (
            <div
              key={a.notification_id}
              className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
            >
              <div>
                <span className="font-semibold text-slate-900">
                  {a.patient_name}
                </span>{" "}
                <span className="text-slate-400">·</span>{" "}
                <span className="font-medium text-slate-700">
                  {a.notification_type} (Level {a.level})
                </span>
                <p className="text-slate-600 mt-0.5">{a.notification_message}</p>
              </div>
              <span className="font-mono text-slate-400 shrink-0">
                {a.created_at}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

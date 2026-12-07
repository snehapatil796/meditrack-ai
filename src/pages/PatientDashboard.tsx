import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  Brain,
  CalendarClock,
  Check,
  Clock,
  Package,
  Volume2,
  X,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";
import {
  Medication,
  NotificationItem,
  PatientAnalytics,
  ScheduleItem,
} from "../types";
import { AdherenceClassLabel, DoseStatusIndicator } from "../components/StatusLabel";
import { useSmartSound } from "../hooks/useSmartSound";
import { AppPageId } from "../components/LayoutShell";

interface PatientDashboardProps {
  onNavigate: (page: AppPageId) => void;
  onRefreshNotifications: () => void;
}

export default function PatientDashboard({
  onNavigate,
  onRefreshNotifications,
}: PatientDashboardProps) {
  const { selectedPatientId, voiceReminders } = useAuth();
  const { playReminderTone, speakReminder } = useSmartSound();
  const [analytics, setAnalytics] = useState<PatientAnalytics | null>(null);
  const [todaySchedules, setTodaySchedules] = useState<ScheduleItem[]>([]);
  const [medications, setMedications] = useState<Medication[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionBusyId, setActionBusyId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const q = selectedPatientId ? `?patientId=${selectedPatientId}` : "";
      const [anaRes, schedRes, medRes, notifRes] = await Promise.all([
        apiRequest<PatientAnalytics>(`/api/analytics/patient${q}`),
        apiRequest<{ schedules: ScheduleItem[] }>(`/api/schedule?days=1${selectedPatientId ? `&patientId=${selectedPatientId}` : ""}`),
        apiRequest<{ medications: Medication[] }>(`/api/medications${q}`),
        apiRequest<{ notifications: NotificationItem[] }>("/api/notifications"),
      ]);
      const todayIso = new Date().toISOString().slice(0, 10);
      setAnalytics(anaRes);
      setTodaySchedules(
        schedRes.schedules.filter((s) => s.schedule_date === todayIso)
      );
      setMedications(medRes.medications);
      setNotifications(notifRes.notifications.slice(0, 5));
    } finally {
      setLoading(false);
    }
  }, [selectedPatientId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleConfirmDose = async (
    item: ScheduleItem,
    statusOverride?: "Taken on time" | "Taken late" | "Missed"
  ) => {
    setActionBusyId(item.schedule_id);
    setFeedback(null);
    try {
      const res = await apiRequest<{ doseStatus: string }>("/api/doses/confirm", {
        method: "POST",
        body: JSON.stringify({
          scheduleId: item.schedule_id,
          medicationId: item.medication_id,
          statusOverride,
        }),
      });
      playReminderTone(res.doseStatus === "Missed" ? 3 : 1);
      if (voiceReminders) {
        speakReminder(
          `${item.medicine_name} recorded as ${res.doseStatus}.`
        );
      }
      setFeedback(`${item.medicine_name} marked as ${res.doseStatus}.`);
      await loadData();
      onRefreshNotifications();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Could not record dose");
    } finally {
      setActionBusyId(null);
    }
  };

  if (loading && !analytics) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 rounded-xl border border-slate-200 bg-white animate-pulse"
            />
          ))}
        </div>
        <div className="h-72 rounded-xl border border-slate-200 bg-white animate-pulse" />
      </div>
    );
  }

  if (!analytics) return null;

  const lowStockMeds = medications.filter((m) => m.remaining_quantity <= 7);

  return (
    <div className="space-y-6">
      {/* Safety Banner for Feedback */}
      {feedback && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-medium text-teal-900 flex items-center justify-between">
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-teal-700 hover:text-teal-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* KPI Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="surface-card rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Historical Adherence</p>
          <p className="mt-2 font-mono text-3xl font-bold text-slate-900 tabular-nums">
            {analytics.stats.adherencePercentage}%
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {analytics.stats.onTimeCount} on time · {analytics.stats.lateCount} late ·{" "}
            {analytics.stats.missedCount} missed
          </p>
        </div>

        <div className="surface-card rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">
            ML Predicted Category
          </p>
          <div className="mt-2.5">
            <AdherenceClassLabel cls={analytics.prediction.predictedClass} />
          </div>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            Risk Level: {analytics.prediction.riskLevel} ·{" "}
            {analytics.prediction.confidence}% model confidence
          </p>
        </div>

        <div className="surface-card rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">
            Reminder Response Avg
          </p>
          <p className="mt-2 font-mono text-3xl font-bold text-slate-900 tabular-nums">
            {analytics.stats.avgResponseTime}m
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Across {analytics.stats.activeMedsCount} active prescriptions
          </p>
        </div>

        <div className="surface-card rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Low-Stock Alerts</p>
          <p className="mt-2 font-mono text-3xl font-bold text-slate-900 tabular-nums">
            {lowStockMeds.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {lowStockMeds.length > 0
              ? `${lowStockMeds[0].medicine_name} needs refill`
              : "All medication stocks sufficient"}
          </p>
        </div>
      </div>

      {/* Main Split: Today's Medication Schedule + Explainable Risk Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 surface-card rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Today&apos;s Medication Schedule
              </h2>
              <p className="text-xs text-slate-500">
                Confirm intake or report delayed/missed doses. Never double a missed dose.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("schedule")}
              className="text-xs font-semibold text-teal-700 hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              Full Calendar
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {todaySchedules.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <CalendarClock className="h-8 w-8 text-slate-400 mx-auto" />
              <p className="text-sm text-slate-600">
                No scheduled doses found for today. Add an authorised prescription to
                generate reminders.
              </p>
              <button
                type="button"
                onClick={() => onNavigate("medications")}
                className="rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
              >
                Add Prescription
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {todaySchedules.map((item) => (
                <div
                  key={item.schedule_id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                        {item.scheduled_time}
                      </span>
                      <span className="font-display text-sm font-bold text-slate-900">
                        {item.medicine_name}
                      </span>
                      <span className="text-xs text-slate-500">
                        · {item.prescribed_dosage}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">{item.instructions}</p>
                    <div className="flex items-center gap-3 pt-0.5">
                      <DoseStatusIndicator status={item.status} />
                      <span className="text-xs text-slate-400 tabular-nums">
                        · {item.remaining_quantity} left
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {item.status === "Upcoming" ? (
                      <>
                        <button
                          type="button"
                          disabled={actionBusyId === item.schedule_id}
                          onClick={() => handleConfirmDose(item)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Confirm Taken
                        </button>
                        <button
                          type="button"
                          disabled={actionBusyId === item.schedule_id}
                          onClick={() => handleConfirmDose(item, "Taken late")}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                        >
                          <Clock className="h-3.5 w-3.5" />
                          Late
                        </button>
                        <button
                          type="button"
                          disabled={actionBusyId === item.schedule_id}
                          onClick={() => handleConfirmDose(item, "Missed")}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                        >
                          <X className="h-3.5 w-3.5" />
                          Missed
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          speakReminder(
                            `${item.medicine_name}, ${item.prescribed_dosage}, status ${item.status}`
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        Read Aloud
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Explainable ML Adherence Prediction Card */}
        <div className="lg:col-span-5 surface-card rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-slate-900">
                <Brain className="h-5 w-5 text-teal-600" />
                <h2 className="font-display text-lg font-bold">
                  Why Is Your Adherence Risk Increasing?
                </h2>
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">
                  Random Forest Prediction
                </span>
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  {analytics.prediction.confidence}% confidence
                </span>
              </div>
              <AdherenceClassLabel cls={analytics.prediction.predictedClass} />
              <p className="text-xs text-slate-600">
                Suggested Action: {analytics.prediction.suggestedAction}
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-700">
                Key Contributing Factors
              </p>
              <ul className="space-y-2">
                {analytics.prediction.importantFactors.map((factor, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 text-xs text-slate-700"
                  >
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
                    <span>{factor}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-lg border border-sky-200 bg-sky-50 p-3.5 text-xs text-sky-900">
              <p className="font-semibold">Personalized Reminder Intelligence</p>
              <p className="mt-1 text-sky-800">{analytics.personalizedSuggestion}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate("prediction")}
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
          >
            Open Interactive ML Risk Explorer
          </button>
        </div>
      </div>

      {/* 30-Day Adherence Trend + Recent Smart Medication Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 surface-card rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                30-Day Adherence Trend
              </h2>
              <p className="text-xs text-slate-500">
                7-day: {analytics.windowTrends.days7}% · 30-day:{" "}
                {analytics.windowTrends.days30}% · 90-day:{" "}
                {analytics.windowTrends.days90}%
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("analytics")}
              className="text-xs font-semibold text-teal-700 hover:underline"
            >
              Detailed Reports
            </button>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analytics.dailyTrends}>
                <defs>
                  <linearGradient id="adhGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0D9488" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#0D9488" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11, fill: "#64748B" }}
                  tickFormatter={(v: string) => v.slice(5)}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fontSize: 11, fill: "#64748B" }}
                  unit="%"
                />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="adherenceRate"
                  name="Adherence %"
                  stroke="#0D9488"
                  strokeWidth={2}
                  fill="url(#adhGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Smart Medication Timeline & Refill Alerts */}
        <div className="lg:col-span-5 surface-card rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-slate-900">
              Smart Timeline & Alerts
            </h2>
            <button
              type="button"
              onClick={() => onNavigate("reminders")}
              className="text-xs font-semibold text-teal-700 hover:underline"
            >
              Reminder Centre
            </button>
          </div>

          {lowStockMeds.length > 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs text-amber-900">
                <Package className="h-4 w-4 text-amber-700 shrink-0" />
                <span>
                  Low stock: <strong>{lowStockMeds[0].medicine_name}</strong> (
                  {lowStockMeds[0].remaining_quantity} left)
                </span>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("medications")}
                className="text-xs font-semibold text-amber-900 underline shrink-0"
              >
                Refill
              </button>
            </div>
          )}

          <div className="space-y-3">
            {notifications.length === 0 ? (
              <p className="text-xs text-slate-500">No recent timeline alerts.</p>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.notification_id}
                  className="flex items-start gap-3 pb-3 border-b border-slate-100 last:border-0"
                >
                  <BellRing
                    className={`h-4 w-4 shrink-0 mt-0.5 ${
                      n.level >= 3
                        ? "text-red-600"
                        : n.level === 2
                        ? "text-amber-600"
                        : "text-teal-600"
                    }`}
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900">
                      {n.notification_type} · Level {n.level}
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {n.notification_message}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

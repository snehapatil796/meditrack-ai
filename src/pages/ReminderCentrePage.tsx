import React, { useCallback, useEffect, useState } from "react";
import {
  Bell,
  BellRing,
  CheckCircle2,
  ShieldAlert,
  Smartphone,
  Volume2,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";
import { NotificationItem, PatientAnalytics } from "../types";
import { useSmartSound } from "../hooks/useSmartSound";

interface ReminderCentrePageProps {
  onRefreshNotifications: () => void;
}

export default function ReminderCentrePage({
  onRefreshNotifications,
}: ReminderCentrePageProps) {
  const { selectedPatientId, voiceReminders } = useAuth();
  const {
    playReminderTone,
    speakReminder,
    triggerHaptic,
    sendBrowserNotification,
  } = useSmartSound();

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [analytics, setAnalytics] = useState<PatientAnalytics | null>(null);
  const [waitMinutes, setWaitMinutes] = useState(15);
  const [activePrompt, setActivePrompt] = useState<{
    level: 1 | 2 | 3;
    medicine: string;
    instructions: string;
  } | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const q = selectedPatientId ? `?patientId=${selectedPatientId}` : "";
    const [notifRes, anaRes] = await Promise.all([
      apiRequest<{ notifications: NotificationItem[] }>("/api/notifications"),
      apiRequest<PatientAnalytics>(`/api/analytics/patient${q}`),
    ]);
    setNotifications(notifRes.notifications);
    setAnalytics(anaRes);
  }, [selectedPatientId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const triggerLevel = async (level: 1 | 2 | 3) => {
    const medicine = "Metformin Hydrochloride 500 mg";
    const instructions = "Take with meal per authorised prescription.";

    playReminderTone(level);
    triggerHaptic(level);

    const speechText =
      level === 1
        ? `Reminder: It is time to take ${medicine}. ${instructions}`
        : level === 2
        ? `Repeated reminder: ${medicine} has not been confirmed after ${waitMinutes} minutes.`
        : `Caregiver alert: ${medicine} remains unconfirmed. Escalating to authorised caregiver.`;

    if (voiceReminders) speakReminder(speechText);
    await sendBrowserNotification(`MediTrack Level ${level} Reminder`, speechText);

    setActivePrompt({ level, medicine, instructions });

    await apiRequest("/api/notifications/trigger", {
      method: "POST",
      body: JSON.stringify({
        patientId: selectedPatientId,
        level,
        type:
          level === 1
            ? "Normal Reminder"
            : level === 2
            ? "Repeated Reminder"
            : "Caregiver Escalation",
        message: speechText,
      }),
    });

    setFeedback(`Level ${level} multimodal reminder dispatched and logged.`);
    await loadData();
    onRefreshNotifications();
  };

  const handleAcknowledge = async (id: number) => {
    await apiRequest(`/api/notifications/${id}/read`, { method: "PUT" });
    await loadData();
    onRefreshNotifications();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900">
          Intelligent Smart Reminder Centre
        </h1>
        <p className="text-sm text-slate-600">
          Adaptive 3-level escalation engine combining audio chimes, voice prompts,
          browser notifications, and caregiver escalation.
        </p>
      </div>

      {/* Clinical Safety Rule */}
      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 flex items-start gap-2.5">
        <ShieldAlert className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
        <span>
          <strong>Medication Safety Rule:</strong> Never double or take an extra dose
          after a missed medication event. Follow your prescriber&apos;s missed-dose
          instructions.
        </span>
      </div>

      {feedback && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-900">
          {feedback}
        </div>
      )}

      {/* Active Interactive Reminder Simulation Card */}
      {activePrompt && (
        <div className="surface-card rounded-xl border border-slate-900 bg-slate-900 text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-teal-400">
              Active Level {activePrompt.level} Reminder
            </p>
            <h2 className="font-display text-lg font-bold">
              {activePrompt.medicine}
            </h2>
            <p className="text-xs text-slate-300">{activePrompt.instructions}</p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setActivePrompt(null);
                setFeedback("Reminder confirmed and dismissed.");
              }}
              className="rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-500"
            >
              Confirm Dose Taken
            </button>
            <button
              type="button"
              onClick={() => setActivePrompt(null)}
              className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* 3-Level Controls + Personalized Timing Intelligence */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="surface-card rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center gap-2 text-teal-700">
            <Bell className="h-5 w-5" />
            <h2 className="font-display text-base font-bold text-slate-900">
              Level 1 · Normal Reminder
            </h2>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Triggered at prescribed time with audio chime, voice announcement, browser
            alert, and intake confirmation buttons.
          </p>
          <button
            type="button"
            onClick={() => triggerLevel(1)}
            className="w-full rounded-lg bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-700"
          >
            Trigger Level 1 Reminder
          </button>
        </div>

        <div className="surface-card rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center gap-2 text-amber-700">
            <BellRing className="h-5 w-5" />
            <h2 className="font-display text-base font-bold text-slate-900">
              Level 2 · Repeated Reminder
            </h2>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Fires if unconfirmed after waiting period ({waitMinutes} min). Sends
            persistent in-app warning and repeated audio prompt.
          </p>
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-600">Wait Window:</span>
            <select
              value={waitMinutes}
              onChange={(e) => setWaitMinutes(Number(e.target.value))}
              className="rounded-md border border-slate-300 px-2 py-1 bg-white font-mono"
            >
              <option value={10}>10 min</option>
              <option value={15}>15 min</option>
              <option value={30}>30 min</option>
            </select>
          </div>
          <button
            type="button"
            onClick={() => triggerLevel(2)}
            className="w-full rounded-lg bg-amber-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-amber-700"
          >
            Trigger Level 2 Escalation
          </button>
        </div>

        <div className="surface-card rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center gap-2 text-red-700">
            <Smartphone className="h-5 w-5" />
            <h2 className="font-display text-base font-bold text-slate-900">
              Level 3 · Caregiver Alert
            </h2>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Escalates unconfirmed doses to the authorised caregiver, logs missed event,
            and updates ML prediction risk features.
          </p>
          <button
            type="button"
            onClick={() => triggerLevel(3)}
            className="w-full rounded-lg bg-red-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-700"
          >
            Trigger Level 3 Caregiver Alert
          </button>
        </div>
      </div>

      {/* Personalized Reminder Intelligence */}
      {analytics && (
        <div className="surface-card rounded-xl border border-sky-200 bg-sky-50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-bold text-sky-900">
              Personalized Reminder Timing Intelligence
            </p>
            <p className="text-xs text-sky-800">{analytics.personalizedSuggestion}</p>
          </div>
          <button
            type="button"
            onClick={() => speakReminder(analytics.personalizedSuggestion)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-sky-300 px-3.5 py-2 text-xs font-semibold text-sky-900 hover:bg-sky-100 shrink-0"
          >
            <Volume2 className="h-3.5 w-3.5" />
            Speak Insight
          </button>
        </div>
      )}

      {/* Notification Feed */}
      <div className="surface-card rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-slate-900">
            Notification & Escalation Log
          </h2>
          <span className="text-xs text-slate-500 tabular-nums">
            {notifications.length} records
          </span>
        </div>
        <div className="divide-y divide-slate-100">
          {notifications.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No notifications recorded yet.
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.notification_id}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-slate-900">
                      {n.notification_type}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="font-mono text-slate-600">Level {n.level}</span>
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-600">{n.patient_name}</span>
                    <span className="text-slate-400">·</span>
                    <span className="font-mono text-slate-400">{n.created_at}</span>
                  </div>
                  <p className="text-sm text-slate-700">{n.notification_message}</p>
                </div>

                <div className="shrink-0">
                  {n.notification_status === "Acknowledged" ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Acknowledged
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleAcknowledge(n.notification_id)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                    >
                      Acknowledge
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

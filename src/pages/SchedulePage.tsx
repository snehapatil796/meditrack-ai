import React, { useCallback, useEffect, useState } from "react";
import { Check, Clock, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";
import { DoseLog, ScheduleItem } from "../types";
import { DoseStatusIndicator } from "../components/StatusLabel";

interface SchedulePageProps {
  defaultTab?: "schedule" | "history";
}

export default function SchedulePage({
  defaultTab = "schedule",
}: SchedulePageProps) {
  const { selectedPatientId } = useAuth();
  const [viewMode, setViewMode] = useState<"daily" | "weekly" | "monthly">(
    defaultTab === "history" ? "monthly" : "daily"
  );
  const [schedules, setSchedules] = useState<ScheduleItem[]>([]);
  const [logs, setLogs] = useState<DoseLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const loadSchedule = useCallback(async () => {
    setLoading(true);
    try {
      const days = viewMode === "daily" ? 1 : viewMode === "weekly" ? 7 : 30;
      const q = selectedPatientId ? `&patientId=${selectedPatientId}` : "";
      const res = await apiRequest<{ schedules: ScheduleItem[]; logs: DoseLog[] }>(
        `/api/schedule?days=${days}${q}`
      );
      setSchedules(res.schedules);
      setLogs(res.logs);
    } finally {
      setLoading(false);
    }
  }, [selectedPatientId, viewMode]);

  useEffect(() => {
    loadSchedule();
  }, [loadSchedule]);

  const handleDoseAction = async (
    item: ScheduleItem,
    statusOverride?: "Taken on time" | "Taken late" | "Missed"
  ) => {
    const res = await apiRequest<{ doseStatus: string; responseMinutes: number }>(
      "/api/doses/confirm",
      {
        method: "POST",
        body: JSON.stringify({
          scheduleId: item.schedule_id,
          medicationId: item.medication_id,
          statusOverride,
        }),
      }
    );
    setActionMessage(
      `${item.medicine_name} recorded as ${res.doseStatus} (response delta ${res.responseMinutes} min).`
    );
    await loadSchedule();
  };

  const todayIso = new Date().toISOString().slice(0, 10);
  const filteredSchedules = schedules.filter((s) => {
    if (viewMode === "daily" && s.schedule_date !== todayIso) return false;
    if (statusFilter !== "All" && s.status !== statusFilter) return false;
    return true;
  });

  // Group by date for weekly/monthly visual calendar
  const groupedByDate = filteredSchedules.reduce<Record<string, ScheduleItem[]>>(
    (acc, item) => {
      if (!acc[item.schedule_date]) acc[item.schedule_date] = [];
      acc[item.schedule_date].push(item);
      return acc;
    },
    {}
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            {defaultTab === "history"
              ? "Medication History & Time Audit"
              : "Smart Medication Scheduler"}
          </h1>
          <p className="text-sm text-slate-600">
            Compares prescribed schedule time against actual intake confirmation across
            daily, weekly, and monthly views.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
          {(["daily", "weekly", "monthly"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setViewMode(m)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md capitalize transition-colors ${
                viewMode === m
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {actionMessage && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-900">
          {actionMessage}
        </div>
      )}

      {/* Status Filter */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
        {["All", "Taken on time", "Taken late", "Missed", "Upcoming"].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
              statusFilter === st
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {/* Calendar View */}
      {loading ? (
        <div className="h-64 rounded-xl border border-slate-200 bg-white animate-pulse" />
      ) : (
        <div className="space-y-4">
          {Object.keys(groupedByDate).length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No scheduled entries match this filter.
            </div>
          ) : (
            Object.entries(groupedByDate)
              .sort(([a], [b]) => b.localeCompare(a))
              .slice(0, viewMode === "daily" ? 1 : viewMode === "weekly" ? 7 : 30)
              .map(([dateStr, items]) => (
                <div
                  key={dateStr}
                  className="surface-card rounded-xl border border-slate-200 bg-white overflow-hidden"
                >
                  <div className="bg-slate-50 border-b border-slate-200 px-5 py-3 flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-slate-800">
                      {dateStr === todayIso ? `${dateStr} (Today)` : dateStr}
                    </span>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {items.length} scheduled doses
                    </span>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {items.map((item) => (
                      <div
                        key={item.schedule_id}
                        className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums">
                            {item.scheduled_time}
                          </span>
                          <span className="text-sm font-semibold text-slate-900">
                            {item.medicine_name}
                          </span>
                          <span className="text-xs text-slate-500">
                            · {item.prescribed_dosage}
                          </span>
                        </div>

                        <div className="flex items-center gap-3">
                          <DoseStatusIndicator status={item.status} />
                          {item.status === "Upcoming" && (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleDoseAction(item)}
                                className="inline-flex items-center gap-1 rounded-md bg-teal-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-teal-700"
                              >
                                <Check className="h-3 w-3" />
                                Take
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDoseAction(item, "Taken late")}
                                className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-800"
                              >
                                <Clock className="h-3 w-3" />
                                Late
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDoseAction(item, "Missed")}
                                className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 py-1 text-xs font-semibold text-red-700"
                              >
                                <X className="h-3 w-3" />
                                Miss
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))
          )}
        </div>
      )}

      {/* Detailed Dose Comparison History Log */}
      <div className="surface-card rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="font-display text-base font-bold text-slate-900">
            Scheduled vs. Actual Intake History
          </h2>
          <p className="text-xs text-slate-500">
            Records exact confirmation delay and reminder response time for ML risk
            scoring.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Medicine</th>
                <th className="py-3 px-4">Scheduled Time</th>
                <th className="py-3 px-4">Actual Confirmation</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Response Delay</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {logs.slice(0, 40).map((log) => (
                <tr key={log.log_id} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-semibold text-slate-900">
                    {log.medicine_name}{" "}
                    <span className="font-normal text-slate-500">
                      · {log.prescribed_dosage}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-600 tabular-nums">
                    {log.scheduled_time}
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-600 tabular-nums">
                    {log.actual_time ?? "Not confirmed"}
                  </td>
                  <td className="py-3 px-4">
                    <DoseStatusIndicator status={log.dose_status} />
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-slate-700 tabular-nums">
                    {log.dose_status === "Missed"
                      ? "Expired"
                      : `${log.reminder_response_time} min`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

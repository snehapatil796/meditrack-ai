import React, { useCallback, useEffect, useState } from "react";
import { Download, Printer, Stethoscope } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useAuth } from "../context/AuthContext";
import { apiRequest, getAuthToken } from "../services/api";
import { PatientAnalytics } from "../types";

export default function AnalyticsReportsPage() {
  const { selectedPatientId } = useAuth();
  const [analytics, setAnalytics] = useState<PatientAnalytics | null>(null);
  const [loading, setLoading] = useState(true);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const q = selectedPatientId ? `?patientId=${selectedPatientId}` : "";
      const res = await apiRequest<PatientAnalytics>(`/api/analytics/patient${q}`);
      setAnalytics(res);
    } finally {
      setLoading(false);
    }
  }, [selectedPatientId]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const handleDownloadCsv = async () => {
    const q = selectedPatientId ? `?patientId=${selectedPatientId}` : "";
    const token = getAuthToken();
    const res = await fetch(`/api/reports/export-csv${q}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    const csvText = await res.text();
    const blob = new Blob([csvText], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `meditrack_adherence_report_patient_${analytics?.patientId ?? 1}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading || !analytics) {
    return (
      <div className="space-y-6">
        <div className="h-44 rounded-xl border border-slate-200 bg-white animate-pulse" />
        <div className="h-72 rounded-xl border border-slate-200 bg-white animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Adherence Analytics & Clinical Reports
          </h1>
          <p className="text-sm text-slate-600">
            7, 30, and 90-day Adherence Trend Analyser, White-Coat Adherence
            Detection, and downloadable reports.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" />
            Print / Save PDF
          </button>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
          >
            <Download className="h-4 w-4" />
            Download CSV
          </button>
        </div>
      </div>

      {/* 7 / 30 / 90 Day Trend Analyser Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="surface-card rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs text-slate-500">7-Day Adherence</p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {analytics.windowTrends.days7}%
          </p>
        </div>
        <div className="surface-card rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs text-slate-500">30-Day Adherence</p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {analytics.windowTrends.days30}%
          </p>
        </div>
        <div className="surface-card rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs text-slate-500">90-Day Adherence</p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {analytics.windowTrends.days90}%
          </p>
        </div>
        <div className="surface-card rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs text-slate-500">Total Doses Logged</p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {analytics.stats.totalLogs}
          </p>
        </div>
      </div>

      {/* White Coat Adherence Detection */}
      <div className="surface-card rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Stethoscope className="h-5 w-5 text-teal-600" />
            <h2 className="font-display text-lg font-bold text-slate-900">
              White Coat Adherence Detection
            </h2>
          </div>
          <span
            className={`text-xs font-bold ${
              analytics.whiteCoatDetection.detected
                ? "text-amber-700"
                : "text-emerald-700"
            }`}
          >
            {analytics.whiteCoatDetection.detected
              ? "Pre-Appointment Spike Detected"
              : "Steady Non-Fluctuating Pattern"}
          </span>
        </div>

        <p className="text-sm text-slate-700">
          {analytics.whiteCoatDetection.summary}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          <div className="rounded-lg bg-slate-50 border border-slate-200 p-4">
            <p className="text-xs text-slate-500">Last Clinic Appointment</p>
            <p className="mt-1 font-mono text-base font-semibold text-slate-900">
              {analytics.whiteCoatDetection.lastAppointmentDate}
            </p>
          </div>
          <div className="rounded-lg bg-slate-50 border border-slate-200 p-4">
            <p className="text-xs text-slate-500">Adherence Around Visit (±4d)</p>
            <p className="mt-1 font-mono text-base font-semibold text-teal-700 tabular-nums">
              {analytics.whiteCoatDetection.aroundAppointmentRate}%
            </p>
          </div>
          <div className="rounded-lg bg-slate-50 border border-slate-200 p-4">
            <p className="text-xs text-slate-500">Routine Baseline Adherence</p>
            <p className="mt-1 font-mono text-base font-semibold text-slate-900 tabular-nums">
              {analytics.whiteCoatDetection.baselineRate}%
            </p>
          </div>
        </div>
      </div>

      {/* Charts: Daily Adherence Rate & High-Risk Time Periods */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 surface-card rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="font-display text-base font-bold text-slate-900">
            Daily Adherence Trajectory
          </h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={analytics.dailyTrends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11, fill: "#64748B" }}
                  tickFormatter={(v: string) => v.slice(5)}
                />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "#64748B" }} unit="%" />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="adherenceRate"
                  name="Adherence %"
                  stroke="#0D9488"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 surface-card rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="font-display text-base font-bold text-slate-900">
            High-Risk Medication Periods (Late + Missed %)
          </h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.periodRisk}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="period" tick={{ fontSize: 12, fill: "#334155" }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "#64748B" }} unit="%" />
                <Tooltip />
                <Bar dataKey="riskRate" name="Non-Adherence Risk %" radius={[6, 6, 0, 0]}>
                  {analytics.periodRisk.map((entry, idx) => (
                    <Cell
                      key={idx}
                      fill={
                        entry.riskRate >= 40
                          ? "#DC2626"
                          : entry.riskRate >= 20
                          ? "#D97706"
                          : "#0D9488"
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}

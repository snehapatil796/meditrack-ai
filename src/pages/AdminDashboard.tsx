import React, { useCallback, useEffect, useState } from "react";
import { RefreshCw, Shield, Users } from "lucide-react";
import { apiRequest } from "../services/api";
import { AdherenceClass, UserRole } from "../types";
import { AdherenceClassLabel } from "../components/StatusLabel";

interface AdminOverview {
  users: {
    user_id: number;
    name: string;
    email: string;
    role: UserRole;
    phone: string;
    created_at: string;
  }[];
  patientSummaries: {
    patientId: number;
    name: string;
    email: string;
    ageGroup: string;
    patientType: string;
    adherencePercentage: number;
    predictedClass: AdherenceClass;
    riskLevel: string;
    missedCount: number;
    lateCount: number;
    onTimeCount: number;
  }[];
  overallAdherence: number;
  highRiskCount: number;
  moderateRiskCount: number;
  goodCount: number;
  auditLogs: {
    audit_id: number;
    actor_name: string | null;
    actor_role: string | null;
    action: string;
    details: string;
    created_at: string;
  }[];
}

export default function AdminDashboard() {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [retraining, setRetraining] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<AdminOverview>("/api/admin/overview");
      setData(res);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleRoleChange = async (userId: number, role: UserRole) => {
    await apiRequest(`/api/admin/users/${userId}/role`, {
      method: "PUT",
      body: JSON.stringify({ role }),
    });
    setNotice("User role updated.");
    await loadOverview();
  };

  const handleRetrain = async () => {
    setRetraining(true);
    setNotice(null);
    try {
      await apiRequest("/api/ml/retrain", { method: "POST" });
      setNotice("Decision Tree & Random Forest models retrained on 600-record dataset.");
      await loadOverview();
    } finally {
      setRetraining(false);
    }
  };

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <div className="h-32 rounded-xl border border-slate-200 bg-white animate-pulse" />
        <div className="h-64 rounded-xl border border-slate-200 bg-white animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Admin & Healthcare Professional Console
          </h1>
          <p className="text-sm text-slate-600">
            System-wide adherence statistics, user role governance, ML prediction
            monitoring, and activity audit logs.
          </p>
        </div>

        <button
          type="button"
          disabled={retraining}
          onClick={handleRetrain}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 w-fit"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${retraining ? "animate-spin" : ""}`} />
          {retraining ? "Retraining Models..." : "Retrain ML Models"}
        </button>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
        </div>
      )}

      {/* System KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="surface-card rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs text-slate-500">Overall Cohort Adherence</p>
          <p className="mt-1 font-mono text-3xl font-bold text-slate-900 tabular-nums">
            {data.overallAdherence}%
          </p>
        </div>
        <div className="surface-card rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs text-slate-500">Good Adherence Patients</p>
          <p className="mt-1 font-mono text-3xl font-bold text-emerald-700 tabular-nums">
            {data.goodCount}
          </p>
        </div>
        <div className="surface-card rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs text-slate-500">Moderate Risk Patients</p>
          <p className="mt-1 font-mono text-3xl font-bold text-amber-700 tabular-nums">
            {data.moderateRiskCount}
          </p>
        </div>
        <div className="surface-card rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs text-slate-500">High Risk (Poor Adherence)</p>
          <p className="mt-1 font-mono text-3xl font-bold text-red-700 tabular-nums">
            {data.highRiskCount}
          </p>
        </div>
      </div>

      {/* Patient Adherence Prediction Report Table */}
      <div className="surface-card rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2">
          <Users className="h-4 w-4 text-teal-600" />
          <h2 className="font-display text-base font-bold text-slate-900">
            Registered Patients & Prediction Summary
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Patient</th>
                <th className="py-3 px-4">Profile</th>
                <th className="py-3 px-4 text-right">Adherence %</th>
                <th className="py-3 px-4 text-right">On-Time / Late / Missed</th>
                <th className="py-3 px-4">ML Classification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.patientSummaries.map((p) => (
                <tr key={p.patientId} className="hover:bg-slate-50">
                  <td className="py-3 px-4">
                    <p className="font-semibold text-slate-900">{p.name}</p>
                    <p className="text-xs text-slate-500">{p.email}</p>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600">
                    {p.patientType} · {p.ageGroup}
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">
                    {p.adherencePercentage}%
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs text-slate-600 tabular-nums">
                    {p.onTimeCount} / {p.lateCount} / {p.missedCount}
                  </td>
                  <td className="py-3 px-4">
                    <AdherenceClassLabel cls={p.predictedClass} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* User Accounts & System Activity Audit Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 surface-card rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2">
            <Shield className="h-4 w-4 text-teal-600" />
            <h2 className="font-display text-base font-bold text-slate-900">
              User Accounts ({data.users.length})
            </h2>
          </div>
          <div className="divide-y divide-slate-100">
            {data.users.map((u) => (
              <div
                key={u.user_id}
                className="px-5 py-3.5 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 truncate">{u.name}</p>
                  <p className="text-slate-500 truncate">{u.email}</p>
                </div>
                <select
                  value={u.role}
                  onChange={(e) =>
                    handleRoleChange(u.user_id, e.target.value as UserRole)
                  }
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium"
                >
                  <option value="patient">patient</option>
                  <option value="caregiver">caregiver</option>
                  <option value="admin">admin</option>
                </select>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 surface-card rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="font-display text-base font-bold text-slate-900">
              System Activity Audit Log
            </h2>
          </div>
          <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
            {data.auditLogs.map((log) => (
              <div key={log.audit_id} className="px-5 py-3 text-xs space-y-0.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-semibold text-slate-800">
                    {log.action}
                  </span>
                  <span className="font-mono text-slate-400">{log.created_at}</span>
                </div>
                <p className="text-slate-600">
                  {log.actor_name ? `${log.actor_name}: ` : ""}
                  {log.details}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

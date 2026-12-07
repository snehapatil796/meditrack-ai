import React, { useEffect, useState } from "react";
import { Eye, Save, Volume2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";
import { PatientProfile } from "../types";

export default function ProfileSettingsPage() {
  const {
    user,
    accessibilityMode,
    setAccessibilityMode,
    highContrast,
    setHighContrast,
    voiceReminders,
    setVoiceReminders,
  } = useAuth();

  const [name, setName] = useState(user?.name || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [ageGroup, setAgeGroup] = useState("65+");
  const [patientType, setPatientType] = useState("Elderly");
  const [forgetfulness, setForgetfulness] = useState("Occasional");
  const [socioeconomicFactor, setSocioeconomicFactor] = useState("Medium");
  const [conditionFactor, setConditionFactor] = useState("Chronic Multiple");
  const [healthSystemFactor, setHealthSystemFactor] = useState("Good Support");
  const [nextAppointmentDate, setNextAppointmentDate] = useState("");
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      const res = await apiRequest<{
        user: { name: string; phone: string };
        patientProfile: PatientProfile | null;
      }>("/api/auth/profile");
      setName(res.user.name);
      setPhone(res.user.phone || "");
      if (res.patientProfile) {
        setAgeGroup(res.patientProfile.age_group);
        setPatientType(res.patientProfile.patient_type);
        setForgetfulness(res.patientProfile.forgetfulness);
        setSocioeconomicFactor(res.patientProfile.socioeconomic_factor);
        setConditionFactor(res.patientProfile.condition_factor);
        setHealthSystemFactor(res.patientProfile.health_system_factor);
        setNextAppointmentDate(res.patientProfile.next_appointment_date || "");
      }
    };
    load();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedMsg(null);
    await apiRequest("/api/auth/profile", {
      method: "PUT",
      body: JSON.stringify({
        name,
        phone,
        ageGroup,
        patientType,
        forgetfulness,
        socioeconomicFactor,
        conditionFactor,
        healthSystemFactor,
        nextAppointmentDate,
      }),
    });
    setSavedMsg("Profile and clinical factors saved.");
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900">
          Profile & Accessibility Settings
        </h1>
        <p className="text-sm text-slate-600">
          Manage your account details, elderly accessibility preferences, and clinical
          profile attributes.
        </p>
      </div>

      {savedMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {savedMsg}
        </div>
      )}

      {/* Accessibility Mode Panel */}
      <div className="surface-card rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex items-center gap-2 text-slate-900">
          <Eye className="h-5 w-5 text-teal-600" />
          <h2 className="font-display text-lg font-bold">
            Elderly & Accessibility Mode
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="flex items-center justify-between rounded-lg border border-slate-200 p-4 cursor-pointer">
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Large Fonts & Buttons
              </p>
              <p className="text-xs text-slate-500">Increases base text & touch targets</p>
            </div>
            <input
              type="checkbox"
              checked={accessibilityMode}
              onChange={(e) => setAccessibilityMode(e.target.checked)}
              className="h-5 w-5 text-teal-600"
            />
          </label>

          <label className="flex items-center justify-between rounded-lg border border-slate-200 p-4 cursor-pointer">
            <div>
              <p className="text-sm font-semibold text-slate-900">High Contrast</p>
              <p className="text-xs text-slate-500">Sharp dark borders on white canvas</p>
            </div>
            <input
              type="checkbox"
              checked={highContrast}
              onChange={(e) => setHighContrast(e.target.checked)}
              className="h-5 w-5 text-teal-600"
            />
          </label>

          <label className="flex items-center justify-between rounded-lg border border-slate-200 p-4 cursor-pointer">
            <div className="flex items-center gap-2">
              <Volume2 className="h-4 w-4 text-teal-600" />
              <div>
                <p className="text-sm font-semibold text-slate-900">Voice Reminders</p>
                <p className="text-xs text-slate-500">Spoken medication instructions</p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={voiceReminders}
              onChange={(e) => setVoiceReminders(e.target.checked)}
              className="h-5 w-5 text-teal-600"
            />
          </label>
        </div>
      </div>

      {/* Account & Clinical Profile Form */}
      <form
        onSubmit={handleSave}
        className="surface-card rounded-xl border border-slate-200 bg-white p-6 space-y-5"
      >
        <h2 className="font-display text-lg font-bold text-slate-900">
          Account & Medication Profile
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Full Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Phone Number
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>

          {user?.role === "patient" && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Age Group
                </label>
                <select
                  value={ageGroup}
                  onChange={(e) => setAgeGroup(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm bg-white"
                >
                  <option value="0-17">0-17</option>
                  <option value="18-44">18-44</option>
                  <option value="45-64">45-64</option>
                  <option value="65+">65+</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Patient Type
                </label>
                <select
                  value={patientType}
                  onChange={(e) => setPatientType(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm bg-white"
                >
                  <option value="Elderly">Elderly</option>
                  <option value="Pediatric Dependent">Pediatric Dependent</option>
                  <option value="Chronic Care">Chronic Care</option>
                  <option value="Adult Routine">Adult Routine</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Forgetfulness Indicator
                </label>
                <select
                  value={forgetfulness}
                  onChange={(e) => setForgetfulness(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm bg-white"
                >
                  <option value="Low">Low</option>
                  <option value="Occasional">Occasional</option>
                  <option value="Frequent">Frequent</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Next Clinic Appointment
                </label>
                <input
                  type="date"
                  value={nextAppointmentDate}
                  onChange={(e) => setNextAppointmentDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-mono"
                />
              </div>
            </>
          )}
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
          >
            <Save className="h-4 w-4" />
            Save Profile
          </button>
        </div>
      </form>
    </div>
  );
}

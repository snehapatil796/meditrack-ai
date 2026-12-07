import React, { useState } from "react";
import { ArrowLeft, KeyRound, ShieldCheck, UserPlus } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";
import { UserRole } from "../types";

interface AuthPagesProps {
  initialMode: "login" | "register" | "forgot";
  onBackLanding: () => void;
  onSuccess: () => void;
}

export default function AuthPages({
  initialMode,
  onBackLanding,
  onSuccess,
}: AuthPagesProps) {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<"login" | "register" | "forgot">(initialMode);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<UserRole>("patient");
  const [ageGroup, setAgeGroup] = useState("65+");
  const [patientType, setPatientType] = useState("Elderly");

  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [demoCodeDisplay, setDemoCodeDisplay] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(email, password);
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemo = async (demoEmail: string, demoPass: string) => {
    setError(null);
    setLoading(true);
    try {
      await login(demoEmail, demoPass);
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Demo login failed");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await register({
        name,
        email,
        password,
        role,
        phone,
        ageGroup,
        patientType,
      });
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMessage(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ message: string; demoVerificationCode?: string }>(
        "/api/auth/forgot-password",
        {
          method: "POST",
          body: JSON.stringify({ email }),
        }
      );
      setStatusMessage(res.message);
      if (res.demoVerificationCode) {
        setDemoCodeDisplay(res.demoVerificationCode);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reset request failed");
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ message: string }>("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ email, code: resetCode, newPassword }),
      });
      setStatusMessage(res.message);
      setDemoCodeDisplay(null);
      setMode("login");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reset password");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-6">
      <div className="mx-auto w-full max-w-4xl">
        <button
          type="button"
          onClick={onBackLanding}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 mb-6"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to MediTrack AI Home
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-12 rounded-2xl border border-slate-200 bg-white overflow-hidden">
          {/* Left Context & Sample Accounts */}
          <div className="lg:col-span-5 bg-slate-900 text-slate-100 p-8 flex flex-col justify-between space-y-8">
            <div>
              <p className="font-display text-xl font-bold text-white">MediTrack AI</p>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                Role-based clinical workspace supporting Patients, Caregivers, and
                Healthcare Administrators.
              </p>

              <div className="mt-8 space-y-3">
                <p className="text-xs font-semibold text-teal-400">
                  Sample Test Accounts (1-Click Sign In)
                </p>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleQuickDemo("patient@meditrack.ai", "Patient@123")}
                  className="w-full rounded-xl border border-slate-700 bg-slate-800/80 p-3.5 text-left hover:border-teal-500 transition-colors"
                >
                  <p className="text-sm font-semibold text-white">
                    Patient · Margaret Vance (65+)
                  </p>
                  <p className="text-xs font-mono text-slate-400 mt-0.5">
                    patient@meditrack.ai · Moderate Risk
                  </p>
                </button>

                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleQuickDemo("caregiver@meditrack.ai", "Caregiver@123")}
                  className="w-full rounded-xl border border-slate-700 bg-slate-800/80 p-3.5 text-left hover:border-teal-500 transition-colors"
                >
                  <p className="text-sm font-semibold text-white">
                    Caregiver · Sarah Jenkins, RN
                  </p>
                  <p className="text-xs font-mono text-slate-400 mt-0.5">
                    caregiver@meditrack.ai · Monitors 3 Patients
                  </p>
                </button>

                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleQuickDemo("admin@meditrack.ai", "Admin@123")}
                  className="w-full rounded-xl border border-slate-700 bg-slate-800/80 p-3.5 text-left hover:border-teal-500 transition-colors"
                >
                  <p className="text-sm font-semibold text-white">
                    Admin · Dr. Evelyn Reed, MD
                  </p>
                  <p className="text-xs font-mono text-slate-400 mt-0.5">
                    admin@meditrack.ai · Full System & ML Control
                  </p>
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-400 pt-4 border-t border-slate-800">
              <ShieldCheck className="h-4 w-4 text-teal-400 shrink-0" />
              <span>Scrypt salted password hashing & role-verified API access</span>
            </div>
          </div>

          {/* Right Form Panel */}
          <div className="lg:col-span-7 p-8 lg:p-10">
            <div className="flex items-center gap-2 p-1 bg-slate-100 rounded-lg mb-6 w-fit">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError(null);
                }}
                className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                  mode === "login"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setError(null);
                }}
                className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                  mode === "register"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Register
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("forgot");
                  setError(null);
                }}
                className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                  mode === "forgot"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Reset Password
              </button>
            </div>

            {error && (
              <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}

            {statusMessage && (
              <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                {statusMessage}
                {demoCodeDisplay && (
                  <p className="mt-1 font-mono font-semibold">
                    Verification Code: {demoCodeDisplay}
                  </p>
                )}
              </div>
            )}

            {mode === "login" && (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <h1 className="font-display text-2xl font-bold text-slate-900">
                    Sign In to MediTrack AI
                  </h1>
                  <p className="mt-1 text-sm text-slate-600">
                    Enter your credentials or select a sample account on the left.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="patient@meditrack.ai"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setMode("forgot")}
                    className="text-xs font-medium text-teal-700 hover:underline"
                  >
                    Forgot password?
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="rounded-lg bg-teal-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50 transition-colors"
                  >
                    {loading ? "Signing In..." : "Sign In"}
                  </button>
                </div>
              </form>
            )}

            {mode === "register" && (
              <form onSubmit={handleRegister} className="space-y-4">
                <div>
                  <h1 className="font-display text-2xl font-bold text-slate-900 flex items-center gap-2">
                    <UserPlus className="h-5 w-5 text-teal-600" />
                    Create MediTrack Account
                  </h1>
                  <p className="mt-1 text-sm text-slate-600">
                    Select your role to configure personalized medication and monitoring
                    tools.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Evelyn Carter"
                      className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Role
                    </label>
                    <select
                      value={role}
                      onChange={(e) => setRole(e.target.value as UserRole)}
                      className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm bg-white focus:border-teal-600 focus:outline-none"
                    >
                      <option value="patient">Patient</option>
                      <option value="caregiver">Caregiver</option>
                      <option value="admin">Admin / Healthcare Professional</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Phone Number
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+1-555-0190"
                      className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                </div>

                {role === "patient" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Age Group
                      </label>
                      <select
                        value={ageGroup}
                        onChange={(e) => setAgeGroup(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm bg-white focus:border-teal-600 focus:outline-none"
                      >
                        <option value="0-17">0-17 (Pediatric)</option>
                        <option value="18-44">18-44</option>
                        <option value="45-64">45-64</option>
                        <option value="65+">65+ (Senior)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Patient Care Type
                      </label>
                      <select
                        value={patientType}
                        onChange={(e) => setPatientType(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm bg-white focus:border-teal-600 focus:outline-none"
                      >
                        <option value="Elderly">Elderly</option>
                        <option value="Pediatric Dependent">Pediatric Dependent</option>
                        <option value="Chronic Care">Chronic Care</option>
                        <option value="Adult Routine">Adult Routine</option>
                      </select>
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Password (min 6 characters)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Create a secure password"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={loading}
                    className="rounded-lg bg-teal-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50 transition-colors"
                  >
                    {loading ? "Creating Account..." : "Register Account"}
                  </button>
                </div>
              </form>
            )}

            {mode === "forgot" && (
              <div className="space-y-5">
                <div>
                  <h1 className="font-display text-2xl font-bold text-slate-900 flex items-center gap-2">
                    <KeyRound className="h-5 w-5 text-teal-600" />
                    Reset Account Password
                  </h1>
                  <p className="mt-1 text-sm text-slate-600">
                    Generate a verification code and set a new password.
                  </p>
                </div>

                <form onSubmit={handleRequestReset} className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Registered Email
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="patient@meditrack.ai"
                        className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={loading}
                        className="rounded-lg border border-slate-300 bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-200 whitespace-nowrap"
                      >
                        Send Code
                      </button>
                    </div>
                  </div>
                </form>

                <form
                  onSubmit={handleCompleteReset}
                  className="space-y-3 pt-4 border-t border-slate-200"
                >
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      6-Digit Verification Code
                    </label>
                    <input
                      type="text"
                      required
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value)}
                      placeholder="123456"
                      className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm font-mono focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      New Password
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                  <div className="flex justify-end pt-1">
                    <button
                      type="submit"
                      disabled={loading}
                      className="rounded-lg bg-teal-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
                    >
                      Update Password
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

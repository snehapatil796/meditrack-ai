import React, { useState } from "react";
import {
  Activity,
  BarChart3,
  Bell,
  Brain,
  Calendar,
  Cpu,
  Eye,
  HeartPulse,
  History,
  LogOut,
  Menu,
  Pill,
  Settings,
  Shield,
  Users,
  Volume2,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useSmartSound } from "../hooks/useSmartSound";

export type AppPageId =
  | "dashboard"
  | "medications"
  | "schedule"
  | "prediction"
  | "reminders"
  | "caregiver"
  | "history"
  | "analytics"
  | "iot"
  | "admin"
  | "profile";

interface LayoutShellProps {
  activePage: AppPageId;
  onNavigate: (page: AppPageId) => void;
  unreadCount: number;
  children: React.ReactNode;
}

export default function LayoutShell({
  activePage,
  onNavigate,
  unreadCount,
  children,
}: LayoutShellProps) {
  const {
    user,
    logout,
    accessibilityMode,
    setAccessibilityMode,
    highContrast,
    setHighContrast,
    setVoiceReminders,
  } = useAuth();
  const { speakReminder, playReminderTone } = useSmartSound();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (!user) return null;

  const avatarSrc =
    user.role === "admin"
      ? "/src/assets/images/avatar_doctor_admin_1796654503778.jpg"
      : user.role === "caregiver"
      ? "/src/assets/images/avatar_caregiver_nurse_1796654502500.jpg"
      : "/src/assets/images/avatar_patient_elderly_1796654503332.jpg";

  const navItems: { id: AppPageId; label: string; icon: React.ReactNode; roles: string[] }[] = [
    {
      id: "dashboard",
      label: user.role === "caregiver" ? "Caregiver Hub" : user.role === "admin" ? "Clinical Overview" : "Patient Dashboard",
      icon: <HeartPulse className="h-4 w-4" />,
      roles: ["patient", "caregiver", "admin"],
    },
    {
      id: "medications",
      label: "Medications & Refills",
      icon: <Pill className="h-4 w-4" />,
      roles: ["patient", "caregiver", "admin"],
    },
    {
      id: "schedule",
      label: "Medication Schedule",
      icon: <Calendar className="h-4 w-4" />,
      roles: ["patient", "caregiver", "admin"],
    },
    {
      id: "prediction",
      label: "ML Risk Prediction",
      icon: <Brain className="h-4 w-4" />,
      roles: ["patient", "caregiver", "admin"],
    },
    {
      id: "reminders",
      label: unreadCount > 0 ? `Reminder Centre (${unreadCount})` : "Reminder Centre",
      icon: <Bell className="h-4 w-4" />,
      roles: ["patient", "caregiver", "admin"],
    },
    {
      id: "caregiver",
      label: "Caregiver Monitor",
      icon: <Users className="h-4 w-4" />,
      roles: ["caregiver", "admin"],
    },
    {
      id: "history",
      label: "Medication History",
      icon: <History className="h-4 w-4" />,
      roles: ["patient", "caregiver", "admin"],
    },
    {
      id: "analytics",
      label: "Analytics & Reports",
      icon: <BarChart3 className="h-4 w-4" />,
      roles: ["patient", "caregiver", "admin"],
    },
    {
      id: "iot",
      label: "IoT Dispenser Sim",
      icon: <Cpu className="h-4 w-4" />,
      roles: ["patient", "caregiver", "admin"],
    },
    {
      id: "admin",
      label: "Admin Dashboard",
      icon: <Shield className="h-4 w-4" />,
      roles: ["admin"],
    },
    {
      id: "profile",
      label: "Profile & Settings",
      icon: <Settings className="h-4 w-4" />,
      roles: ["patient", "caregiver", "admin"],
    },
  ];

  const visibleNav = navItems.filter((item) => item.roles.includes(user.role));
  const currentTitle =
    visibleNav.find((n) => n.id === activePage)?.label ?? "MediTrack AI";

  const handleSelect = (id: AppPageId) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col border-r border-slate-200 bg-white shrink-0">
        <div className="px-6 py-5 border-b border-slate-200">
          <button
            type="button"
            onClick={() => handleSelect("dashboard")}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap"
          >
            MediTrack AI
          </button>
          <p className="mt-0.5 text-xs text-slate-500 capitalize">
            {user.role} Workspace
          </p>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {visibleNav.map((item) => {
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`w-full flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors text-left ${
                  active
                    ? "bg-teal-50 text-teal-800 font-semibold"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <span className={active ? "text-teal-700" : "text-slate-500"}>
                  {item.icon}
                </span>
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="flex items-center gap-3">
            <img
              src={avatarSrc}
              alt={user.name}
              referrerPolicy="no-referrer"
              className="h-9 w-9 rounded-full object-cover border border-slate-200 shrink-0"
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 truncate">
                {user.name}
              </p>
              <p className="text-xs text-slate-500 truncate">{user.email}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-72 bg-white h-full flex flex-col border-r border-slate-200">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <span className="font-display text-lg font-bold text-slate-900">
                MediTrack AI
              </span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                aria-label="Close navigation"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              {visibleNav.map((item) => {
                const active = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className={`w-full flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium ${
                      active
                        ? "bg-teal-50 text-teal-800 font-semibold"
                        : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200">
              <button
                type="button"
                onClick={logout}
                className="w-full flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white px-6 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-sm text-slate-500 truncate">
              <Activity className="h-4 w-4 text-teal-600 shrink-0" />
              <span className="hidden sm:inline">MediTrack AI</span>
              <span className="hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-display font-semibold text-slate-900 truncate">
                {currentTitle}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                const next = !accessibilityMode;
                setAccessibilityMode(next);
                setHighContrast(next);
                if (next) {
                  setVoiceReminders(true);
                  playReminderTone(1);
                  speakReminder(
                    `Elderly accessibility mode is now active. You are viewing ${currentTitle}.`
                  );
                }
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                accessibilityMode
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              <span>{accessibilityMode ? "Elderly Mode: On" : "Accessibility Mode"}</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {accessibilityMode && (
            <div className="mb-6 rounded-xl border-2 border-slate-900 bg-white px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-sm font-semibold text-slate-900">
                Elderly Accessibility Mode Active — Large text, high contrast, and voice
                assistance enabled.
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    speakReminder(
                      `You are currently on ${currentTitle}. Large buttons and high contrast are active.`
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <Volume2 className="h-4 w-4" />
                  Read Screen Aloud
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAccessibilityMode(false);
                    setHighContrast(false);
                  }}
                  className="rounded-lg border-2 border-slate-900 bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-100"
                >
                  Turn Off
                </button>
              </div>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}

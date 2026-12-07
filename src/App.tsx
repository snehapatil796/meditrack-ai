import { useCallback, useEffect, useState } from "react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import LandingPage from "./pages/LandingPage";
import AuthPages from "./pages/AuthPages";
import LayoutShell, { AppPageId } from "./components/LayoutShell";
import PatientDashboard from "./pages/PatientDashboard";
import MedicationsPage from "./pages/MedicationsPage";
import SchedulePage from "./pages/SchedulePage";
import PredictionPage from "./pages/PredictionPage";
import ReminderCentrePage from "./pages/ReminderCentrePage";
import CaregiverDashboard from "./pages/CaregiverDashboard";
import AnalyticsReportsPage from "./pages/AnalyticsReportsPage";
import IoTSimulatorPage from "./pages/IoTSimulatorPage";
import AdminDashboard from "./pages/AdminDashboard";
import ProfileSettingsPage from "./pages/ProfileSettingsPage";
import { apiRequest } from "./services/api";
import { NotificationItem } from "./types";

function MediTrackAppInner() {
  const { user } = useAuth();
  const [publicView, setPublicView] = useState<
    "landing" | "login" | "register" | "forgot"
  >("landing");
  const [activePage, setActivePage] = useState<AppPageId>("dashboard");
  const [unreadCount, setUnreadCount] = useState(0);

  const refreshNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const res = await apiRequest<{ notifications: NotificationItem[] }>(
        "/api/notifications"
      );
      setUnreadCount(
        res.notifications.filter((n) => n.notification_status === "Unread").length
      );
    } catch {
      // ignore if unauthenticated
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      setActivePage(
        user.role === "caregiver"
          ? "caregiver"
          : user.role === "admin"
          ? "admin"
          : "dashboard"
      );
      refreshNotifications();
    }
  }, [user, refreshNotifications]);

  if (!user) {
    if (publicView === "landing") {
      return <LandingPage onNavigateAuth={(mode) => setPublicView(mode)} />;
    }
    return (
      <AuthPages
        initialMode={publicView}
        onBackLanding={() => setPublicView("landing")}
        onSuccess={() => setPublicView("landing")}
      />
    );
  }

  return (
    <LayoutShell
      activePage={activePage}
      onNavigate={setActivePage}
      unreadCount={unreadCount}
    >
      {activePage === "dashboard" && (
        <>
          {user.role === "caregiver" ? (
            <CaregiverDashboard onNavigate={setActivePage} />
          ) : user.role === "admin" ? (
            <AdminDashboard />
          ) : (
            <PatientDashboard
              onNavigate={setActivePage}
              onRefreshNotifications={refreshNotifications}
            />
          )}
        </>
      )}
      {activePage === "medications" && <MedicationsPage />}
      {activePage === "schedule" && <SchedulePage defaultTab="schedule" />}
      {activePage === "history" && <SchedulePage defaultTab="history" />}
      {activePage === "prediction" && <PredictionPage />}
      {activePage === "reminders" && (
        <ReminderCentrePage onRefreshNotifications={refreshNotifications} />
      )}
      {activePage === "caregiver" && (
        <CaregiverDashboard onNavigate={setActivePage} />
      )}
      {activePage === "analytics" && <AnalyticsReportsPage />}
      {activePage === "iot" && <IoTSimulatorPage />}
      {activePage === "admin" && <AdminDashboard />}
      {activePage === "profile" && <ProfileSettingsPage />}
    </LayoutShell>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <MediTrackAppInner />
    </AuthProvider>
  );
}

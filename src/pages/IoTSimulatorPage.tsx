import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Cpu, Hand, Info, RotateCw, Volume2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";
import { IoTEvent } from "../types";
import { useSmartSound } from "../hooks/useSmartSound";

type HardwarePhase =
  | "IDLE"
  | "RTC_TRIGGERED"
  | "DISPENSED_AWAITING"
  | "IR_HAND_DETECTED"
  | "USER_CONFIRMED";

export default function IoTSimulatorPage() {
  const { selectedPatientId } = useAuth();
  const { playReminderTone } = useSmartSound();
  const [phase, setPhase] = useState<HardwarePhase>("IDLE");
  const [servoAngle, setServoAngle] = useState(0);
  const [irActive, setIrActive] = useState(false);
  const [buzzerActive, setBuzzerActive] = useState(false);
  const [lcdLine1, setLcdLine1] = useState("MEDITRACK ESP32 ");
  const [lcdLine2, setLcdLine2] = useState("RTC: SYNCED     ");
  const [events, setEvents] = useState<IoTEvent[]>([]);
  const [imgError, setImgError] = useState(false);

  const loadEvents = useCallback(async () => {
    const q = selectedPatientId ? `?patientId=${selectedPatientId}` : "";
    const res = await apiRequest<{ events: IoTEvent[] }>(`/api/iot/events${q}`);
    setEvents(res.events);
  }, [selectedPatientId]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const recordEvent = async (
    eventType: string,
    sensorState: string,
    ledState: string,
    lcdMessage: string
  ) => {
    await apiRequest("/api/iot/event", {
      method: "POST",
      body: JSON.stringify({
        patientId: selectedPatientId,
        eventType,
        sensorState,
        ledState,
        lcdMessage,
      }),
    });
    await loadEvents();
  };

  const stepRtcTrigger = async () => {
    setPhase("RTC_TRIGGERED");
    setBuzzerActive(true);
    setServoAngle(0);
    setIrActive(false);
    setLcdLine1("DOSE TIME: 08:00");
    setLcdLine2("ALARM: ACTIVE   ");
    playReminderTone(1);
    await recordEvent(
      "RTC Schedule Alarm",
      "RTC DS3231 Match -> Buzzer ON",
      "Red LED",
      "DOSE TIME: 08:00 ALARM ACTIVE"
    );
  };

  const stepServoDispense = async () => {
    setPhase("DISPENSED_AWAITING");
    setServoAngle(90);
    setLcdLine1("SLOT OPENED 90DG");
    setLcdLine2("AWAIT CONFIRM   ");
    await recordEvent(
      "Compartment Dispensed",
      "Servo 90 deg (NOT confirmed swallowed)",
      "Red LED",
      "SLOT OPENED - AWAIT CONFIRM"
    );
  };

  const stepIrSensor = async () => {
    setPhase("IR_HAND_DETECTED");
    setIrActive(true);
    setBuzzerActive(false);
    setLcdLine1("IR HAND DETECTED");
    setLcdLine2("CONFIRM IN APP  ");
    await recordEvent(
      "Sensor Interaction Detected",
      "IR Proximity Triggered (Hand Near Tray)",
      "Yellow LED",
      "IR HAND DETECTED - CONFIRM APP"
    );
  };

  const stepUserConfirm = async () => {
    setPhase("USER_CONFIRMED");
    setServoAngle(0);
    setBuzzerActive(false);
    setLcdLine1("DOSE CONFIRMED  ");
    setLcdLine2("STATUS: ON TIME ");
    playReminderTone(1);
    await recordEvent(
      "User Confirmed Intake",
      "App Confirmation Verified",
      "Green LED",
      "DOSE CONFIRMED - STATUS OK"
    );
  };

  const resetHardware = () => {
    setPhase("IDLE");
    setServoAngle(0);
    setIrActive(false);
    setBuzzerActive(false);
    setLcdLine1("MEDITRACK ESP32 ");
    setLcdLine2("RTC: SYNCED     ");
  };

  const redLedOn = phase === "RTC_TRIGGERED" || phase === "DISPENSED_AWAITING";
  const yellowLedOn = phase === "IR_HAND_DETECTED";
  const greenLedOn = phase === "USER_CONFIRMED";

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            ESP32 / Arduino Smart Dispenser Simulation
          </h1>
          <p className="text-sm text-slate-600">
            Interactive hardware prototype simulator demonstrating RTC, Servo, IR
            Sensor, Buzzer, LEDs, and 16x2 LCD telemetry.
          </p>
        </div>
        <button
          type="button"
          onClick={resetHardware}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 w-fit"
        >
          <RotateCw className="h-3.5 w-3.5" />
          Reset Dispenser
        </button>
      </div>

      {/* Clinical Distinction Rule */}
      <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-900 flex items-start gap-2.5">
        <Info className="h-4 w-4 text-sky-700 shrink-0 mt-0.5" />
        <span>
          <strong>Clinical Telemetry Boundary:</strong> A mechanical servo dispense or
          IR hand-proximity event is never treated as proof that medication was
          swallowed. The system logs <strong>Dispensed</strong>,{" "}
          <strong>Sensor-Detected</strong>, and <strong>User-Confirmed</strong> as
          separate verifiable states.
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Hardware Unit Mockup + LCD + LEDs */}
        <div className="lg:col-span-6 surface-card rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100 h-48">
            {!imgError ? (
              <img
                src="/src/assets/images/feature_smart_dispenser_1796654502450.jpg"
                alt="ESP32 smart pill dispenser hardware"
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-slate-500">
                Smart Dispenser Hardware View
              </div>
            )}
          </div>

          {/* 16x2 LCD Screen */}
          <div className="rounded-xl border-4 border-slate-800 bg-emerald-950 p-4 font-mono text-emerald-300 shadow-inner">
            <p className="text-[10px] text-emerald-500 mb-1">16x2 I2C LCD DISPLAY</p>
            <p className="text-base tracking-widest">{lcdLine1}</p>
            <p className="text-base tracking-widest">{lcdLine2}</p>
          </div>

          {/* Physical Indicators */}
          <div className="grid grid-cols-3 gap-3 text-center text-xs">
            <div
              className={`rounded-lg border p-3 ${
                redLedOn
                  ? "border-red-500 bg-red-50 text-red-800 font-bold"
                  : "border-slate-200 bg-slate-50 text-slate-400"
              }`}
            >
              Red LED
              <p className="text-[11px] font-normal mt-0.5">
                {redLedOn ? "ON · Awaiting" : "OFF"}
              </p>
            </div>
            <div
              className={`rounded-lg border p-3 ${
                yellowLedOn
                  ? "border-amber-500 bg-amber-50 text-amber-800 font-bold"
                  : "border-slate-200 bg-slate-50 text-slate-400"
              }`}
            >
              Yellow LED
              <p className="text-[11px] font-normal mt-0.5">
                {yellowLedOn ? "ON · IR Hand" : "OFF"}
              </p>
            </div>
            <div
              className={`rounded-lg border p-3 ${
                greenLedOn
                  ? "border-emerald-500 bg-emerald-50 text-emerald-800 font-bold"
                  : "border-slate-200 bg-slate-50 text-slate-400"
              }`}
            >
              Green LED
              <p className="text-[11px] font-normal mt-0.5">
                {greenLedOn ? "ON · Confirmed" : "OFF"}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 text-xs pt-1">
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
              <p className="text-slate-500">Servo Angle</p>
              <p className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                {servoAngle}°
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
              <p className="text-slate-500">IR Sensor</p>
              <p className="font-mono font-semibold text-slate-900 mt-0.5">
                {irActive ? "HAND NEAR" : "CLEAR"}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
              <p className="text-slate-500">Buzzer</p>
              <p className="font-mono font-semibold text-slate-900 mt-0.5">
                {buzzerActive ? "SOUNDING" : "SILENT"}
              </p>
            </div>
          </div>
        </div>

        {/* Step-by-Step Workflow Controls & Event Log */}
        <div className="lg:col-span-6 space-y-6">
          <div className="surface-card rounded-xl border border-slate-200 bg-white p-6 space-y-3">
            <h2 className="font-display text-base font-bold text-slate-900">
              Hardware Sequence Controls
            </h2>
            <p className="text-xs text-slate-500">
              Step through the microcontroller sequence in order to emit real backend
              IoT telemetry events.
            </p>

            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={stepRtcTrigger}
                className="w-full flex items-center justify-between rounded-lg border border-slate-300 bg-white px-4 py-3 text-xs font-semibold text-slate-900 hover:bg-slate-50"
              >
                <span className="flex items-center gap-2">
                  <Volume2 className="h-4 w-4 text-red-600" />
                  1. RTC Match: Trigger Scheduled Alarm & Red LED
                </span>
                <span className="font-mono text-slate-400">DS3231</span>
              </button>

              <button
                type="button"
                onClick={stepServoDispense}
                className="w-full flex items-center justify-between rounded-lg border border-slate-300 bg-white px-4 py-3 text-xs font-semibold text-slate-900 hover:bg-slate-50"
              >
                <span className="flex items-center gap-2">
                  <Cpu className="h-4 w-4 text-sky-600" />
                  2. Servo Rotate 90°: Release Demonstration Compartment
                </span>
                <span className="font-mono text-slate-400">SG90</span>
              </button>

              <button
                type="button"
                onClick={stepIrSensor}
                className="w-full flex items-center justify-between rounded-lg border border-slate-300 bg-white px-4 py-3 text-xs font-semibold text-slate-900 hover:bg-slate-50"
              >
                <span className="flex items-center gap-2">
                  <Hand className="h-4 w-4 text-amber-600" />
                  3. IR Sensor: Detect Hand Proximity & Light Yellow LED
                </span>
                <span className="font-mono text-slate-400">IR-08</span>
              </button>

              <button
                type="button"
                onClick={stepUserConfirm}
                className="w-full flex items-center justify-between rounded-lg bg-teal-600 px-4 py-3 text-xs font-semibold text-white hover:bg-teal-700"
              >
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4" />
                  4. Patient App Confirmation: Light Green LED & Log Intake
                </span>
                <span className="font-mono text-teal-100">HTTP POST</span>
              </button>
            </div>
          </div>

          <div className="surface-card rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200">
              <h3 className="font-display text-sm font-bold text-slate-900">
                Recorded Hardware Telemetry Log
              </h3>
            </div>
            <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
              {events.map((ev) => (
                <div key={ev.event_id} className="px-5 py-3 text-xs space-y-0.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">
                      {ev.event_type}
                    </span>
                    <span className="font-mono text-slate-500">{ev.led_state}</span>
                  </div>
                  <p className="text-slate-600">
                    {ev.sensor_state} · LCD: &quot;{ev.lcd_message}&quot;
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

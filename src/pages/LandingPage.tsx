import React, { useState } from "react";
import {
  Activity,
  ArrowRight,
  BellRing,
  Brain,
  CalendarCheck,
  CheckCircle2,
  Cpu,
  ShieldCheck,
  Users,
} from "lucide-react";

interface LandingPageProps {
  onNavigateAuth: (mode: "login" | "register") => void;
}

export default function LandingPage({ onNavigateAuth }: LandingPageProps) {
  const [heroImgError, setHeroImgError] = useState(false);
  const [iotImgError, setIotImgError] = useState(false);
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactMessage, setContactMessage] = useState("");
  const [contactStatus, setContactStatus] = useState<string | null>(null);
  const [contactError, setContactError] = useState<string | null>(null);

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setContactError(null);
    if (!contactName.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
      setContactError("Please enter a valid name and email address.");
      return;
    }
    if (contactMessage.trim().length < 10) {
      setContactError("Please enter a message of at least 10 characters.");
      return;
    }
    setContactStatus(
      `Thank you, ${contactName.trim()}. Your clinical inquiry has been logged for follow-up.`
    );
    setContactName("");
    setContactEmail("");
    setContactMessage("");
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Bar Contract: Brand wordmark — 4 concise links — 1 primary CTA */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          <a
            href="#top"
            className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            MediTrack AI
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a
              href="#workflow"
              className="hover:text-teal-700 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <a
              href="#features"
              className="hover:text-teal-700 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#ml-engine"
              className="hover:text-teal-700 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              ML Engine
            </a>
            <a
              href="#contact"
              className="hover:text-teal-700 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Contact
            </a>
          </nav>

          <div className="flex items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={() => onNavigateAuth("login")}
              className="text-sm font-medium text-slate-700 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => onNavigateAuth("register")}
              className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 transition-colors whitespace-nowrap shrink-0"
            >
              Get Started
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section id="top" className="mx-auto max-w-7xl px-6 pt-12 pb-16 lg:pt-16 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <div className="text-xs font-medium tracking-wide text-teal-700">
              Clinical Adherence Intelligence · Patient, Caregiver & Clinician Platform
            </div>

            <h1
              className="font-display font-bold tracking-tight text-slate-900 leading-[1.12]"
              style={{ fontSize: "clamp(2.25rem, 4vw, 3.4rem)", textWrap: "balance" }}
            >
              Never Miss a Dose. Predict Better. Stay Healthier.
            </h1>

            <p className="text-base lg:text-lg text-slate-600 leading-relaxed max-w-xl">
              An intelligent medication management platform that predicts adherence
              risks, delivers personalised reminders and keeps caregivers informed.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => onNavigateAuth("register")}
                className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-6 py-3 text-sm font-semibold text-white hover:bg-teal-700 transition-colors whitespace-nowrap shrink-0"
              >
                Create Free Account
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigateAuth("login")}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                Open Demo Workspace
              </button>
            </div>

            <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-500">
              <span>Decision Tree & Random Forest ML</span>
              <span aria-hidden="true">·</span>
              <span>3-Level Caregiver Escalation</span>
              <span aria-hidden="true">·</span>
              <span>Elderly Accessibility Mode</span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[320px] lg:min-h-[420px] overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
              {!heroImgError ? (
                <img
                  src="/src/assets/images/hero_meditrack_clinic_1796654501860.jpg"
                  alt="Clinician and patient reviewing daily medication schedule and adherence trends"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgError(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-teal-50 p-8 text-center">
                  <Activity className="h-12 w-12 text-teal-600 mb-3" />
                  <p className="font-display font-semibold text-slate-800">
                    MediTrack AI Clinical Consultation View
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Full-Width Key Clinical Capabilities Row */}
        <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              15 Features
            </p>
            <p className="mt-1 text-sm text-slate-600">
              Behavioral, clinical, and timing signals evaluated per patient
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="font-mono text-2xl font-semibold text-teal-700 tabular-nums">
              3 Risk Tiers
            </p>
            <p className="mt-1 text-sm text-slate-600">
              Good (80%+), Moderate (60-79%), and Poor (&lt;60%) classification
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="font-mono text-2xl font-semibold text-sky-700 tabular-nums">
              Level 1 to 3
            </p>
            <p className="mt-1 text-sm text-slate-600">
              Adaptive alerts escalating from browser chime to caregiver notification
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              ESP32 Ready
            </p>
            <p className="mt-1 text-sm text-slate-600">
              Hardware simulator distinguishing dispensed vs. confirmed doses
            </p>
          </div>
        </div>
      </section>

      {/* How the System Works */}
      <section id="workflow" className="border-y border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-7xl px-6">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl lg:text-3xl font-bold tracking-tight text-slate-900">
              How MediTrack AI Operates End to End
            </h2>
            <p className="mt-3 text-base text-slate-600">
              A closed-loop clinical workflow linking prescription schedules, real-time
              intake confirmation, machine learning prediction, and caregiver oversight.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                num: "01. Prescription & Schedule",
                desc: "Patients or caregivers enter authorised prescriptions with exact dosages, time slots, and tablet inventory.",
              },
              {
                num: "02. Adaptive Reminders",
                desc: "Smart engine triggers sound, voice, and visual prompts, adapting to historical reminder response delays.",
              },
              {
                num: "03. ML Risk Prediction",
                desc: "Trained Decision Tree and Random Forest classifiers evaluate missed doses, delays, and appointment gaps.",
              },
              {
                num: "04. Caregiver Escalation",
                desc: "Unconfirmed or high-risk patterns notify authorised caregivers immediately with explainable risk factors.",
              },
            ].map((step) => (
              <div
                key={step.num}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-6"
              >
                <h3 className="font-display text-base font-semibold text-slate-900">
                  {step.num}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Main Features Asymmetric Grid */}
      <section id="features" className="mx-auto max-w-7xl px-6 py-16">
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl lg:text-3xl font-bold tracking-tight text-slate-900">
            Designed for Elderly Patients, Dependents & Care Teams
          </h2>
          <p className="mt-3 text-base text-slate-600">
            Every module enforces strict prescription safety while removing complexity
            from daily medication routines.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-7 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-3 text-teal-700">
                <CalendarCheck className="h-5 w-5" />
                <span className="text-sm font-semibold">
                  Smart Medication Scheduler & Color-Coded Timeline
                </span>
              </div>
              <h3 className="mt-3 font-display text-xl font-bold text-slate-900">
                Daily, Weekly & Monthly Dose Tracking with Delay Comparison
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 max-w-2xl">
                Automatically compares scheduled prescription time against actual
                confirmation time. Clear status labels identify Taken on time, Taken late,
                Missed, and Upcoming doses across every view.
              </p>
            </div>
            <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3 pt-5 border-t border-slate-100 text-xs font-medium">
              <div className="rounded-lg bg-emerald-50 px-3 py-2.5 text-emerald-800">
                Taken on time · &le; 15 min
              </div>
              <div className="rounded-lg bg-amber-50 px-3 py-2.5 text-amber-800">
                Taken late · &gt; 15 min
              </div>
              <div className="rounded-lg bg-red-50 px-3 py-2.5 text-red-800">
                Missed · Unconfirmed
              </div>
              <div className="rounded-lg bg-sky-50 px-3 py-2.5 text-sky-800">
                Upcoming · Scheduled
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-7 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-3 text-sky-700">
                <BellRing className="h-5 w-5" />
                <span className="text-sm font-semibold">
                  3-Level Smart Reminder Engine
                </span>
              </div>
              <h3 className="mt-3 font-display text-xl font-bold text-slate-900">
                Voice, Audio & Caregiver Escalation
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Starts with a gentle chime and browser prompt, repeats if unconfirmed,
                and escalates to authorised caregivers with strict safety guidance never
                to double a missed dose.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-slate-100 text-xs text-slate-500">
              Includes Elderly Accessibility Mode · High Contrast · Large Targets
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-7">
            <div className="flex items-center gap-3 text-teal-700">
              <Users className="h-5 w-5" />
              <span className="text-sm font-semibold">Caregiver & Admin Oversight</span>
            </div>
            <h3 className="mt-3 font-display text-lg font-bold text-slate-900">
              Multi-Patient Monitoring & White-Coat Detection
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Authorised caregivers monitor multiple patients, track refill depletion,
              and detect pre-appointment adherence spikes so clinicians see real
              day-to-day behavior.
            </p>
          </div>

          <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-7 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-7">
              <div className="flex items-center gap-3 text-slate-800">
                <Cpu className="h-5 w-5 text-teal-700" />
                <span className="text-sm font-semibold">
                  Optional ESP32 / Arduino Smart Dispenser
                </span>
              </div>
              <h3 className="mt-3 font-display text-lg font-bold text-slate-900">
                Interactive Hardware Simulation Included
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Simulates RTC schedule checks, servo compartment release, IR hand
                proximity sensing, Red/Yellow/Green LED indicators, and LCD output—clearly
                separating physical dispensing from verified patient intake confirmation.
              </p>
            </div>
            <div className="md:col-span-5 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 h-44">
              {!iotImgError ? (
                <img
                  src="/src/assets/images/feature_smart_dispenser_1796654502450.jpg"
                  alt="MediTrack smart pill dispenser hardware module"
                  referrerPolicy="no-referrer"
                  onError={() => setIotImgError(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-slate-500">
                  Smart Dispenser Module
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* AI/ML Explanation */}
      <section id="ml-engine" className="border-y border-slate-200 bg-slate-900 text-slate-100 py-16">
        <div className="mx-auto max-w-7xl px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="flex items-center gap-2 text-sm font-medium text-teal-400">
              <Brain className="h-4 w-4" />
              <span>Explainable Machine Learning Engine</span>
            </div>
            <h2 className="font-display text-2xl lg:text-3xl font-bold tracking-tight text-white">
              Transparent Decision Tree & Random Forest Predictions
            </h2>
            <p className="text-sm lg:text-base text-slate-300 leading-relaxed">
              Rather than displaying an opaque risk score, MediTrack AI trains a baseline
              Decision Tree Classifier alongside an ensemble Random Forest Classifier on
              15 clinical, behavioral, and timing attributes—computing real test-set
              accuracy, precision, recall, F1-score, and human-readable factor
              explanations.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <div className="rounded-xl border border-slate-700 bg-slate-800/70 p-4">
                <p className="text-xs text-slate-400">Good Adherence</p>
                <p className="mt-1 font-mono text-lg font-semibold text-emerald-400 tabular-nums">
                  80% and above
                </p>
              </div>
              <div className="rounded-xl border border-slate-700 bg-slate-800/70 p-4">
                <p className="text-xs text-slate-400">Moderate Adherence</p>
                <p className="mt-1 font-mono text-lg font-semibold text-amber-400 tabular-nums">
                  60% to 79%
                </p>
              </div>
              <div className="rounded-xl border border-slate-700 bg-slate-800/70 p-4">
                <p className="text-xs text-slate-400">Poor Adherence</p>
                <p className="mt-1 font-mono text-lg font-semibold text-rose-400 tabular-nums">
                  Below 60%
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-slate-700 bg-slate-800 p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-700 pb-3">
              <span className="text-sm font-semibold text-white">
                Sample Explainable Prediction Output
              </span>
              <span className="text-xs font-medium text-amber-400">Moderate Risk</span>
            </div>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-xs text-slate-400">Predicted Category</p>
                <p className="font-mono font-semibold text-amber-300">MODERATE</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Historical Adherence</p>
                <p className="font-mono font-semibold text-white tabular-nums">72.0%</p>
              </div>
            </div>
            <div className="space-y-2 pt-2">
              <p className="text-xs font-medium text-slate-300">
                Why Is Your Adherence Risk Increasing?
              </p>
              <ul className="space-y-1.5 text-xs text-slate-300">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-teal-400 shrink-0" />
                  <span>Repeated missed evening doses in past 14 days</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-teal-400 shrink-0" />
                  <span>Multiple daily medications across 3 time slots</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-teal-400 shrink-0" />
                  <span>Delayed reminder response time (&gt; 35 min avg)</span>
                </li>
              </ul>
            </div>
            <div className="rounded-lg bg-slate-900/80 p-3 text-xs text-slate-300 border border-slate-700">
              Suggested Action: Increase reminder frequency and enable caregiver
              monitoring.
            </div>
          </div>
        </div>
      </section>

      {/* Contact & Clinical Inquiry Section */}
      <section id="contact" className="mx-auto max-w-7xl px-6 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5 space-y-4">
            <h2 className="font-display text-2xl font-bold text-slate-900">
              Clinical & Academic Inquiries
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              Questions about the MediTrack AI Machine Learning pipeline, caregiver
              workflows, or ESP32 dispenser integration? Send a message or launch the
              interactive demo with sample patient, caregiver, and clinician accounts.
            </p>
            <div className="pt-2 space-y-2 text-sm text-slate-700">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-teal-600" />
                <span>Role-based access control & scrypt password security</span>
              </div>
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-teal-600" />
                <span>Includes synthetic 600-record demonstration dataset</span>
              </div>
            </div>
          </div>

          <form
            onSubmit={handleContactSubmit}
            className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 lg:p-8 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="Dr. Jordan Patel"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="jordan@clinic.org"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Message
              </label>
              <textarea
                rows={3}
                value={contactMessage}
                onChange={(e) => setContactMessage(e.target.value)}
                placeholder="Tell us about your medication monitoring or research needs..."
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
            {contactError && (
              <p className="text-xs font-medium text-red-600">{contactError}</p>
            )}
            {contactStatus && (
              <p className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                {contactStatus}
              </p>
            )}
            <div className="flex items-center justify-end">
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition-colors"
              >
                Send Inquiry
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="mx-auto max-w-7xl px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <span>
            MediTrack AI · Medication Adherence Prediction & Smart Reminder System
          </span>
          <span>
            Demonstration platform using synthetic ML data; follow authorised clinician
            prescriptions.
          </span>
        </div>
      </footer>
    </div>
  );
}

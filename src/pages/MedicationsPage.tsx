import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  FileScan,
  PackagePlus,
  Pill,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";
import { Medication } from "../types";

export default function MedicationsPage() {
  const { selectedPatientId } = useAuth();
  const [medications, setMedications] = useState<Medication[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [showForm, setShowForm] = useState(false);
  const [editingMed, setEditingMed] = useState<Medication | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<Medication | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Form Fields
  const [medicineName, setMedicineName] = useState("");
  const [category, setCategory] = useState("Chronic Care");
  const [prescribedDosage, setPrescribedDosage] = useState("");
  const [frequency, setFrequency] = useState("Once Daily");
  const [scheduleSlots, setScheduleSlots] = useState("Morning");
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(
    new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)
  );
  const [prescribedTimes, setPrescribedTimes] = useState<string[]>(["08:00"]);
  const [remainingQuantity, setRemainingQuantity] = useState(30);
  const [refillReminderDate, setRefillReminderDate] = useState(
    new Date(Date.now() + 25 * 86400000).toISOString().slice(0, 10)
  );
  const [expiryDate, setExpiryDate] = useState(
    new Date(Date.now() + 180 * 86400000).toISOString().slice(0, 10)
  );
  const [instructions, setInstructions] = useState("");

  // Prescription OCR Scanner state
  const [showScanner, setShowScanner] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanPreview, setScanPreview] = useState<string | null>(null);
  const [ocrRawText, setOcrRawText] = useState<string | null>(null);
  const [verifiedAgainstRx, setVerifiedAgainstRx] = useState(true);

  const loadMedications = useCallback(async () => {
    setLoading(true);
    try {
      const q = selectedPatientId ? `?patientId=${selectedPatientId}` : "";
      const res = await apiRequest<{ medications: Medication[] }>(
        `/api/medications${q}`
      );
      setMedications(res.medications);
    } finally {
      setLoading(false);
    }
  }, [selectedPatientId]);

  useEffect(() => {
    loadMedications();
  }, [loadMedications]);

  const parseTimes = (raw: string): string[] => {
    const list = String(raw || "08:00")
      .split(",")
      .map((t) => t.trim())
      .filter((t) => /^\d{2}:\d{2}$/.test(t));
    return list.length > 0 ? Array.from(new Set(list)) : ["08:00"];
  };

  const updatePrescribedTime = (index: number, value: string) => {
    setPrescribedTimes((prev) => prev.map((t, i) => (i === index ? value : t)));
  };

  const addPrescribedTime = () => {
    const defaults = ["08:00", "13:00", "20:00", "22:00"];
    const nextSuggested =
      defaults.find((d) => !prescribedTimes.includes(d)) || "12:00";
    setPrescribedTimes((prev) => [...prev, nextSuggested]);
  };

  const removePrescribedTime = (index: number) => {
    setPrescribedTimes((prev) =>
      prev.length > 1 ? prev.filter((_, i) => i !== index) : prev
    );
  };

  const resetForm = () => {
    setEditingMed(null);
    setMedicineName("");
    setCategory("Chronic Care");
    setPrescribedDosage("");
    setFrequency("Once Daily");
    setScheduleSlots("Morning");
    setPrescribedTimes(["08:00"]);
    setRemainingQuantity(30);
    setInstructions("");
    setOcrRawText(null);
    setVerifiedAgainstRx(true);
  };

  const openEdit = (med: Medication) => {
    setEditingMed(med);
    setMedicineName(med.medicine_name);
    setCategory(med.category);
    setPrescribedDosage(med.prescribed_dosage);
    setFrequency(med.frequency);
    setScheduleSlots(med.schedule_slots);
    setStartDate(med.start_date);
    setEndDate(med.end_date);
    setPrescribedTimes(parseTimes(med.prescribed_time));
    setRemainingQuantity(med.remaining_quantity);
    setRefillReminderDate(med.refill_reminder_date);
    setExpiryDate(med.expiry_date);
    setInstructions(med.instructions);
    setShowForm(true);
  };

  const handleSaveMedication = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    if (!verifiedAgainstRx) {
      setErrorMsg(
        "Please verify all prescription fields against the authorised clinician prescription before saving."
      );
      return;
    }

    try {
      const uniqueTimes = Array.from(
        new Set(prescribedTimes.map((t) => t.trim()).filter(Boolean))
      );
      if (uniqueTimes.length === 0) {
        setErrorMsg("Please specify at least one prescribed time.");
        return;
      }
      const payload = {
        patientId: selectedPatientId,
        medicineName,
        category,
        prescribedDosage,
        frequency,
        scheduleSlots,
        startDate,
        endDate,
        prescribedTime: uniqueTimes.join(", "),
        dailyUnits: uniqueTimes.length,
        remainingQuantity: Number(remainingQuantity),
        refillReminderDate,
        expiryDate,
        instructions,
      };
      if (editingMed) {
        await apiRequest(`/api/medications/${editingMed.medication_id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        setStatusMsg(`${medicineName} updated.`);
      } else {
        await apiRequest("/api/medications", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setStatusMsg(`${medicineName} added to schedule.`);
      }
      setShowForm(false);
      resetForm();
      await loadMedications();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save medication");
    }
  };

  const handleDelete = async (id: number, name: string) => {
    await apiRequest(`/api/medications/${id}`, { method: "DELETE" });
    setStatusMsg(`${name} removed.`);
    if (selectedDetail?.medication_id === id) setSelectedDetail(null);
    await loadMedications();
  };

  const handleRefill = async (med: Medication) => {
    const res = await apiRequest<{ remainingQuantity: number }>(
      `/api/medications/${med.medication_id}/refill`,
      {
        method: "POST",
        body: JSON.stringify({ quantity: 30 }),
      }
    );
    setStatusMsg(
      `Refilled +30 units for ${med.medicine_name}. New stock: ${res.remainingQuantity}.`
    );
    await loadMedications();
  };

  const scanBase64Image = async (base64: string, mimeType: string) => {
    setScanning(true);
    setErrorMsg(null);
    setOcrRawText(null);
    setScanPreview(base64);
    try {
      const res = await apiRequest<{
        extracted: {
          medicineName: string;
          prescribedDosage: string;
          frequency: string;
          scheduleSlots: string;
          prescribedTime: string;
          instructions: string;
          rawText: string;
        };
      }>("/api/prescriptions/scan", {
        method: "POST",
        body: JSON.stringify({ imageBase64: base64, mimeType }),
      });

      setMedicineName(res.extracted.medicineName);
      setPrescribedDosage(res.extracted.prescribedDosage);
      setFrequency(res.extracted.frequency || "Once Daily");
      setScheduleSlots(res.extracted.scheduleSlots || "Morning");
      setPrescribedTimes(parseTimes(res.extracted.prescribedTime || "08:00"));
      setInstructions(res.extracted.instructions);
      setOcrRawText(res.extracted.rawText);
      setVerifiedAgainstRx(false);
      setShowForm(true);
      setShowScanner(false);
      setStatusMsg(
        "Prescription text extracted. Please verify every field against your original prescription and check the confirmation box before saving."
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Prescription OCR failed");
    } finally {
      setScanning(false);
    }
  };

  const handleScanFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    await scanBase64Image(base64, file.type);
  };

  const handleTestSampleRx = async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 320;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "#0F172A";
    ctx.lineWidth = 2;
    ctx.strokeRect(16, 16, 608, 288);
    ctx.fillStyle = "#0F172A";
    ctx.font = "bold 22px sans-serif";
    ctx.fillText("CITY MEDICAL CLINIC — AUTHORISED PRESCRIPTION", 36, 58);
    ctx.font = "18px monospace";
    ctx.fillText("Rx: Glimepiride 2 mg tablet", 36, 112);
    ctx.fillText("Frequency: Twice Daily (Morning, Night)", 36, 150);
    ctx.fillText("Prescribed Times: 08:00, 20:00", 36, 188);
    ctx.fillText("Instructions: Take 15 minutes before meals.", 36, 226);
    ctx.font = "14px sans-serif";
    ctx.fillText("Signed: Dr. Evelyn Reed, MD", 36, 272);
    const dataUrl = canvas.toDataURL("image/png");
    await scanBase64Image(dataUrl, "image/png");
  };

  const categories = ["All", ...Array.from(new Set(medications.map((m) => m.category)))];
  const filtered = medications.filter((m) => {
    const matchesSearch =
      m.medicine_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.prescribed_dosage.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCat = categoryFilter === "All" || m.category === categoryFilter;
    return matchesSearch && matchesCat;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Medication & Refill Management
          </h1>
          <p className="text-sm text-slate-600">
            Enter medications strictly from an authorised prescription. MediTrack AI
            never auto-generates dosages.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setShowScanner((v) => !v)}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
          >
            <FileScan className="h-4 w-4 text-teal-600" />
            Scan Prescription (OCR)
          </button>
          <button
            type="button"
            onClick={() => {
              resetForm();
              setShowForm(true);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Add Medicine
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      {/* Optional Prescription Scanner Panel */}
      {showScanner && (
        <div className="surface-card rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Prescription Digitisation Scanner (OCR)
              </h2>
              <p className="text-xs text-slate-500">
                Upload a clear prescription photo to pre-fill the medication form.
                Always verify extracted details before saving.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowScanner(false)}
              className="text-xs font-medium text-slate-500 hover:text-slate-900"
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3.5">
            <div>
              <span className="font-semibold text-slate-900">1. Upload Image:</span>{" "}
              Select a PNG or JPG photo of your prescription.
            </div>
            <div>
              <span className="font-semibold text-slate-900">2. Auto-Extract:</span>{" "}
              OCR reads medicine name, dosage, frequency, and times.
            </div>
            <div>
              <span className="font-semibold text-slate-900">3. Verify & Save:</span>{" "}
              Check the confirmation box and save to your schedule.
            </div>
          </div>

          <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-8 cursor-pointer hover:border-teal-600 transition-colors">
            <FileScan className="h-8 w-8 text-teal-600 mb-2" />
            <span className="text-sm font-semibold text-slate-800">
              {scanning
                ? "Scanning prescription with OCR..."
                : "Click to upload prescription image (PNG, JPG)"}
            </span>
            <input
              type="file"
              accept="image/*"
              disabled={scanning}
              onChange={handleScanFile}
              className="hidden"
            />
          </label>

          {scanPreview && (
            <div className="rounded-lg border border-slate-200 p-2 bg-slate-50 max-w-sm">
              <img
                src={scanPreview}
                alt="Uploaded prescription preview"
                className="rounded max-h-36 object-contain"
              />
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              disabled={scanning}
              onClick={handleTestSampleRx}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
            >
              {scanning ? "Scanning..." : "Try with Sample Prescription Image"}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowScanner(false);
                resetForm();
                setShowForm(true);
              }}
              className="text-xs font-semibold text-teal-700 hover:underline"
            >
              Or enter prescription manually
            </button>
          </div>
        </div>
      )}

      {/* Add / Edit Medication Form */}
      {showForm && (
        <form
          onSubmit={handleSaveMedication}
          className="surface-card rounded-xl border border-slate-200 bg-white p-6 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="font-display text-lg font-bold text-slate-900">
              {editingMed ? `Edit ${editingMed.medicine_name}` : "Add Prescribed Medication"}
            </h2>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
              className="text-xs font-medium text-slate-500 hover:text-slate-900"
            >
              Cancel
            </button>
          </div>

          {ocrRawText && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 space-y-1">
              <p className="font-semibold">Extracted Raw Prescription Text (Review Required):</p>
              <p className="font-mono text-[11px]">{ocrRawText}</p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Medicine Name
              </label>
              <input
                type="text"
                required
                value={medicineName}
                onChange={(e) => setMedicineName(e.target.value)}
                placeholder="e.g., Metformin Hydrochloride"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="Chronic Care">Chronic Care</option>
                <option value="Cardiovascular">Cardiovascular</option>
                <option value="Diabetes">Diabetes</option>
                <option value="Cholesterol">Cholesterol</option>
                <option value="Respiratory">Respiratory</option>
                <option value="Antiplatelet">Antiplatelet</option>
                <option value="Supplement">Supplement</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Prescribed Dosage
              </label>
              <input
                type="text"
                required
                value={prescribedDosage}
                onChange={(e) => setPrescribedDosage(e.target.value)}
                placeholder="e.g., 500 mg tablet"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Frequency
              </label>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="Once Daily">Once Daily</option>
                <option value="Twice Daily">Twice Daily</option>
                <option value="Three Times Daily">Three Times Daily</option>
                <option value="Four Times Daily">Four Times Daily</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Morning / Afternoon / Night
              </label>
              <input
                type="text"
                value={scheduleSlots}
                onChange={(e) => setScheduleSlots(e.target.value)}
                placeholder="Morning, Night"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Prescribed Time(s)
              </label>
              <input
                type="time"
                required
                value={prescribedTimes[0] || "08:00"}
                onChange={(e) => updatePrescribedTime(0, e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
              {prescribedTimes.slice(1).map((timeVal, idx) => (
                <div key={idx + 1} className="mt-2 flex items-center gap-2">
                  <input
                    type="time"
                    required
                    value={timeVal}
                    onChange={(e) => updatePrescribedTime(idx + 1, e.target.value)}
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => removePrescribedTime(idx + 1)}
                    className="rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-medium text-red-600 hover:bg-red-50"
                  >
                    Remove
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={addPrescribedTime}
                className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Another Time
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Start Date
              </label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                End Date
              </label>
              <input
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Remaining Quantity (Tablets/Units)
              </label>
              <input
                type="number"
                min={0}
                required
                value={remainingQuantity}
                onChange={(e) => setRemainingQuantity(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Refill Reminder Date
              </label>
              <input
                type="date"
                required
                value={refillReminderDate}
                onChange={(e) => setRefillReminderDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Expiry Date
              </label>
              <input
                type="date"
                required
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-1">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Prescription Instructions
              </label>
              <input
                type="text"
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="Take after breakfast"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-xs text-slate-700 pt-2">
            <input
              type="checkbox"
              checked={verifiedAgainstRx}
              onChange={(e) => setVerifiedAgainstRx(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-teal-600"
            />
            <span>
              I confirm these medicine details and dosage match the authorised clinician
              prescription.
            </span>
          </label>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="submit"
              className="rounded-lg bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
            >
              {editingMed ? "Save Changes" : "Save Medication"}
            </button>
          </div>
        </form>
      )}

      {/* Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search medicines or dosage..."
            className="w-full rounded-lg border border-slate-300 bg-white pl-10 pr-4 py-2 text-sm focus:border-teal-600 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                categoryFilter === cat
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Medications Table & Detail View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div
          className={`${
            selectedDetail ? "lg:col-span-8" : "lg:col-span-12"
          } surface-card rounded-xl border border-slate-200 bg-white overflow-hidden`}
        >
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Loading medications...
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <Pill className="h-8 w-8 text-slate-400 mx-auto" />
              <p className="text-sm text-slate-600">
                No medications match your search criteria.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Medicine</th>
                    <th className="py-3 px-4">Dosage & Slot</th>
                    <th className="py-3 px-4">Time</th>
                    <th className="py-3 px-4 text-right">Stock</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filtered.map((med) => {
                    const isLow = med.remaining_quantity <= 7;
                    return (
                      <tr
                        key={med.medication_id}
                        onClick={() => setSelectedDetail(med)}
                        className="hover:bg-slate-50 cursor-pointer transition-colors"
                      >
                        <td className="py-3.5 px-4">
                          <p className="font-semibold text-slate-900">
                            {med.medicine_name}
                          </p>
                          <p className="text-xs text-slate-500">
                            {med.category} · {med.frequency}
                          </p>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="text-slate-800">{med.prescribed_dosage}</p>
                          <p className="text-xs text-slate-500">{med.schedule_slots}</p>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-slate-700 tabular-nums">
                          {med.prescribed_time}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <span
                            className={`font-mono text-xs font-semibold tabular-nums ${
                              isLow ? "text-red-700" : "text-slate-800"
                            }`}
                          >
                            {med.remaining_quantity} left
                          </span>
                          {isLow && (
                            <p className="text-[11px] text-red-600 flex items-center justify-end gap-1 mt-0.5">
                              <AlertTriangle className="h-3 w-3" />
                              Low Stock
                            </p>
                          )}
                        </td>
                        <td
                          className="py-3.5 px-4 text-right space-x-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => handleRefill(med)}
                            title="Add +30 Refill"
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-teal-700 hover:bg-teal-50"
                          >
                            <PackagePlus className="h-3.5 w-3.5" />
                            Refill
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(med)}
                            title="Edit Medication"
                            className="inline-flex items-center rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleDelete(med.medication_id, med.medicine_name)
                            }
                            title="Delete Medication"
                            className="inline-flex items-center rounded-md border border-slate-200 p-1.5 text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {selectedDetail && (
          <div className="lg:col-span-4 surface-card rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs text-slate-500">{selectedDetail.category}</p>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  {selectedDetail.medicine_name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                className="text-xs text-slate-500 hover:text-slate-900"
              >
                Close
              </button>
            </div>

            <div className="space-y-2.5 text-sm border-t border-slate-100 pt-4">
              <div className="flex justify-between">
                <span className="text-slate-500">Dosage</span>
                <span className="font-semibold text-slate-900">
                  {selectedDetail.prescribed_dosage}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Frequency</span>
                <span className="font-semibold text-slate-900">
                  {selectedDetail.frequency}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Prescribed Time</span>
                <span className="font-mono text-slate-900">
                  {selectedDetail.prescribed_time}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Schedule Window</span>
                <span className="font-mono text-xs text-slate-900">
                  {selectedDetail.start_date} to {selectedDetail.end_date}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Refill Reminder</span>
                <span className="font-mono text-xs text-slate-900">
                  {selectedDetail.refill_reminder_date}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Expiry Date</span>
                <span className="font-mono text-xs text-slate-900">
                  {selectedDetail.expiry_date}
                </span>
              </div>
            </div>

            <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs text-slate-700">
              <p className="font-semibold mb-1">Instructions</p>
              <p>{selectedDetail.instructions || "Follow authorised prescription."}</p>
            </div>

            <div className="flex items-center gap-2 text-xs text-emerald-700">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Daily consumption tracked automatically on intake confirmation.</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

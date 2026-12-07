import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Brain, CheckCircle2, Info, SlidersHorizontal } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";
import { MLFeatures, ModelEvaluation, PredictionResult } from "../types";
import { AdherenceClassLabel } from "../components/StatusLabel";

interface MetricsResponse {
  trainedAt: string;
  datasetRows: number;
  trainRows: number;
  testRows: number;
  evaluation: {
    decisionTree: ModelEvaluation;
    randomForest: ModelEvaluation;
  };
}

export default function PredictionPage() {
  const { selectedPatientId } = useAuth();
  const [modelChoice, setModelChoice] = useState<"Random Forest" | "Decision Tree">(
    "Random Forest"
  );
  const [features, setFeatures] = useState<MLFeatures | null>(null);
  const [prediction, setPrediction] = useState<PredictionResult | null>(null);
  const [metrics, setMetrics] = useState<MetricsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);

  const runPrediction = useCallback(
    async (override?: MLFeatures, chosenModel = modelChoice) => {
      setRunning(true);
      try {
        const res = await apiRequest<{
          features: MLFeatures;
          prediction: PredictionResult;
        }>("/api/ml/predict", {
          method: "POST",
          body: JSON.stringify({
            patientId: selectedPatientId,
            modelChoice: chosenModel,
            overrideFeatures: override,
          }),
        });
        setFeatures(res.features);
        setPrediction(res.prediction);
      } finally {
        setRunning(false);
      }
    },
    [selectedPatientId, modelChoice]
  );

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      try {
        const [mRes] = await Promise.all([
          apiRequest<MetricsResponse>("/api/ml/metrics"),
          runPrediction(undefined, modelChoice),
        ]);
        setMetrics(mRes);
      } finally {
        setLoading(false);
      }
    };
    init();
  }, [selectedPatientId]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleModelSwitch = (m: "Random Forest" | "Decision Tree") => {
    setModelChoice(m);
    if (features) runPrediction(features, m);
  };

  if (loading || !features || !prediction) {
    return (
      <div className="space-y-6">
        <div className="h-48 rounded-xl border border-slate-200 bg-white animate-pulse" />
        <div className="h-72 rounded-xl border border-slate-200 bg-white animate-pulse" />
      </div>
    );
  }

  const activeEval =
    modelChoice === "Decision Tree"
      ? metrics?.evaluation.decisionTree
      : metrics?.evaluation.randomForest;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Machine Learning Adherence Prediction
          </h1>
          <p className="text-sm text-slate-600">
            Decision Tree baseline and Random Forest ensemble trained on 15 clinical &
            behavioral attributes.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
          {(["Random Forest", "Decision Tree"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => handleModelSwitch(m)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                modelChoice === m
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Synthetic Dataset Clinical Disclaimer */}
      <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-900 flex items-start gap-2.5">
        <Info className="h-4 w-4 text-sky-700 shrink-0 mt-0.5" />
        <span>
          <strong>Demonstration Model Notice:</strong> Trained on a synthetic 600-record
          dataset ({metrics?.trainRows} training / {metrics?.testRows} held-out test
          records). All metrics below are calculated on the actual test split. Do not
          substitute model predictions for clinical judgment.
        </span>
      </div>

      {/* Prediction Output Card + Explainable AI */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 surface-card rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Brain className="h-5 w-5 text-teal-600" />
              <h2 className="font-display text-lg font-bold text-slate-900">
                Patient Adherence Prediction
              </h2>
            </div>
            <span className="text-xs font-mono text-slate-500">
              {prediction.modelUsed}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <p className="text-xs text-slate-500">Predicted Category</p>
              <div className="mt-1">
                <AdherenceClassLabel cls={prediction.predictedClass} />
              </div>
            </div>
            <div>
              <p className="text-xs text-slate-500">Historical Adherence</p>
              <p className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">
                {features.historicalAdherence}%
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Risk Level</p>
              <p className="mt-1 font-display text-lg font-bold text-slate-900">
                {prediction.riskLevel}
              </p>
            </div>
          </div>

          {/* Class Probability Breakdown */}
          <div className="space-y-2 pt-2">
            <p className="text-xs font-semibold text-slate-700">
              Class Probability Distribution
            </p>
            {(["GOOD", "MODERATE", "POOR"] as const).map((cls) => {
              const pct = Math.round((prediction.classProbabilities[cls] ?? 0) * 100);
              const barColor =
                cls === "GOOD"
                  ? "bg-emerald-600"
                  : cls === "MODERATE"
                  ? "bg-amber-500"
                  : "bg-red-600";
              return (
                <div key={cls} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-slate-700">{cls}</span>
                    <span className="font-mono text-slate-700 tabular-nums">{pct}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full ${barColor}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
            <h3 className="text-xs font-bold text-slate-900">
              Why Is Your Adherence Risk Increasing?
            </h3>
            <ul className="space-y-1.5 text-xs text-slate-700">
              {prediction.importantFactors.map((f, i) => (
                <li key={i} className="flex items-start gap-2">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-lg border border-teal-200 bg-teal-50 p-3.5 text-xs text-teal-900">
            <p className="font-semibold">Suggested System Action</p>
            <p className="mt-1">{prediction.suggestedAction}</p>
          </div>

          <div className="text-xs text-slate-500 pt-1">
            Model Agreement · Decision Tree:{" "}
            <strong className="text-slate-800">{prediction.decisionTreeClass}</strong> ·
            Random Forest:{" "}
            <strong className="text-slate-800">{prediction.randomForestClass}</strong>
          </div>
        </div>

        {/* Interactive 15-Feature What-If Simulator */}
        <div className="lg:col-span-6 surface-card rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-teal-600" />
              <h2 className="font-display text-base font-bold text-slate-900">
                15-Feature Interactive Risk Simulator
              </h2>
            </div>
            <button
              type="button"
              disabled={running}
              onClick={() => runPrediction(features, modelChoice)}
              className="rounded-lg bg-teal-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
            >
              {running ? "Predicting..." : "Run Prediction"}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                1. Age Group
              </label>
              <select
                value={features.ageGroup}
                onChange={(e) => setFeatures({ ...features, ageGroup: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white"
              >
                <option value="0-17">0-17</option>
                <option value="18-44">18-44</option>
                <option value="45-64">45-64</option>
                <option value="65+">65+</option>
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">
                2. Patient Type
              </label>
              <select
                value={features.patientType}
                onChange={(e) =>
                  setFeatures({ ...features, patientType: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white"
              >
                <option value="Elderly">Elderly</option>
                <option value="Pediatric Dependent">Pediatric Dependent</option>
                <option value="Chronic Care">Chronic Care</option>
                <option value="Adult Routine">Adult Routine</option>
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">
                3. Daily Frequency ({features.medicationFrequency}x)
              </label>
              <input
                type="range"
                min={1}
                max={4}
                value={features.medicationFrequency}
                onChange={(e) =>
                  setFeatures({
                    ...features,
                    medicationFrequency: Number(e.target.value),
                  })
                }
                className="w-full"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">
                4. Active Medications ({features.numberOfMedications})
              </label>
              <input
                type="range"
                min={1}
                max={8}
                value={features.numberOfMedications}
                onChange={(e) =>
                  setFeatures({
                    ...features,
                    numberOfMedications: Number(e.target.value),
                  })
                }
                className="w-full"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">
                5. Previous Missed Doses ({features.previousMissedDoses})
              </label>
              <input
                type="range"
                min={0}
                max={18}
                value={features.previousMissedDoses}
                onChange={(e) =>
                  setFeatures({
                    ...features,
                    previousMissedDoses: Number(e.target.value),
                  })
                }
                className="w-full"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">
                6. Previous Late Doses ({features.previousLateDoses})
              </label>
              <input
                type="range"
                min={0}
                max={20}
                value={features.previousLateDoses}
                onChange={(e) =>
                  setFeatures({
                    ...features,
                    previousLateDoses: Number(e.target.value),
                  })
                }
                className="w-full"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">
                7. Historical Adherence ({features.historicalAdherence}%)
              </label>
              <input
                type="range"
                min={25}
                max={100}
                value={features.historicalAdherence}
                onChange={(e) =>
                  setFeatures({
                    ...features,
                    historicalAdherence: Number(e.target.value),
                  })
                }
                className="w-full"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">
                8. Reminder Response ({features.reminderResponseTime} min)
              </label>
              <input
                type="range"
                min={2}
                max={120}
                value={features.reminderResponseTime}
                onChange={(e) =>
                  setFeatures({
                    ...features,
                    reminderResponseTime: Number(e.target.value),
                  })
                }
                className="w-full"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">
                9. Refill History
              </label>
              <select
                value={features.refillHistory}
                onChange={(e) =>
                  setFeatures({ ...features, refillHistory: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white"
              >
                <option value="On Time">On Time</option>
                <option value="Occasionally Delayed">Occasionally Delayed</option>
                <option value="Frequently Late">Frequently Late</option>
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">
                10. Days Since Appointment ({features.daysSinceLastAppointment}d)
              </label>
              <input
                type="range"
                min={1}
                max={90}
                value={features.daysSinceLastAppointment}
                onChange={(e) =>
                  setFeatures({
                    ...features,
                    daysSinceLastAppointment: Number(e.target.value),
                  })
                }
                className="w-full"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">
                11. Forgetfulness Indicator
              </label>
              <select
                value={features.forgetfulness}
                onChange={(e) =>
                  setFeatures({ ...features, forgetfulness: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white"
              >
                <option value="Low">Low</option>
                <option value="Occasional">Occasional</option>
                <option value="Frequent">Frequent</option>
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">
                12. Socioeconomic Support
              </label>
              <select
                value={features.socioeconomicFactor}
                onChange={(e) =>
                  setFeatures({ ...features, socioeconomicFactor: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white"
              >
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">
                13. Therapy Complexity
              </label>
              <select
                value={features.therapyComplexity}
                onChange={(e) =>
                  setFeatures({ ...features, therapyComplexity: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white"
              >
                <option value="Simple">Simple</option>
                <option value="Moderate">Moderate</option>
                <option value="Complex">Complex</option>
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">
                14. Condition Factor
              </label>
              <select
                value={features.conditionFactor}
                onChange={(e) =>
                  setFeatures({ ...features, conditionFactor: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white"
              >
                <option value="Chronic Stable">Chronic Stable</option>
                <option value="Chronic Multiple">Chronic Multiple</option>
                <option value="Complex Regimen">Complex Regimen</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block font-medium text-slate-700 mb-1">
                15. Health-System Support Factor
              </label>
              <select
                value={features.healthSystemFactor}
                onChange={(e) =>
                  setFeatures({ ...features, healthSystemFactor: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white"
              >
                <option value="Strong Clinic Follow-up">Strong Clinic Follow-up</option>
                <option value="Good Support">Good Support</option>
                <option value="Limited Access">Limited Access</option>
              </select>
            </div>
          </div>

          {/* Decision Tree Path Trace */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
            <p className="font-semibold text-slate-800">
              Decision Tree Explainable Split Path
            </p>
            <p className="font-mono text-[11px] text-slate-600 leading-relaxed">
              {prediction.decisionPath.join(" -> ")} {" => "} {prediction.decisionTreeClass}
            </p>
          </div>
        </div>
      </div>

      {/* Model Comparison, Confusion Matrix & Feature Importance */}
      {metrics && activeEval && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 surface-card rounded-xl border border-slate-200 bg-white p-6 space-y-5">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Model Evaluation Comparison (Test Split n={metrics.testRows})
              </h2>
              <p className="text-xs text-slate-500">
                Real test-set metrics computed after 80/20 stratified split
              </p>
            </div>

            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2">Metric</th>
                  <th className="py-2 text-right">Decision Tree</th>
                  <th className="py-2 text-right">Random Forest</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                <tr>
                  <td className="py-2.5 font-sans font-medium text-slate-700">Accuracy</td>
                  <td className="py-2.5 text-right">
                    {(metrics.evaluation.decisionTree.accuracy * 100).toFixed(1)}%
                  </td>
                  <td className="py-2.5 text-right font-semibold text-teal-700">
                    {(metrics.evaluation.randomForest.accuracy * 100).toFixed(1)}%
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 font-sans font-medium text-slate-700">
                    Precision (Weighted)
                  </td>
                  <td className="py-2.5 text-right">
                    {(metrics.evaluation.decisionTree.precisionWeighted * 100).toFixed(1)}%
                  </td>
                  <td className="py-2.5 text-right font-semibold text-teal-700">
                    {(metrics.evaluation.randomForest.precisionWeighted * 100).toFixed(1)}%
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 font-sans font-medium text-slate-700">
                    Recall (Weighted)
                  </td>
                  <td className="py-2.5 text-right">
                    {(metrics.evaluation.decisionTree.recallWeighted * 100).toFixed(1)}%
                  </td>
                  <td className="py-2.5 text-right font-semibold text-teal-700">
                    {(metrics.evaluation.randomForest.recallWeighted * 100).toFixed(1)}%
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 font-sans font-medium text-slate-700">
                    F1-Score (Weighted)
                  </td>
                  <td className="py-2.5 text-right">
                    {(metrics.evaluation.decisionTree.f1Weighted * 100).toFixed(1)}%
                  </td>
                  <td className="py-2.5 text-right font-semibold text-teal-700">
                    {(metrics.evaluation.randomForest.f1Weighted * 100).toFixed(1)}%
                  </td>
                </tr>
              </tbody>
            </table>

            {/* 3x3 Confusion Matrix */}
            <div className="space-y-2 pt-2">
              <p className="text-xs font-semibold text-slate-800">
                Confusion Matrix ({modelChoice})
              </p>
              <table className="w-full text-center text-xs border border-slate-200 rounded-lg overflow-hidden">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="p-2 text-left">Actual \ Pred</th>
                    {activeEval.labels.map((lbl) => (
                      <th key={lbl} className="p-2">
                        {lbl}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                  {activeEval.confusionMatrix.map((row, rIdx) => (
                    <tr key={rIdx}>
                      <td className="p-2 text-left font-sans font-semibold text-slate-700 bg-slate-50">
                        {activeEval.labels[rIdx]}
                      </td>
                      {row.map((val, cIdx) => (
                        <td
                          key={cIdx}
                          className={`p-2 ${
                            rIdx === cIdx
                              ? "bg-teal-50 font-bold text-teal-900"
                              : "text-slate-600"
                          }`}
                        >
                          {val}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lg:col-span-7 surface-card rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Trained Feature Importances ({modelChoice})
                </h2>
                <p className="text-xs text-slate-500">
                  Gini impurity reduction across the synthetic training cohort
                </p>
              </div>
              <CheckCircle2 className="h-4 w-4 text-teal-600" />
            </div>

            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={activeEval.featureImportances.slice(0, 8)}
                  layout="vertical"
                  margin={{ left: 30, right: 20 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 11, fill: "#64748B" }}
                    tickFormatter={(v: number) => `${Math.round(v * 100)}%`}
                  />
                  <YAxis
                    dataKey="feature"
                    type="category"
                    width={175}
                    tick={{ fontSize: 11, fill: "#334155" }}
                  />
                  <Tooltip
                    formatter={(val) => `${(Number(val ?? 0) * 100).toFixed(1)}%`}
                  />
                  <Bar dataKey="importance" fill="#0D9488" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

import fs from "fs";
import path from "path";

export type AdherenceClass = "GOOD" | "MODERATE" | "POOR";

export interface MLFeatures {
  ageGroup: string;
  patientType: string;
  medicationFrequency: number;
  numberOfMedications: number;
  previousMissedDoses: number;
  previousLateDoses: number;
  historicalAdherence: number;
  reminderResponseTime: number;
  refillHistory: string;
  daysSinceLastAppointment: number;
  forgetfulness: string;
  socioeconomicFactor: string;
  therapyComplexity: string;
  conditionFactor: string;
  healthSystemFactor: string;
}

interface TreeNode {
  isLeaf: boolean;
  prediction?: AdherenceClass;
  classProbs?: Record<AdherenceClass, number>;
  featureIndex?: number;
  featureName?: string;
  threshold?: number;
  left?: TreeNode;
  right?: TreeNode;
  samples: number;
  impurity: number;
}

export interface ClassMetrics {
  precision: number;
  recall: number;
  f1Score: number;
  support: number;
}

export interface ModelEvaluation {
  accuracy: number;
  precisionWeighted: number;
  recallWeighted: number;
  f1Weighted: number;
  confusionMatrix: number[][];
  labels: AdherenceClass[];
  perClass: Record<AdherenceClass, ClassMetrics>;
  featureImportances: { feature: string; importance: number }[];
}

export interface TrainedModelArtifact {
  trainedAt: string;
  datasetRows: number;
  trainRows: number;
  testRows: number;
  featureNames: string[];
  decisionTree: TreeNode;
  randomForest: TreeNode[];
  evaluation: {
    decisionTree: ModelEvaluation;
    randomForest: ModelEvaluation;
  };
}

export interface PredictionOutput {
  predictedClass: AdherenceClass;
  riskLevel: "Low" | "Moderate" | "High";
  confidence: number;
  classProbabilities: Record<AdherenceClass, number>;
  modelUsed: "Decision Tree" | "Random Forest";
  decisionTreeClass: AdherenceClass;
  randomForestClass: AdherenceClass;
  importantFactors: string[];
  decisionPath: string[];
  suggestedAction: string;
}

const CLASSES: AdherenceClass[] = ["GOOD", "MODERATE", "POOR"];

const FEATURE_NAMES = [
  "Age_Group_Code",
  "Patient_Type_Code",
  "Medication_Frequency",
  "Number_of_Medications",
  "Previous_Missed_Doses",
  "Previous_Late_Doses",
  "Historical_Adherence",
  "Reminder_Response_Time",
  "Refill_History_Code",
  "Days_Since_Last_Appointment",
  "Forgetfulness_Code",
  "Socioeconomic_Code",
  "Therapy_Complexity_Code",
  "Condition_Factor_Code",
  "Health_System_Code",
];

const READABLE_FEATURE_LABELS: Record<string, string> = {
  Age_Group_Code: "Patient Age Group",
  Patient_Type_Code: "Patient Care Profile",
  Medication_Frequency: "Daily Medication Frequency",
  Number_of_Medications: "Number of Prescribed Medications",
  Previous_Missed_Doses: "Previous Missed Doses",
  Previous_Late_Doses: "Previous Late Doses",
  Historical_Adherence: "Historical Adherence Percentage",
  Reminder_Response_Time: "Reminder Response Delay (min)",
  Refill_History_Code: "Medication Refill Consistency",
  Days_Since_Last_Appointment: "Days Since Last Appointment",
  Forgetfulness_Code: "Forgetfulness Risk Indicator",
  Socioeconomic_Code: "Socioeconomic Support Level",
  Therapy_Complexity_Code: "Therapy Regimen Complexity",
  Condition_Factor_Code: "Condition Stability Factor",
  Health_System_Code: "Health System Support Access",
};

function mulberry32(seed: number) {
  let a = seed;
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function encodeFeatures(f: MLFeatures): number[] {
  const ageMap: Record<string, number> = {
    "0-17": 0,
    "18-44": 1,
    "45-64": 2,
    "65+": 3,
  };
  const typeMap: Record<string, number> = {
    "Adult Routine": 0,
    "Pediatric Dependent": 1,
    "Chronic Care": 2,
    Elderly: 3,
  };
  const refillMap: Record<string, number> = {
    "On Time": 0,
    "Occasionally Delayed": 1,
    "Frequently Late": 2,
  };
  const forgetMap: Record<string, number> = {
    Low: 0,
    Occasional: 1,
    Frequent: 2,
  };
  const socioMap: Record<string, number> = {
    High: 0,
    Medium: 1,
    Low: 2,
  };
  const complexityMap: Record<string, number> = {
    Simple: 0,
    Moderate: 1,
    Complex: 2,
  };
  const condMap: Record<string, number> = {
    "Chronic Stable": 0,
    "Chronic Multiple": 1,
    "Complex Regimen": 2,
  };
  const healthMap: Record<string, number> = {
    "Strong Clinic Follow-up": 0,
    "Good Support": 1,
    "Limited Access": 2,
  };

  return [
    ageMap[f.ageGroup] ?? 2,
    typeMap[f.patientType] ?? 2,
    f.medicationFrequency,
    f.numberOfMedications,
    f.previousMissedDoses,
    f.previousLateDoses,
    f.historicalAdherence,
    f.reminderResponseTime,
    refillMap[f.refillHistory] ?? 1,
    f.daysSinceLastAppointment,
    forgetMap[f.forgetfulness] ?? 1,
    socioMap[f.socioeconomicFactor] ?? 1,
    complexityMap[f.therapyComplexity] ?? 1,
    condMap[f.conditionFactor] ?? 1,
    healthMap[f.healthSystemFactor] ?? 1,
  ];
}

function generateSyntheticDataset(numRows = 600): {
  csvContent: string;
  X: number[][];
  y: AdherenceClass[];
} {
  const rng = mulberry32(42);
  const ageGroups = ["0-17", "18-44", "45-64", "65+"];
  const patientTypes = ["Adult Routine", "Pediatric Dependent", "Chronic Care", "Elderly"];
  const refillHistories = ["On Time", "Occasionally Delayed", "Frequently Late"];
  const forgetfulnessLevels = ["Low", "Occasional", "Frequent"];
  const socioLevels = ["High", "Medium", "Low"];
  const complexities = ["Simple", "Moderate", "Complex"];
  const conditions = ["Chronic Stable", "Chronic Multiple", "Complex Regimen"];
  const healthSystems = ["Strong Clinic Follow-up", "Good Support", "Limited Access"];

  const headers = [
    "Patient_ID",
    "Age_Group",
    "Patient_Type",
    "Medication_Frequency",
    "Number_of_Medications",
    "Previous_Missed_Doses",
    "Previous_Late_Doses",
    "Historical_Adherence",
    "Reminder_Response_Time",
    "Refill_History",
    "Days_Since_Last_Appointment",
    "Forgetfulness",
    "Socioeconomic_Factor",
    "Therapy_Complexity",
    "Condition_Factor",
    "Health_System_Factor",
    "Adherence_Rate",
    "Adherence_Class",
  ];

  const rows: string[] = [headers.join(",")];
  const X: number[][] = [];
  const y: AdherenceClass[] = [];

  for (let i = 1; i <= numRows; i++) {
    const ageGroup = ageGroups[Math.floor(rng() * ageGroups.length)];
    const patientType =
      ageGroup === "0-17"
        ? "Pediatric Dependent"
        : ageGroup === "65+"
        ? rng() < 0.75
          ? "Elderly"
          : "Chronic Care"
        : patientTypes[Math.floor(rng() * 3)];

    const medicationFrequency = 1 + Math.floor(rng() * 4);
    const numberOfMedications = 1 + Math.floor(rng() * 7);
    const forgetfulness = forgetfulnessLevels[Math.floor(rng() * 3)];
    const socioeconomicFactor = socioLevels[Math.floor(rng() * 3)];
    const therapyComplexity =
      numberOfMedications >= 5 || medicationFrequency >= 3
        ? complexities[1 + Math.floor(rng() * 2)]
        : complexities[Math.floor(rng() * 2)];
    const conditionFactor = conditions[Math.floor(rng() * 3)];
    const healthSystemFactor = healthSystems[Math.floor(rng() * 3)];
    const daysSinceLastAppointment = 2 + Math.floor(rng() * 88);

    // Derive realistic correlated counts
    const baseForget = forgetfulness === "Frequent" ? 5 : forgetfulness === "Occasional" ? 2 : 0;
    const baseComplex = therapyComplexity === "Complex" ? 3 : therapyComplexity === "Moderate" ? 1 : 0;
    const previousMissedDoses = Math.min(
      18,
      Math.max(0, Math.round(baseForget * 1.4 + baseComplex * 0.9 + (rng() * 4 - 1)))
    );
    const previousLateDoses = Math.min(
      20,
      Math.max(0, Math.round(baseForget * 1.2 + medicationFrequency * 1.1 + (rng() * 4 - 1)))
    );
    const reminderResponseTime = Math.min(
      120,
      Math.max(
        2,
        Math.round(
          6 +
            previousMissedDoses * 3.1 +
            previousLateDoses * 1.8 +
            (ageGroup === "65+" ? 8 : 0) +
            (rng() * 14 - 7)
        )
      )
    );
    const refillHistory =
      previousMissedDoses >= 6
        ? refillHistories[1 + Math.floor(rng() * 2)]
        : previousMissedDoses <= 2 && rng() < 0.75
        ? "On Time"
        : refillHistories[Math.floor(rng() * 3)];

    // Compute historical adherence & target adherence rate with realistic clinical relationships
    const penalty =
      previousMissedDoses * 2.9 +
      previousLateDoses * 1.2 +
      (reminderResponseTime > 35 ? 7 : reminderResponseTime > 20 ? 3 : 0) +
      (numberOfMedications >= 5 ? 5 : 0) +
      (daysSinceLastAppointment > 45 ? 4 : 0) +
      (forgetfulness === "Frequent" ? 6 : 0) +
      (socioeconomicFactor === "Low" ? 4 : 0) +
      (healthSystemFactor === "Limited Access" ? 4 : 0) +
      (refillHistory === "Frequently Late" ? 5 : 0);

    const historicalAdherence = Number(
      Math.min(99, Math.max(25, 96 - penalty * 0.92 + (rng() * 8 - 4))).toFixed(1)
    );
    const adherenceRate = Number(
      Math.min(
        99,
        Math.max(
          22,
          historicalAdherence * 0.78 +
            (100 - penalty * 1.05) * 0.22 +
            (rng() * 6 - 3)
        )
      ).toFixed(1)
    );

    const adherenceClass: AdherenceClass =
      adherenceRate >= 80 ? "GOOD" : adherenceRate >= 60 ? "MODERATE" : "POOR";

    rows.push(
      [
        `SYN-${String(i).padStart(4, "0")}`,
        ageGroup,
        patientType,
        medicationFrequency,
        numberOfMedications,
        previousMissedDoses,
        previousLateDoses,
        historicalAdherence,
        reminderResponseTime,
        refillHistory,
        daysSinceLastAppointment,
        forgetfulness,
        socioeconomicFactor,
        therapyComplexity,
        conditionFactor,
        healthSystemFactor,
        adherenceRate,
        adherenceClass,
      ].join(",")
    );

    X.push(
      encodeFeatures({
        ageGroup,
        patientType,
        medicationFrequency,
        numberOfMedications,
        previousMissedDoses,
        previousLateDoses,
        historicalAdherence,
        reminderResponseTime,
        refillHistory,
        daysSinceLastAppointment,
        forgetfulness,
        socioeconomicFactor,
        therapyComplexity,
        conditionFactor,
        healthSystemFactor,
      })
    );
    y.push(adherenceClass);
  }

  return { csvContent: rows.join("\n"), X, y };
}

function giniImpurity(labels: AdherenceClass[]): number {
  const n = labels.length;
  if (n === 0) return 0;
  const counts: Record<AdherenceClass, number> = { GOOD: 0, MODERATE: 0, POOR: 0 };
  for (const l of labels) counts[l]++;
  let sumSq = 0;
  for (const c of CLASSES) {
    const p = counts[c] / n;
    sumSq += p * p;
  }
  return 1 - sumSq;
}

function classDistribution(labels: AdherenceClass[]): Record<AdherenceClass, number> {
  const n = labels.length || 1;
  const counts: Record<AdherenceClass, number> = { GOOD: 0, MODERATE: 0, POOR: 0 };
  for (const l of labels) counts[l]++;
  return {
    GOOD: Number((counts.GOOD / n).toFixed(4)),
    MODERATE: Number((counts.MODERATE / n).toFixed(4)),
    POOR: Number((counts.POOR / n).toFixed(4)),
  };
}

function majorityClass(labels: AdherenceClass[]): AdherenceClass {
  const counts: Record<AdherenceClass, number> = { GOOD: 0, MODERATE: 0, POOR: 0 };
  for (const l of labels) counts[l]++;
  let best: AdherenceClass = "GOOD";
  let bestCount = -1;
  for (const c of CLASSES) {
    if (counts[c] > bestCount) {
      bestCount = counts[c];
      best = c;
    }
  }
  return best;
}

function buildDecisionTree(
  X: number[][],
  y: AdherenceClass[],
  depth: number,
  maxDepth: number,
  minSamplesSplit: number,
  maxFeatures: number | null,
  rng: () => number,
  importancesAccumulator: number[]
): TreeNode {
  const n = y.length;
  const impurity = giniImpurity(y);
  const probs = classDistribution(y);

  if (depth >= maxDepth || n < minSamplesSplit || impurity === 0) {
    return {
      isLeaf: true,
      prediction: majorityClass(y),
      classProbs: probs,
      samples: n,
      impurity,
    };
  }

  const totalFeatures = X[0].length;
  let candidateFeatures = Array.from({ length: totalFeatures }, (_, i) => i);
  if (maxFeatures !== null && maxFeatures < totalFeatures) {
    // Fisher-Yates partial shuffle for Random Forest feature subsampling
    for (let i = candidateFeatures.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [candidateFeatures[i], candidateFeatures[j]] = [
        candidateFeatures[j],
        candidateFeatures[i],
      ];
    }
    candidateFeatures = candidateFeatures.slice(0, maxFeatures);
  }

  let bestGain = 0;
  let bestFeature = -1;
  let bestThreshold = 0;
  let bestLeftIdx: number[] = [];
  let bestRightIdx: number[] = [];

  for (const fIdx of candidateFeatures) {
    const uniqueVals = Array.from(new Set(X.map((row) => row[fIdx]))).sort(
      (a, b) => a - b
    );
    if (uniqueVals.length <= 1) continue;

    // Sample up to 16 midpoints for fast exact/near-exact splitting
    const step = Math.max(1, Math.floor((uniqueVals.length - 1) / 16));
    for (let k = 0; k < uniqueVals.length - 1; k += step) {
      const threshold = (uniqueVals[k] + uniqueVals[k + 1]) / 2;
      const leftIdx: number[] = [];
      const rightIdx: number[] = [];
      for (let i = 0; i < n; i++) {
        if (X[i][fIdx] <= threshold) leftIdx.push(i);
        else rightIdx.push(i);
      }
      if (leftIdx.length === 0 || rightIdx.length === 0) continue;

      const leftGini = giniImpurity(leftIdx.map((i) => y[i]));
      const rightGini = giniImpurity(rightIdx.map((i) => y[i]));
      const weightedGini =
        (leftIdx.length / n) * leftGini + (rightIdx.length / n) * rightGini;
      const gain = impurity - weightedGini;

      if (gain > bestGain) {
        bestGain = gain;
        bestFeature = fIdx;
        bestThreshold = threshold;
        bestLeftIdx = leftIdx;
        bestRightIdx = rightIdx;
      }
    }
  }

  if (bestFeature === -1 || bestGain <= 1e-6) {
    return {
      isLeaf: true,
      prediction: majorityClass(y),
      classProbs: probs,
      samples: n,
      impurity,
    };
  }

  importancesAccumulator[bestFeature] += n * bestGain;

  const leftNode = buildDecisionTree(
    bestLeftIdx.map((i) => X[i]),
    bestLeftIdx.map((i) => y[i]),
    depth + 1,
    maxDepth,
    minSamplesSplit,
    maxFeatures,
    rng,
    importancesAccumulator
  );

  const rightNode = buildDecisionTree(
    bestRightIdx.map((i) => X[i]),
    bestRightIdx.map((i) => y[i]),
    depth + 1,
    maxDepth,
    minSamplesSplit,
    maxFeatures,
    rng,
    importancesAccumulator
  );

  return {
    isLeaf: false,
    featureIndex: bestFeature,
    featureName: FEATURE_NAMES[bestFeature],
    threshold: Number(bestThreshold.toFixed(4)),
    left: leftNode,
    right: rightNode,
    samples: n,
    impurity: Number(impurity.toFixed(4)),
  };
}

function predictSingleTree(
  node: TreeNode,
  x: number[],
  pathTrace?: string[]
): { prediction: AdherenceClass; probs: Record<AdherenceClass, number> } {
  if (node.isLeaf || node.featureIndex === undefined || node.threshold === undefined) {
    return {
      prediction: node.prediction ?? "MODERATE",
      probs: node.classProbs ?? { GOOD: 0.33, MODERATE: 0.34, POOR: 0.33 },
    };
  }
  const val = x[node.featureIndex];
  const label = READABLE_FEATURE_LABELS[node.featureName ?? ""] ?? node.featureName;
  if (val <= node.threshold) {
    if (pathTrace) {
      pathTrace.push(`${label} (${val}) <= ${node.threshold}`);
    }
    return predictSingleTree(node.left!, x, pathTrace);
  } else {
    if (pathTrace) {
      pathTrace.push(`${label} (${val}) > ${node.threshold}`);
    }
    return predictSingleTree(node.right!, x, pathTrace);
  }
}

function evaluatePredictions(
  yTrue: AdherenceClass[],
  yPred: AdherenceClass[],
  rawImportances: number[]
): ModelEvaluation {
  const matrix = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  for (let i = 0; i < yTrue.length; i++) {
    const r = CLASSES.indexOf(yTrue[i]);
    const c = CLASSES.indexOf(yPred[i]);
    if (r >= 0 && c >= 0) matrix[r][c]++;
  }

  let correct = 0;
  for (let k = 0; k < 3; k++) correct += matrix[k][k];
  const accuracy = yTrue.length ? correct / yTrue.length : 0;

  const perClass = {} as Record<AdherenceClass, ClassMetrics>;
  let precisionSum = 0;
  let recallSum = 0;
  let f1Sum = 0;
  const total = yTrue.length || 1;

  for (let k = 0; k < 3; k++) {
    const cls = CLASSES[k];
    const tp = matrix[k][k];
    const fp = matrix[0][k] + matrix[1][k] + matrix[2][k] - tp;
    const fn = matrix[k][0] + matrix[k][1] + matrix[k][2] - tp;
    const support = matrix[k][0] + matrix[k][1] + matrix[k][2];
    const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
    const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
    const f1Score =
      precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

    perClass[cls] = {
      precision: Number(precision.toFixed(4)),
      recall: Number(recall.toFixed(4)),
      f1Score: Number(f1Score.toFixed(4)),
      support,
    };
    precisionSum += precision * support;
    recallSum += recall * support;
    f1Sum += f1Score * support;
  }

  const impTotal = rawImportances.reduce((a, b) => a + b, 0) || 1;
  const featureImportances = FEATURE_NAMES.map((name, idx) => ({
    feature: READABLE_FEATURE_LABELS[name] ?? name,
    importance: Number((rawImportances[idx] / impTotal).toFixed(4)),
  })).sort((a, b) => b.importance - a.importance);

  return {
    accuracy: Number(accuracy.toFixed(4)),
    precisionWeighted: Number((precisionSum / total).toFixed(4)),
    recallWeighted: Number((recallSum / total).toFixed(4)),
    f1Weighted: Number((f1Sum / total).toFixed(4)),
    confusionMatrix: matrix,
    labels: CLASSES,
    perClass,
    featureImportances,
  };
}

const datasetPath = path.resolve(
  process.cwd(),
  "ml/dataset/meditrack_adherence_synthetic.csv"
);
const modelPath = path.resolve(
  process.cwd(),
  "ml/saved_models/trained_models.json"
);

let cachedModel: TrainedModelArtifact | null = null;

export function trainAndSaveModels(): TrainedModelArtifact {
  const { csvContent, X, y } = generateSyntheticDataset(600);

  fs.mkdirSync(path.dirname(datasetPath), { recursive: true });
  fs.writeFileSync(datasetPath, csvContent, "utf8");

  // Deterministic 80/20 split
  const rng = mulberry32(2026);
  const indices = Array.from({ length: X.length }, (_, i) => i);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  const splitIdx = Math.floor(indices.length * 0.8);
  const trainIdx = indices.slice(0, splitIdx);
  const testIdx = indices.slice(splitIdx);

  const XTrain = trainIdx.map((i) => X[i]);
  const yTrain = trainIdx.map((i) => y[i]);
  const XTest = testIdx.map((i) => X[i]);
  const yTest = testIdx.map((i) => y[i]);

  // 1. Baseline Decision Tree Classifier
  const dtImportances = new Array(FEATURE_NAMES.length).fill(0);
  const decisionTree = buildDecisionTree(
    XTrain,
    yTrain,
    0,
    6,
    8,
    null,
    rng,
    dtImportances
  );
  const dtTestPreds = XTest.map((row) => predictSingleTree(decisionTree, row).prediction);
  const dtEval = evaluatePredictions(yTest, dtTestPreds, dtImportances);

  // 2. Random Forest Classifier (25 bootstrap trees, sqrt(15) ≈ 4 features per split)
  const rfImportances = new Array(FEATURE_NAMES.length).fill(0);
  const randomForest: TreeNode[] = [];
  const numTrees = 25;
  for (let t = 0; t < numTrees; t++) {
    const bootX: number[][] = [];
    const bootY: AdherenceClass[] = [];
    for (let i = 0; i < XTrain.length; i++) {
      const pick = Math.floor(rng() * XTrain.length);
      bootX.push(XTrain[pick]);
      bootY.push(yTrain[pick]);
    }
    const tree = buildDecisionTree(
      bootX,
      bootY,
      0,
      7,
      5,
      4,
      rng,
      rfImportances
    );
    randomForest.push(tree);
  }

  const rfTestPreds = XTest.map((row) => {
    const votes: Record<AdherenceClass, number> = { GOOD: 0, MODERATE: 0, POOR: 0 };
    for (const tree of randomForest) {
      const res = predictSingleTree(tree, row);
      votes.GOOD += res.probs.GOOD;
      votes.MODERATE += res.probs.MODERATE;
      votes.POOR += res.probs.POOR;
    }
    return CLASSES.reduce((best, cur) => (votes[cur] > votes[best] ? cur : best), "GOOD" as AdherenceClass);
  });
  const rfEval = evaluatePredictions(yTest, rfTestPreds, rfImportances);

  const artifact: TrainedModelArtifact = {
    trainedAt: new Date().toISOString(),
    datasetRows: X.length,
    trainRows: XTrain.length,
    testRows: XTest.length,
    featureNames: FEATURE_NAMES,
    decisionTree,
    randomForest,
    evaluation: {
      decisionTree: dtEval,
      randomForest: rfEval,
    },
  };

  fs.mkdirSync(path.dirname(modelPath), { recursive: true });
  fs.writeFileSync(modelPath, JSON.stringify(artifact, null, 2), "utf8");
  cachedModel = artifact;
  return artifact;
}

export function getTrainedModels(): TrainedModelArtifact {
  if (cachedModel) return cachedModel;
  if (fs.existsSync(modelPath)) {
    try {
      const loaded = JSON.parse(
        fs.readFileSync(modelPath, "utf8")
      ) as TrainedModelArtifact;
      cachedModel = loaded;
      return loaded;
    } catch {
      return trainAndSaveModels();
    }
  }
  return trainAndSaveModels();
}

export function predictAdherence(
  features: MLFeatures,
  modelChoice: "Random Forest" | "Decision Tree" = "Random Forest"
): PredictionOutput {
  const model = getTrainedModels();
  const x = encodeFeatures(features);

  const decisionPath: string[] = [];
  const dtRes = predictSingleTree(model.decisionTree, x, decisionPath);

  const rfVotes: Record<AdherenceClass, number> = { GOOD: 0, MODERATE: 0, POOR: 0 };
  for (const tree of model.randomForest) {
    const r = predictSingleTree(tree, x);
    rfVotes.GOOD += r.probs.GOOD;
    rfVotes.MODERATE += r.probs.MODERATE;
    rfVotes.POOR += r.probs.POOR;
  }
  const treeCount = model.randomForest.length || 1;
  const rfProbs: Record<AdherenceClass, number> = {
    GOOD: Number((rfVotes.GOOD / treeCount).toFixed(3)),
    MODERATE: Number((rfVotes.MODERATE / treeCount).toFixed(3)),
    POOR: Number((rfVotes.POOR / treeCount).toFixed(3)),
  };
  const rfClass = CLASSES.reduce(
    (best, cur) => (rfProbs[cur] > rfProbs[best] ? cur : best),
    "GOOD" as AdherenceClass
  );

  const chosenClass = modelChoice === "Decision Tree" ? dtRes.prediction : rfClass;
  const chosenProbs = modelChoice === "Decision Tree" ? dtRes.probs : rfProbs;

  const riskLevel =
    chosenClass === "GOOD" ? "Low" : chosenClass === "MODERATE" ? "Moderate" : "High";

  // Explainable AI factors derived from actual feature values + trained feature importances
  const factors: string[] = [];
  if (features.previousMissedDoses >= 3) {
    factors.push(`Repeated missed doses (${features.previousMissedDoses} in recent cycle)`);
  }
  if (features.previousLateDoses >= 4) {
    factors.push(`Frequent late dose confirmations (${features.previousLateDoses} delayed doses)`);
  }
  if (features.reminderResponseTime >= 25) {
    factors.push(`Delayed reminder response average (${features.reminderResponseTime} minutes)`);
  }
  if (features.numberOfMedications >= 4 || features.medicationFrequency >= 3) {
    factors.push(
      `Multiple daily medications (${features.numberOfMedications} active prescriptions, ${features.medicationFrequency}x/day peak)`
    );
  }
  if (features.historicalAdherence < 75) {
    factors.push(`Declining historical adherence baseline (${features.historicalAdherence}%)`);
  }
  if (features.daysSinceLastAppointment >= 30) {
    factors.push(`Extended interval since last clinical review (${features.daysSinceLastAppointment} days)`);
  }
  if (features.forgetfulness === "Frequent" || features.forgetfulness === "Occasional") {
    factors.push(`Reported forgetfulness risk (${features.forgetfulness})`);
  }
  if (features.refillHistory !== "On Time") {
    factors.push(`Refill timing pattern (${features.refillHistory})`);
  }
  if (factors.length === 0) {
    factors.push("Consistent on-time intake pattern and timely reminder confirmations.");
  }

  let suggestedAction = "Maintain current reminder cadence and monthly adherence check-ins.";
  if (chosenClass === "MODERATE") {
    suggestedAction =
      "Enable Level 2 repeated reminders, shift notification window earlier by 15 minutes, and keep caregiver monitoring active.";
  } else if (chosenClass === "POOR") {
    suggestedAction =
      "Activate Level 3 caregiver escalation alerts, switch to Accessibility Voice Reminders, and schedule a clinician regimen review.";
  }

  return {
    predictedClass: chosenClass,
    riskLevel,
    confidence: Number((chosenProbs[chosenClass] * 100).toFixed(1)),
    classProbabilities: chosenProbs,
    modelUsed: modelChoice,
    decisionTreeClass: dtRes.prediction,
    randomForestClass: rfClass,
    importantFactors: factors.slice(0, 5),
    decisionPath,
    suggestedAction,
  };
}

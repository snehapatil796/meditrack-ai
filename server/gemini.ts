import { GoogleGenAI, Type } from "@google/genai";

export interface ExtractedPrescription {
  medicineName: string;
  prescribedDosage: string;
  frequency: string;
  scheduleSlots: string;
  prescribedTime: string;
  instructions: string;
  rawText: string;
}

export class GeminiOcrError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 500) {
    super(message);
    this.statusCode = statusCode;
  }
}

function formatGeminiError(err: unknown): GeminiOcrError {
  const raw = err instanceof Error ? err.message : String(err);
  let code = 500;
  let detail = raw;

  try {
    const parsed = JSON.parse(raw) as {
      error?: { code?: number; message?: string; status?: string };
    };
    if (parsed?.error) {
      code = parsed.error.code || 500;
      detail = parsed.error.message || raw;
    }
  } catch {
    // raw was not JSON
  }

  if (
    code === 403 ||
    code === 400 ||
    detail.includes("PERMISSION_DENIED") ||
    detail.includes("API_KEY_INVALID") ||
    detail.includes("free tier is not available")
  ) {
    return new GeminiOcrError(
      "Prescription OCR requires a billing-enabled Gemini API key for this project. Please select or update your API key in Settings > Secrets, or click 'Or enter prescription manually' to add your medication directly.",
      403
    );
  }

  if (code === 429 || detail.includes("RESOURCE_EXHAUSTED")) {
    return new GeminiOcrError(
      "Gemini API quota limit reached. Please select a billing-enabled API key in Settings > Secrets or enter your prescription manually.",
      429
    );
  }

  return new GeminiOcrError(detail || "Failed to scan prescription image.", code);
}

export async function extractPrescriptionFromImage(
  base64Image: string,
  mimeType: string
): Promise<ExtractedPrescription> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw new GeminiOcrError(
      "GEMINI_API_KEY is not configured. Please add your key in Settings > Secrets.",
      400
    );
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });

  const cleanBase64 = base64Image.includes(",")
    ? base64Image.split(",")[1]
    : base64Image;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: mimeType || "image/png",
              data: cleanBase64,
            },
          },
          {
            text: "Extract the prescribed medication details strictly as written on this prescription image. Do not invent or recommend dosages. If a field is unclear or missing, return an empty string.",
          },
        ],
      },
      config: {
        systemInstruction:
          "You are a clinical document OCR assistant. Extract only text explicitly visible on the prescription image. Never recommend or modify dosages.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            medicineName: { type: Type.STRING },
            prescribedDosage: { type: Type.STRING },
            frequency: { type: Type.STRING },
            scheduleSlots: { type: Type.STRING },
            prescribedTime: { type: Type.STRING },
            instructions: { type: Type.STRING },
            rawText: { type: Type.STRING },
          },
          required: [
            "medicineName",
            "prescribedDosage",
            "frequency",
            "scheduleSlots",
            "prescribedTime",
            "instructions",
            "rawText",
          ],
        },
      },
    });

    const rawJson = (response.text ?? "{}").trim();
    const parsed = JSON.parse(rawJson) as Partial<ExtractedPrescription>;
    return {
      medicineName: parsed.medicineName ?? "",
      prescribedDosage: parsed.prescribedDosage ?? "",
      frequency: parsed.frequency ?? "Once Daily",
      scheduleSlots: parsed.scheduleSlots ?? "Morning",
      prescribedTime: parsed.prescribedTime ?? "08:00",
      instructions: parsed.instructions ?? "",
      rawText: parsed.rawText ?? "",
    };
  } catch (err) {
    throw formatGeminiError(err);
  }
}

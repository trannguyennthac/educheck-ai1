import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function verifyFace(capturedImageBase64: string, profileImageBase64: string) {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: {
        parts: [
          { text: "Are these two images the same person? Return a JSON object with 'match' (boolean) and 'confidence' (0-1) and 'reason' (string for explanation)." },
          { inlineData: { mimeType: "image/jpeg", data: capturedImageBase64.split(',')[1] || capturedImageBase64 } },
          { inlineData: { mimeType: "image/jpeg", data: profileImageBase64.split(',')[1] || profileImageBase64 } }
        ]
      },
      config: {
        responseMimeType: "application/json"
      }
    });

    return JSON.parse(response.text);
  } catch (error) {
    console.error("AI Verification failed:", error);
    return { match: false, confidence: 0, reason: "Verification error" };
  }
}

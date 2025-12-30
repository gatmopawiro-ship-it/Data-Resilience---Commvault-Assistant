
import { GoogleGenAI, GenerateContentResponse } from "@google/genai";
import { SYSTEM_PROMPT } from "../constants";

export class GeminiService {
  private ai: GoogleGenAI;

  constructor() {
    // API key must be obtained exclusively from the environment variable process.env.API_KEY
    const apiKey = process.env.API_KEY;
    if (!apiKey) {
      throw new Error("API Key not found in environment.");
    }
    // Initialize GoogleGenAI with the API key using named parameter
    this.ai = new GoogleGenAI({ apiKey });
  }

  async *streamChat(
    history: { role: string; parts: { text: string }[] }[], 
    message: string, 
    attachments: { name: string; content: string }[] = []
  ) {
    try {
      // Create chat session with history and system instruction in the config
      const chat = this.ai.chats.create({
        model: 'gemini-3-pro-preview',
        history: history,
        config: {
          systemInstruction: SYSTEM_PROMPT,
          temperature: 0.7,
        }
      });

      // Construct the message parts including any attachments as text parts
      const messageParts = [{ text: message }];
      
      if (attachments.length > 0) {
        attachments.forEach(file => {
          messageParts.push({ 
            text: `ATTACHED LOG FILE [${file.name}]:\n\n${file.content}\n\n[End of ${file.name}]` 
          });
        });
      }

      // Send the message parts to the chat and stream the response
      const result = await chat.sendMessageStream({ 
        message: messageParts
      });
      
      for await (const chunk of result) {
        const response = chunk as GenerateContentResponse;
        // Use the .text property to access the generated content string
        if (response.text) {
          yield response.text;
        }
      }
    } catch (error: any) {
      console.error("Gemini stream error:", error);
      throw new Error(error.message || "Failed to generate response from AI.");
    }
  }
}


import { GoogleGenAI, GenerateContentResponse } from "@google/genai";

export class GeminiService {
  private ai: GoogleGenAI;

  constructor() {
    console.log("[GeminiService] Initializing service...");
    // API key must be obtained exclusively from the environment variable process.env.API_KEY
    const apiKey = process.env.API_KEY;
    if (!apiKey) {
      console.error("[GeminiService] Critical: API Key not found in environment variables.");
      throw new Error("API Key not found in environment.");
    }
    // Initialize GoogleGenAI with the API key using named parameter
    this.ai = new GoogleGenAI({ apiKey });
    console.log("[GeminiService] Service initialized successfully.");
  }

  async *streamChat(
    history: { role: string; parts: { text: string }[] }[], 
    message: string, 
    systemPrompt: string,
    attachments: { name: string; content: string }[] = []
  ) {
    try {
      console.log(`[GeminiService] Starting chat stream. Message length: ${message.length}, History count: ${history.length}, Attachments: ${attachments.length}`);
      
      // Create chat session with history and dynamic system instruction in the config
      const chat = this.ai.chats.create({
        model: 'gemini-3-pro-preview',
        history: history,
        config: {
          systemInstruction: systemPrompt,
          temperature: 0.7,
        }
      });

      // Construct the message parts including any attachments as text parts
      const messageParts = [{ text: message }];
      
      if (attachments.length > 0) {
        console.log("[GeminiService] Processing attachments for payload...");
        attachments.forEach(file => {
          messageParts.push({ 
            text: `ATTACHED LOG FILE [${file.name}]:\n\n${file.content}\n\n[End of ${file.name}]` 
          });
        });
      }

      // Send the message parts to the chat and stream the response
      console.log("[GeminiService] Sending message to Gemini API...");
      const result = await chat.sendMessageStream({ 
        message: messageParts
      });
      
      console.log("[GeminiService] Stream connection established. Receiving chunks...");
      let chunkCount = 0;

      for await (const chunk of result) {
        const response = chunk as GenerateContentResponse;
        // Use the .text property to access the generated content string
        if (response.text) {
          chunkCount++;
          yield response.text;
        }
      }
      console.log(`[GeminiService] Stream completed. Received ${chunkCount} chunks.`);
    } catch (error: any) {
      console.error("[GeminiService] Stream execution error:", error);
      throw new Error(error.message || "Failed to generate response from AI.");
    }
  }
}

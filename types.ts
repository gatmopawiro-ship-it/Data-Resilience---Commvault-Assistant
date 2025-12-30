
export enum Role {
  USER = 'user',
  ASSISTANT = 'assistant'
}

export interface Message {
  id: string;
  role: Role;
  content: string;
  timestamp: Date;
}

export interface HistoryItem {
  id: string;
  title: string;
  version: string;
  timestamp: Date;
  messages: Message[];
  summary: string;
}

export interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

export interface ChatState {
  messages: Message[];
  isLoading: boolean;
  error: string | null;
  history: HistoryItem[];
  isHistoryOpen: boolean;
}

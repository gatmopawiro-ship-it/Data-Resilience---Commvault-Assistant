
export enum Role {
  USER = 'user',
  ASSISTANT = 'assistant'
}

export enum AppMode {
  ARCHITECT = 'architect',
  IMPLEMENTATION = 'implementation',
  SUPPORT = 'support'
}

export interface Task {
  id: string;
  text: string;
  completed: boolean;
}

export interface Message {
  id: string;
  role: Role;
  content: string;
  timestamp: Date;
  tasks?: Task[];
}

export interface ChatState {
  messages: Message[];
  isLoading: boolean;
  error: string | null;
}

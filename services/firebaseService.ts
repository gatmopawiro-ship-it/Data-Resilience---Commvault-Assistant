
import { initializeApp, getApp, deleteApp, FirebaseApp } from "firebase/app";
import { 
  getFirestore, 
  collection, 
  addDoc, 
  getDocs, 
  query, 
  orderBy, 
  Timestamp,
  Firestore
} from "firebase/firestore";
import { HistoryItem, FirebaseConfig } from "../types";

export class FirebaseService {
  private db: Firestore | null = null;
  private app: FirebaseApp | null = null;
  private isConfigured: boolean = false;

  constructor(config?: FirebaseConfig) {
    if (config) {
      this.initialize(config);
    } else {
      const envConfig: FirebaseConfig = {
        apiKey: process.env.FIREBASE_API_KEY || '',
        authDomain: process.env.FIREBASE_AUTH_DOMAIN || '',
        projectId: process.env.FIREBASE_PROJECT_ID || '',
        storageBucket: process.env.FIREBASE_STORAGE_BUCKET || '',
        messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID || '',
        appId: process.env.FIREBASE_APP_ID || ''
      };
      if (envConfig.projectId && envConfig.apiKey) {
        this.initialize(envConfig);
      }
    }
  }

  async initialize(config: FirebaseConfig): Promise<boolean> {
    try {
      // Clean up existing app if it exists
      if (this.app) {
        await deleteApp(this.app);
      }

      if (!config.apiKey || !config.projectId) {
        this.isConfigured = false;
        this.db = null;
        this.app = null;
        return false;
      }

      this.app = initializeApp(config);
      this.db = getFirestore(this.app);
      this.isConfigured = true;
      return true;
    } catch (error) {
      console.error("Firebase initialization failed:", error);
      this.isConfigured = false;
      return false;
    }
  }

  async saveCase(historyItem: HistoryItem): Promise<string | null> {
    if (!this.db || !this.isConfigured) return null;

    try {
      const docRef = await addDoc(collection(this.db, "cases"), {
        ...historyItem,
        timestamp: Timestamp.fromDate(historyItem.timestamp),
        messages: historyItem.messages.map(m => ({
          ...m,
          timestamp: Timestamp.fromDate(m.timestamp)
        }))
      });
      return docRef.id;
    } catch (error) {
      console.error("Error saving case to Firestore:", error);
      return null;
    }
  }

  async getHistory(): Promise<HistoryItem[]> {
    if (!this.db || !this.isConfigured) return [];

    try {
      const q = query(collection(this.db, "cases"), orderBy("timestamp", "desc"));
      const querySnapshot = await getDocs(q);
      
      return querySnapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          title: data.title,
          version: data.version,
          summary: data.summary,
          timestamp: data.timestamp.toDate(),
          messages: data.messages.map((m: any) => ({
            ...m,
            timestamp: m.timestamp.toDate()
          }))
        } as HistoryItem;
      });
    } catch (error) {
      console.error("Error fetching history from Firestore:", error);
      return [];
    }
  }

  hasBackend(): boolean {
    return this.isConfigured;
  }
}

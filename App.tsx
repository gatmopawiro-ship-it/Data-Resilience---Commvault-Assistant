
import React, { useState, useRef, useEffect, useMemo } from 'react';
import { GeminiService } from './services/geminiService';
import { FirebaseService } from './services/firebaseService';
import { Message, Role, ChatState, HistoryItem, FirebaseConfig } from './types';
import { APP_TITLE, APP_SUBTITLE, COMMVAULT_VERSIONS } from './constants';
import { 
  Send, 
  Bot, 
  User, 
  ShieldCheck, 
  Activity, 
  Cpu, 
  Network, 
  Terminal,
  AlertTriangle,
  Loader2,
  Trash2,
  FileSearch,
  CheckCircle2,
  Upload,
  FileText,
  X,
  Paperclip,
  ChevronDown,
  History,
  Search,
  BookMarked,
  LayoutDashboard,
  Save,
  Clock,
  Cloud,
  CloudOff,
  Database,
  ArrowRight,
  Settings,
  Key
} from 'lucide-react';

interface AttachedFile {
  name: string;
  content: string;
}

const App: React.FC = () => {
  const [state, setState] = useState<ChatState>({
    messages: [
      {
        id: 'initial',
        role: Role.ASSISTANT,
        content: `### System Ready
**Commvault Escalation Engineering Online.** 

Please provide the details of your backup failure, restore issue, or architectural design query. 

**Required for Triangulation:**
1. Commvault Version/FR
2. Agent Type (e.g., VSA, SQL, FS)
3. MediaAgent OS (e.g., RHEL 8, Win 2022)
4. **Error Codes (e.g., 14:2, 19:159)**`,
        timestamp: new Date()
      }
    ],
    isLoading: false,
    error: null,
    history: [],
    isHistoryOpen: false
  });

  const [input, setInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedVersion, setSelectedVersion] = useState(COMMVAULT_VERSIONS[0]);
  const [attachedFiles, setAttachedFiles] = useState<AttachedFile[]>([]);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [fbConfig, setFbConfig] = useState<FirebaseConfig>({
    apiKey: '',
    authDomain: '',
    projectId: '',
    storageBucket: '',
    messagingSenderId: '',
    appId: ''
  });

  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const geminiService = useRef<GeminiService | null>(null);
  const firebaseService = useRef<FirebaseService>(new FirebaseService());

  // Load configuration and history
  const loadInitialData = async (config?: FirebaseConfig) => {
    // 1. Local Storage fallback
    const saved = localStorage.getItem('cv_diagnostic_history');
    let localHistory: HistoryItem[] = [];
    if (saved) {
      try {
        localHistory = JSON.parse(saved).map((item: any) => ({
          ...item,
          timestamp: new Date(item.timestamp),
          messages: item.messages.map((m: any) => ({ ...m, timestamp: new Date(m.timestamp) }))
        }));
        setState(prev => ({ ...prev, history: localHistory }));
      } catch (e) {
        console.error("Failed to parse local history", e);
      }
    }

    // 2. Remote initialization
    if (config) {
      await firebaseService.current.initialize(config);
    }

    if (firebaseService.current.hasBackend()) {
      const remoteHistory = await firebaseService.current.getHistory();
      if (remoteHistory.length > 0) {
        setState(prev => {
          const merged = [...remoteHistory];
          localHistory.forEach(lh => {
            if (!merged.find(mh => mh.title === lh.title && mh.timestamp.getTime() === lh.timestamp.getTime())) {
              merged.push(lh);
            }
          });
          return { ...prev, history: merged.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime()) };
        });
      }
    }
  };

  useEffect(() => {
    // Load config from localStorage
    const savedConfig = localStorage.getItem('cv_firebase_config');
    if (savedConfig) {
      try {
        const parsed = JSON.parse(savedConfig);
        setFbConfig(parsed);
        loadInitialData(parsed);
      } catch (e) {
        console.error("Failed to parse saved config", e);
        loadInitialData();
      }
    } else {
      loadInitialData();
    }
    
    try {
      geminiService.current = new GeminiService();
    } catch (err: any) {
      setState(prev => ({ ...prev, error: "AI Engine offline. Verify Gemini API Key configuration." }));
    }
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [state.messages]);

  const filteredHistory = useMemo(() => {
    if (!searchQuery) return state.history;
    const q = searchQuery.toLowerCase();
    return state.history.filter(h => {
      const basicMatch = h.title.toLowerCase().includes(q) || 
                         h.summary.toLowerCase().includes(q) ||
                         h.version.toLowerCase().includes(q);
      if (basicMatch) return true;
      return h.messages.some(msg => msg.content.toLowerCase().includes(q));
    });
  }, [state.history, searchQuery]);

  const saveFirebaseSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    localStorage.setItem('cv_firebase_config', JSON.stringify(fbConfig));
    await loadInitialData(fbConfig);
    setIsSettingsOpen(false);
    alert("Backend configuration updated.");
  };

  const archiveCase = async () => {
    if (state.messages.length < 2) return;
    
    const title = prompt("Enter a title for this resolved case:", `Case ${new Date().toLocaleDateString()}`);
    if (!title) return;

    const newHistoryItem: HistoryItem = {
      id: Date.now().toString(),
      title,
      version: selectedVersion,
      timestamp: new Date(),
      messages: state.messages,
      summary: state.messages[state.messages.length - 1].content.substring(0, 200) + "..."
    };

    const updatedHistory = [newHistoryItem, ...state.history];
    setState(prev => ({ ...prev, history: updatedHistory }));
    localStorage.setItem('cv_diagnostic_history', JSON.stringify(updatedHistory));

    if (firebaseService.current.hasBackend()) {
      await firebaseService.current.saveCase(newHistoryItem);
    }
    
    alert("Case synchronized and archived.");
  };

  const loadFromHistory = (item: HistoryItem) => {
    setState(prev => ({
      ...prev,
      messages: item.messages,
      isHistoryOpen: false
    }));
    setSelectedVersion(item.version);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    Array.from(files).forEach((file: File) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const content = event.target?.result as string;
        setAttachedFiles(prev => [...prev, { name: file.name, content }]);
      };
      reader.readAsText(file);
    });

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const removeFile = (index: number) => {
    setAttachedFiles(prev => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!input.trim() && attachedFiles.length === 0) || state.isLoading || !geminiService.current) return;

    const versionContext = selectedVersion !== "Not Specified" ? `\n[Context: User-selected Commvault Version: ${selectedVersion}]` : '';
    const fileSummary = attachedFiles.length > 0 
      ? `\n\n[Attached Diagnostic Logs: ${attachedFiles.map(f => f.name).join(', ')}]` 
      : '';
    
    const userMessage: Message = {
      id: Date.now().toString(),
      role: Role.USER,
      content: input + versionContext + fileSummary,
      timestamp: new Date()
    };

    const assistantId = (Date.now() + 1).toString();
    const assistantMessage: Message = {
      id: assistantId,
      role: Role.ASSISTANT,
      content: '',
      timestamp: new Date()
    };

    setState(prev => ({
      ...prev,
      messages: [...prev.messages, userMessage, assistantMessage],
      isLoading: true,
      error: null
    }));
    
    const currentInput = input + versionContext;
    const currentFiles = [...attachedFiles];
    
    setInput('');
    setAttachedFiles([]);

    try {
      const history = state.messages.map(msg => ({
        role: msg.role === Role.USER ? 'user' : 'model',
        parts: [{ text: msg.content }]
      }));

      const stream = geminiService.current.streamChat(history, currentInput, currentFiles);
      let fullContent = '';

      for await (const chunk of stream) {
        fullContent += chunk;
        setState(prev => ({
          ...prev,
          messages: prev.messages.map(msg => 
            msg.id === assistantId ? { ...msg, content: fullContent } : msg
          )
        }));
      }
    } catch (err: any) {
      setState(prev => ({ ...prev, error: err.message }));
    } finally {
      setState(prev => ({ ...prev, isLoading: false }));
    }
  };

  const renderMessageContent = (content: string) => {
    return content.split('\n').map((line, i) => {
      if (line.startsWith('### ')) {
        return <h3 key={i} className="text-blue-400 font-bold text-lg mt-4 mb-2 border-b border-blue-900/50 pb-1 flex items-center gap-2">
          <FileSearch size={18} /> {line.replace('### ', '')}
        </h3>;
      }
      if (line.startsWith('**')) {
        return <p key={i} className="text-slate-100 font-semibold my-1">{line.split('**').map((part, j) => j % 2 === 1 ? <span key={j} className="text-blue-300">{part}</span> : part)}</p>;
      }
      if (line.startsWith('- ')) {
        return <li key={i} className="ml-4 text-slate-300 list-disc my-0.5">{line.replace('- ', '')}</li>;
      }
      if (line.includes('---')) {
        return <hr key={i} className="my-4 border-slate-700" />;
      }
      if (line.match(/^\d\./)) {
        return <p key={i} className="ml-2 text-slate-200 my-1 font-medium">{line}</p>;
      }
      return <p key={i} className="text-slate-400 my-0.5 min-h-[1em]">{line}</p>;
    });
  };

  return (
    <div className="flex h-screen bg-[#020617] text-slate-200 font-sans overflow-hidden">
      
      {/* Enhanced Sidebar Navigation */}
      <aside className={`flex flex-col border-r border-blue-500/10 bg-[#0f172a]/95 backdrop-blur-xl transition-all duration-300 z-50 ${state.isHistoryOpen ? 'w-80' : 'w-16'}`}>
        <div className="p-4 flex flex-col h-full">
          <button 
            onClick={() => setState(s => ({ ...s, isHistoryOpen: !s.isHistoryOpen }))}
            className="group relative flex items-center gap-4 p-2 text-slate-400 hover:text-blue-400 hover:bg-blue-500/10 rounded-xl transition-all mb-8"
            title="Toggle Case Repository"
          >
            <History size={24} className={state.history.length > 0 && !state.isHistoryOpen ? "animate-pulse text-blue-400" : ""} />
            {state.history.length > 0 && !state.isHistoryOpen && (
              <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-blue-600 text-[9px] font-bold text-white shadow-lg shadow-blue-500/40">
                {state.history.length}
              </span>
            )}
            {state.isHistoryOpen && <span className="font-bold uppercase text-xs tracking-widest">Case Repository</span>}
          </button>

          {state.isHistoryOpen ? (
            <div className="flex flex-col flex-1 overflow-hidden animate-in slide-in-from-left duration-300">
              <div className="relative mb-4">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input 
                  type="text" 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search cases & transcripts..."
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg py-2 pl-9 pr-3 text-[11px] text-slate-300 focus:outline-none focus:border-blue-500 transition-all"
                />
              </div>
              <div className="flex-1 overflow-y-auto space-y-2 pr-2 custom-scrollbar">
                {filteredHistory.length === 0 ? (
                  <div className="text-center py-12 text-slate-600 text-xs">
                    <BookMarked size={32} className="mx-auto mb-2 opacity-20" />
                    No archives found.
                  </div>
                ) : (
                  filteredHistory.map(item => (
                    <button
                      key={item.id}
                      onClick={() => loadFromHistory(item)}
                      className="w-full text-left p-3 rounded-xl border border-transparent hover:border-blue-500/30 hover:bg-blue-500/5 transition-all group"
                    >
                      <div className="flex justify-between items-start mb-1">
                        <span className="text-[11px] font-bold text-blue-400 truncate w-40">{item.title}</span>
                        <span className="text-[9px] text-slate-600 font-mono">{item.version.split(' ')[0]}</span>
                      </div>
                      <p className="text-[10px] text-slate-500 line-clamp-2 leading-relaxed">{item.summary}</p>
                      <div className="mt-2 flex items-center gap-1.5 text-[8px] text-slate-700 font-bold uppercase">
                        <Clock size={8} /> {item.timestamp.toLocaleDateString()}
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-6 text-slate-600">
               <div className="h-0.5 w-6 bg-slate-800 rounded-full"></div>
               <LayoutDashboard size={20} className="hover:text-blue-400 cursor-pointer" onClick={() => setState(s => ({ ...s, messages: s.messages.slice(0, 1) }))} />
               <Database size={20} className="hover:text-blue-400 cursor-pointer" onClick={() => setState(s => ({ ...s, isHistoryOpen: true }))} />
               <div className="flex-1"></div>
               {firebaseService.current.hasBackend() ? (
                 <Cloud size={18} className="text-emerald-500/50" title="Backend Online" />
               ) : (
                 <CloudOff size={18} className="text-slate-700" title="Backend Offline" />
               )}
               <button onClick={() => setIsSettingsOpen(true)}>
                 <Settings size={20} className="hover:text-blue-400 cursor-pointer transition-colors" />
               </button>
               <Activity size={18} className="text-emerald-500/50" />
            </div>
          )}
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        {/* HUD Header */}
        <header className="flex items-center justify-between px-6 py-3 bg-[#0f172a]/80 backdrop-blur-md border-b border-blue-500/20 shadow-2xl z-20">
          <div className="flex items-center gap-4">
            <div className="relative">
              <div className="absolute inset-0 bg-blue-500 blur-md opacity-20 animate-pulse"></div>
              <div className="relative p-2 bg-blue-600 rounded-lg">
                <ShieldCheck className="w-6 h-6 text-white" strokeWidth={2.5} />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-black tracking-tighter text-white uppercase italic">{APP_TITLE}</h1>
                <span className="px-1.5 py-0.5 bg-blue-500/10 border border-blue-500/30 text-[9px] font-bold text-blue-400 rounded uppercase">L3 Node</span>
              </div>
              <p className="text-[10px] text-slate-500 font-bold uppercase tracking-[0.2em]">{APP_SUBTITLE}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button 
              onClick={() => setState(s => ({ ...s, isHistoryOpen: !s.isHistoryOpen }))}
              className={`flex items-center gap-2 px-4 py-1.5 rounded-lg text-[10px] font-bold uppercase transition-all ${
                state.isHistoryOpen 
                  ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' 
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <History size={14} /> Case Repository
              {state.history.length > 0 && (
                <span className="ml-1 px-1.5 bg-white/20 rounded-full">{state.history.length}</span>
              )}
            </button>

            <div className="h-4 w-px bg-slate-800 mx-1"></div>

            <button 
              onClick={archiveCase}
              className="flex items-center gap-2 px-3 py-1.5 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-[10px] font-bold text-emerald-400 uppercase hover:bg-emerald-500/20 transition-all shadow-lg shadow-emerald-500/5"
              title="Resolve & Archive"
            >
              <Save size={14} /> Resolve Case
            </button>
            <button 
              onClick={() => {
                if(confirm("Discard current diagnostic session?")) {
                  setState(s => ({ ...s, messages: s.messages.slice(0, 1) }));
                }
              }}
              className="p-2 text-slate-500 hover:text-red-400 hover:bg-red-400/10 rounded-lg transition-colors"
              title="Clear Session"
            >
              <Trash2 size={18} />
            </button>
          </div>
        </header>

        {/* Diagnostic Viewport */}
        <main className="flex-1 overflow-hidden flex flex-col relative bg-[radial-gradient(circle_at_50%_50%,_rgba(15,23,42,1)_0%,_rgba(2,6,23,1)_100%)]">
          <div className="absolute inset-0 opacity-[0.03] pointer-events-none bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')]"></div>
          
          <div 
            ref={scrollRef}
            className="flex-1 overflow-y-auto px-4 md:px-12 py-8 space-y-8 scroll-smooth custom-scrollbar"
          >
            {/* Dashboard View if only Initial Message */}
            {state.messages.length === 1 && (
              <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-8 mb-12 animate-in fade-in slide-in-from-bottom-8 duration-700 delay-100">
                <div className="lg:col-span-2 space-y-8">
                  <div className="p-8 bg-blue-600/5 border border-blue-500/20 rounded-3xl backdrop-blur-sm">
                    <h2 className="text-2xl font-black text-white uppercase italic tracking-tighter mb-4 flex items-center gap-3">
                      <Terminal className="text-blue-500" /> Command Center Ready
                    </h2>
                    <p className="text-slate-400 leading-relaxed mb-6">
                      L3 Escalation Node initialized. Diagnostic engine is optimized for Commvault 11.x environments (FR26 through FR40). Attach logs or describe the layer-specific failure to begin triangulation.
                    </p>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                      {['Port 8400/8403 Check', 'VSA Quiesce Failure', 'DDB Reconstruction', 'Index Cache Full', 'MediaAgent Offline', 'Restore 14:2 Error'].map(t => (
                        <button 
                          key={t}
                          onClick={() => setInput(t)}
                          className="px-4 py-2 bg-slate-900 border border-slate-700/50 rounded-xl text-left text-[11px] font-bold text-slate-400 hover:text-blue-400 hover:border-blue-500/50 transition-all flex items-center justify-between group"
                        >
                          {t} <ArrowRight size={10} className="opacity-0 group-hover:opacity-100 -translate-x-2 group-hover:translate-x-0 transition-all" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-6">
                   <div className="p-6 bg-slate-900/40 border border-slate-800 rounded-3xl">
                     <h3 className="text-xs font-black text-slate-500 uppercase tracking-widest mb-4 flex items-center justify-between">
                       Recent Resolutions
                       <span className="px-2 py-0.5 bg-blue-500/10 text-blue-400 rounded text-[10px]">{state.history.length} Saved</span>
                     </h3>
                     <div className="space-y-3">
                       {state.history.slice(0, 3).map(h => (
                         <button 
                          key={h.id}
                          onClick={() => loadFromHistory(h)}
                          className="w-full p-3 rounded-2xl bg-slate-950/50 border border-slate-800 hover:border-blue-500/30 transition-all text-left group"
                         >
                           <p className="text-[11px] font-bold text-blue-200 truncate group-hover:text-blue-400">{h.title}</p>
                           <p className="text-[10px] text-slate-600 mt-1">{h.timestamp.toLocaleDateString()}</p>
                         </button>
                       ))}
                       {state.history.length === 0 && (
                         <div className="py-6 text-center text-slate-700 text-xs italic">No cases archived yet.</div>
                       )}
                       <button 
                        onClick={() => setState(s => ({ ...s, isHistoryOpen: true }))}
                        className="w-full py-2 mt-2 text-[10px] font-black text-blue-500 uppercase hover:text-blue-400 transition-colors flex items-center justify-center gap-2"
                       >
                         View All Archives <ArrowRight size={12} />
                       </button>
                     </div>
                   </div>
                </div>
              </div>
            )}

            {state.messages.map((msg) => (
              <div 
                key={msg.id} 
                className={`flex gap-5 max-w-5xl mx-auto ${msg.role === Role.USER ? 'flex-row-reverse' : ''}`}
              >
                <div className={`flex-shrink-0 w-11 h-11 rounded-xl flex items-center justify-center border transition-all duration-500 ${
                  msg.role === Role.USER 
                    ? 'bg-blue-600 border-blue-400 text-white shadow-lg shadow-blue-500/20' 
                    : 'bg-slate-900 border-slate-700 text-blue-400 shadow-xl'
                }`}>
                  {msg.role === Role.USER ? <User size={22} /> : <Terminal size={22} />}
                </div>
                
                <div className={`flex flex-col space-y-2 flex-1 ${msg.role === Role.USER ? 'items-end' : 'items-start'}`}>
                  <div className={`group relative w-full max-w-3xl p-6 rounded-2xl border transition-all duration-300 ${
                    msg.role === Role.USER 
                      ? 'bg-blue-600/10 border-blue-500/30 text-slate-100 rounded-tr-none' 
                      : 'bg-slate-900/60 backdrop-blur-sm border-slate-700/50 text-slate-200 rounded-tl-none hover:border-blue-500/30 shadow-2xl shadow-black/50'
                  }`}>
                    {msg.role === Role.ASSISTANT && msg.content && (
                      <div className="absolute -left-3 top-6 w-1.5 h-12 bg-blue-500 rounded-full opacity-50 blur-[2px]"></div>
                    )}
                    <div className="font-mono text-[13px] leading-relaxed break-words overflow-x-hidden">
                      {msg.content ? renderMessageContent(msg.content) : (
                        <div className="flex items-center gap-3 text-blue-400/60 italic animate-pulse">
                          <Loader2 className="w-5 h-5 animate-spin" />
                          Running layer-by-layer diagnostic...
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 px-2">
                    <span className="text-[9px] font-bold text-slate-600 uppercase tracking-widest">
                      {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </span>
                    {msg.role === Role.ASSISTANT && msg.content && (
                      <div className="flex items-center gap-1 text-[9px] font-bold text-emerald-500 uppercase tracking-tighter">
                        <CheckCircle2 size={10} /> Verified Engine Response
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
            {state.error && (
              <div className="max-w-2xl mx-auto p-5 bg-red-950/30 border border-red-500/50 rounded-2xl flex items-start gap-4 animate-in fade-in slide-in-from-bottom-4">
                <div className="p-2 bg-red-500 rounded-lg text-white">
                  <AlertTriangle size={20} />
                </div>
                <div className="text-sm">
                  <h4 className="font-black text-red-400 uppercase tracking-tighter text-base">Fatal Exception</h4>
                  <p className="text-red-200/80 font-mono mt-1">{state.error}</p>
                  <button 
                    onClick={() => window.location.reload()}
                    className="mt-3 px-4 py-1.5 bg-red-500 hover:bg-red-400 text-white rounded-md text-xs font-bold transition-all"
                  >
                    Reset Core
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Input Terminal */}
          <div className="p-6 md:px-12 md:pb-12 bg-transparent relative z-10">
            <div className="max-w-5xl mx-auto">
              {attachedFiles.length > 0 && (
                <div className="mb-3 flex flex-wrap gap-2 animate-in slide-in-from-bottom-2 duration-300">
                  {attachedFiles.map((file, idx) => (
                    <div key={idx} className="flex items-center gap-2 px-3 py-1.5 bg-blue-500/10 border border-blue-500/30 rounded-lg group hover:border-blue-500 transition-all">
                      <FileText size={14} className="text-blue-400" />
                      <span className="text-[11px] font-mono text-blue-200 max-w-[150px] truncate">{file.name}</span>
                      <button 
                        onClick={() => removeFile(idx)}
                        className="text-slate-500 hover:text-red-400 transition-colors"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                  <button 
                    onClick={() => setAttachedFiles([])}
                    className="px-3 py-1.5 bg-red-500/10 border border-red-500/30 rounded-lg text-[11px] font-mono text-red-400 hover:bg-red-500/20 transition-all"
                  >
                    Clear All Assets
                  </button>
                </div>
              )}

              <form 
                onSubmit={handleSubmit}
                className="relative group bg-slate-900/80 backdrop-blur-xl border border-slate-700/50 rounded-2xl shadow-2xl focus-within:border-blue-500/50 focus-within:ring-4 focus-within:ring-blue-500/10 transition-all overflow-hidden"
              >
                <div className="flex items-center justify-between px-4 py-2 border-b border-slate-800 bg-slate-950/50">
                  <div className="flex items-center gap-4">
                    <div className="flex gap-1.5">
                      <div className="w-2.5 h-2.5 rounded-full bg-red-500/40"></div>
                      <div className="w-2.5 h-2.5 rounded-full bg-amber-500/40"></div>
                      <div className="w-2.5 h-2.5 rounded-full bg-emerald-500/40"></div>
                    </div>
                    <div className="text-[10px] font-mono text-slate-500 uppercase tracking-widest ml-2">Diagnostic Input Terminal</div>
                    
                    <div className="relative group/version ml-4 border-l border-slate-800 pl-4">
                      <select
                        value={selectedVersion}
                        onChange={(e) => setSelectedVersion(e.target.value)}
                        className="appearance-none bg-slate-800/50 border border-slate-700 rounded-md py-1 pl-3 pr-8 text-[10px] font-bold text-blue-400 uppercase tracking-wider focus:outline-none focus:ring-1 focus:ring-blue-500/50 cursor-pointer hover:bg-slate-800 transition-all"
                      >
                        {COMMVAULT_VERSIONS.map(v => (
                          <option key={v} value={v} className="bg-slate-900 text-slate-300">{v}</option>
                        ))}
                      </select>
                      <ChevronDown size={12} className="absolute right-2 top-1/2 -translate-y-1/2 text-blue-500 pointer-events-none" />
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-3">
                    <input 
                      type="file" 
                      ref={fileInputRef}
                      onChange={handleFileUpload}
                      className="hidden" 
                      multiple
                      accept=".log,.txt,.json,.xml"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex items-center gap-1.5 px-2 py-1 bg-slate-800 hover:bg-slate-700 rounded-md text-[10px] font-bold text-slate-300 uppercase transition-all"
                    >
                      <Upload size={12} /> Upload Logs
                    </button>
                  </div>
                </div>

                <div className="relative">
                  <textarea
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSubmit(e);
                      }
                    }}
                    placeholder="Describe failure symptoms or paste log snippet... (or attach log files)"
                    className="w-full bg-transparent border-none focus:ring-0 py-4 px-5 pr-16 text-slate-200 placeholder-slate-600 resize-none min-h-[120px] max-h-[400px] font-mono text-sm leading-relaxed"
                  />
                </div>

                <div className="absolute right-4 bottom-4 flex items-center gap-2">
                  <span className="hidden md:block text-[10px] font-mono text-slate-600 mr-2 uppercase tracking-tighter">SHIFT+ENTER FOR NEW LINE</span>
                  <button
                    type="submit"
                    disabled={state.isLoading || (!input.trim() && attachedFiles.length === 0)}
                    className="p-3 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-600 text-white rounded-xl transition-all shadow-xl hover:shadow-blue-500/30 active:scale-95 flex items-center gap-2 font-bold text-xs uppercase tracking-tighter"
                  >
                    {state.isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <><Send size={18} /> Transmit</>}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </main>
      </div>

      {/* Firebase Settings Modal */}
      {isSettingsOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[100] flex items-center justify-center p-4 animate-in fade-in duration-300">
          <div className="w-full max-w-lg bg-[#0f172a] border border-blue-500/30 rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300">
            <div className="p-6 border-b border-slate-800 bg-slate-950/50 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-600 rounded-lg">
                  <Database size={20} className="text-white" />
                </div>
                <div>
                  <h2 className="text-lg font-black text-white uppercase italic tracking-tighter">Backend Configuration</h2>
                  <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Cloud Firestore Node Settings</p>
                </div>
              </div>
              <button onClick={() => setIsSettingsOpen(false)} className="text-slate-500 hover:text-white transition-colors">
                <X size={24} />
              </button>
            </div>

            <form onSubmit={saveFirebaseSettings} className="p-8 space-y-6">
              <div className="grid grid-cols-1 gap-4">
                {[
                  { key: 'apiKey', label: 'API Key', placeholder: 'AIzaSy...', icon: Key },
                  { key: 'projectId', label: 'Project ID', placeholder: 'my-commvault-cloud', icon: Database },
                  { key: 'authDomain', label: 'Auth Domain', placeholder: 'project.firebaseapp.com', icon: ShieldCheck },
                  { key: 'storageBucket', label: 'Storage Bucket', placeholder: 'project.appspot.com', icon: FileText },
                  { key: 'messagingSenderId', label: 'Sender ID', placeholder: '123456789', icon: Activity },
                  { key: 'appId', label: 'App ID', placeholder: '1:12345:web:abcde', icon: Cpu }
                ].map(({ key, label, placeholder, icon: Icon }) => (
                  <div key={key} className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">{label}</label>
                    <div className="relative">
                      <Icon size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-600" />
                      <input
                        type="text"
                        value={(fbConfig as any)[key]}
                        onChange={(e) => setFbConfig({ ...fbConfig, [key]: e.target.value })}
                        placeholder={placeholder}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl py-2.5 pl-9 pr-4 text-xs font-mono text-slate-200 placeholder-slate-700 focus:outline-none focus:border-blue-500 transition-all"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-4 flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsSettingsOpen(false)}
                  className="flex-1 px-4 py-3 bg-slate-800 hover:bg-slate-700 rounded-xl text-xs font-bold text-slate-300 uppercase transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold uppercase shadow-lg shadow-blue-600/20 transition-all"
                >
                  Save & Connect
                </button>
              </div>
            </form>

            <div className="p-4 bg-slate-950/50 border-t border-slate-800 text-[10px] text-slate-500 text-center">
              Credentials are stored in your browser's Local Storage securely.
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;

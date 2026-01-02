
import React, { useState, useRef, useEffect } from 'react';
import { GeminiService } from './services/geminiService';
import { Message, Role, ChatState, AppMode, Task } from './types';
import { APP_TITLE, APP_SUBTITLE, COMMVAULT_VERSIONS, MODE_CONFIG } from './constants';
import { 
  Send, 
  User, 
  ShieldCheck, 
  Terminal,
  AlertTriangle,
  Loader2,
  Trash2,
  FileSearch,
  CheckCircle2,
  Upload,
  FileText,
  X,
  ChevronDown,
  ArrowRight,
  DraftingCompass,
  Hammer,
  LifeBuoy,
  CheckSquare,
  Square,
  ListTodo,
  PanelRightClose,
  PanelRightOpen,
  Filter,
  ArrowDownUp,
  Download,
  FileType
} from 'lucide-react';

interface AttachedFile {
  name: string;
  content: string;
}

const extractTasks = (content: string, existingTasks: Task[] = []): Task[] => {
  const lines = content.split('\n');
  const tasks: Task[] = [];
  let parsingActive = true;
  let taskIndex = 0;

  for (const line of lines) {
    if (line.includes('### Mandatory Self-Check Section')) {
      parsingActive = false;
      break;
    }
    if (!parsingActive) break;

    const match = line.match(/^(\d+)\.\s+(.+)/);
    if (match) {
      const text = match[2].trim();
      const existing = existingTasks[taskIndex];
      tasks.push({
        id: `task-${taskIndex}`,
        text: text,
        completed: existing ? existing.completed : false
      });
      taskIndex++;
    }
  }
  return tasks;
};

const App: React.FC = () => {
  const [currentMode, setCurrentMode] = useState<AppMode>(AppMode.ARCHITECT);
  const [state, setState] = useState<ChatState>({
    messages: [], // Initialized in useEffect based on mode
    isLoading: false,
    error: null
  });

  const [input, setInput] = useState('');
  const [selectedVersion, setSelectedVersion] = useState(COMMVAULT_VERSIONS[0]);
  const [attachedFiles, setAttachedFiles] = useState<AttachedFile[]>([]);
  const [isTaskPanelOpen, setIsTaskPanelOpen] = useState(true);
  
  // Task Management State
  const [taskFilter, setTaskFilter] = useState<'all' | 'pending' | 'completed'>('all');
  const [taskSort, setTaskSort] = useState<'original' | 'status'>('original');
  
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const geminiService = useRef<GeminiService | null>(null);

  // Mode-specific styling configurations
  const modeStyles = {
    [AppMode.SUPPORT]: {
      primary: 'blue',
      bgGradient: 'from-blue-900/10 to-slate-900',
      icon: <LifeBuoy className="w-4 h-4" />,
      border: 'border-blue-500/20'
    },
    [AppMode.ARCHITECT]: {
      primary: 'purple',
      bgGradient: 'from-purple-900/10 to-slate-900',
      icon: <DraftingCompass className="w-4 h-4" />,
      border: 'border-purple-500/20'
    },
    [AppMode.IMPLEMENTATION]: {
      primary: 'emerald',
      bgGradient: 'from-emerald-900/10 to-slate-900',
      icon: <Hammer className="w-4 h-4" />,
      border: 'border-emerald-500/20'
    }
  };

  const activeStyle = modeStyles[currentMode];

  const getInitialMessage = (mode: AppMode): Message => {
    const config = MODE_CONFIG[mode];
    return {
      id: 'initial',
      role: Role.ASSISTANT,
      content: `### ${config.label} Module Online
${config.description}

**Suggested Inputs:**
${config.samplePrompts.map(p => `- ${p}`).join('\n')}

Please provide context for your request (Version, Agent Type, Goal).`,
      timestamp: new Date(),
      tasks: []
    };
  };

  useEffect(() => {
    try {
      geminiService.current = new GeminiService();
      setState(prev => ({ ...prev, messages: [getInitialMessage(AppMode.ARCHITECT)] }));
    } catch (err: any) {
      setState(prev => ({ ...prev, error: "AI Engine offline. Verify Gemini API Key configuration." }));
    }
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [state.messages]);

  const switchMode = (mode: AppMode) => {
    if (mode === currentMode) return;
    if (state.messages.length > 1 && !confirm("Switching modes will reset your current session. Continue?")) {
      return;
    }
    setCurrentMode(mode);
    setState({
      messages: [getInitialMessage(mode)],
      isLoading: false,
      error: null
    });
    setAttachedFiles([]);
    setInput('');
    setTaskFilter('all');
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

  const toggleTask = (messageId: string, taskId: string) => {
    setState(prev => ({
      ...prev,
      messages: prev.messages.map(msg => {
        if (msg.id === messageId && msg.tasks) {
          return {
            ...msg,
            tasks: msg.tasks.map(t => 
              t.id === taskId ? { ...t, completed: !t.completed } : t
            )
          };
        }
        return msg;
      })
    }));
  };

  const exportMessage = (message: Message, format: 'txt' | 'html') => {
    const filename = `Guardian-Export-${message.id.slice(0, 8)}.${format}`;
    let content = '';
    let mimeType = '';

    if (format === 'txt') {
      content = message.content;
      mimeType = 'text/plain';
    } else if (format === 'html') {
      const lines = message.content.split('\n');
      const htmlBody = lines.map(line => {
           if (line.startsWith('### ')) return `<h3 style="color: #818cf8; border-bottom: 1px solid #334155; padding-bottom: 8px; margin-top: 24px;">${line.replace('### ', '')}</h3>`;
           if (line.startsWith('**')) return `<p style="margin: 8px 0;"><strong style="color: #e2e8f0;">${line.replace(/\*\*/g, '')}</strong></p>`;
           if (line.startsWith('- ')) return `<li style="margin-left: 20px; color: #cbd5e1;">${line.replace('- ', '')}</li>`;
           if (line.includes('---')) return `<hr style="border-color: #334155; margin: 20px 0;" />`;
           if (line.match(/^\d\./)) return `<div style="background: rgba(30, 41, 59, 0.5); padding: 4px 8px; border-radius: 4px; border-left: 3px solid #475569; margin: 4px 0; color: #e2e8f0; font-family: monospace;">${line}</div>`;
           return `<p style="margin: 4px 0; color: #94a3b8;">${line || '&nbsp;'}</p>`;
      }).join('');

      content = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Commvault Guardian Export</title>
<style>
  body { background-color: #0f172a; color: #cbd5e1; font-family: monospace; padding: 40px; max-width: 900px; margin: 0 auto; line-height: 1.5; }
  .header { border-bottom: 1px solid #334155; padding-bottom: 20px; margin-bottom: 40px; }
  .timestamp { color: #64748b; font-size: 12px; text-transform: uppercase; letter-spacing: 0.1em; }
</style>
</head>
<body>
  <div class="header">
    <h1 style="color: #f8fafc; margin: 0 0 10px 0;">Commvault Guardian Output</h1>
    <div class="timestamp">Exported: ${new Date().toLocaleString()}</div>
  </div>
  ${htmlBody}
  <div style="margin-top: 50px; border-top: 1px solid #334155; padding-top: 20px; color: #64748b; font-size: 10px; text-align: center;">
    GENERATED BY COMMVAULT GUARDIAN NEURAL INTERFACE
  </div>
</body>
</html>`;
      mimeType = 'text/html';
    }

    const blob = new Blob([content], { type: mimeType });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(link.href);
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
      timestamp: new Date(),
      tasks: []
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

      const systemPrompt = MODE_CONFIG[currentMode].systemPrompt;
      const stream = geminiService.current.streamChat(history, currentInput, systemPrompt, currentFiles);
      let fullContent = '';

      for await (const chunk of stream) {
        fullContent += chunk;
        setState(prev => {
          // Find the current message to get its existing tasks (to preserve completion state)
          const currentMsg = prev.messages.find(m => m.id === assistantId);
          const existingTasks = currentMsg?.tasks || [];
          const newTasks = extractTasks(fullContent, existingTasks);

          return {
            ...prev,
            messages: prev.messages.map(msg => 
              msg.id === assistantId ? { ...msg, content: fullContent, tasks: newTasks } : msg
            )
          };
        });
      }
    } catch (err: any) {
      setState(prev => ({ ...prev, error: err.message }));
    } finally {
      setState(prev => ({ ...prev, isLoading: false }));
    }
  };

  const renderMessageContent = (content: string) => {
    return content.split('\n').map((line, i) => {
      const primaryColor = activeStyle.primary;
      const isHeader = line.startsWith('### ');
      
      if (isHeader) {
        return <h3 key={i} className={`text-${primaryColor}-400 font-bold text-lg mt-4 mb-2 border-b border-${primaryColor}-900/50 pb-1 flex items-center gap-2`}>
          <FileSearch size={18} /> {line.replace('### ', '')}
        </h3>;
      }
      if (line.startsWith('**')) {
        return <p key={i} className="text-slate-100 font-semibold my-1">{line.split('**').map((part, j) => j % 2 === 1 ? <span key={j} className={`text-${primaryColor}-300`}>{part}</span> : part)}</p>;
      }
      if (line.startsWith('- ')) {
        return <li key={i} className="ml-4 text-slate-300 list-disc my-0.5">{line.replace('- ', '')}</li>;
      }
      if (line.includes('---')) {
        return <hr key={i} className="my-4 border-slate-700" />;
      }
      if (line.match(/^\d\./)) {
        return <p key={i} className="ml-2 text-slate-200 my-1 font-medium bg-slate-800/30 px-2 py-0.5 rounded border-l-2 border-slate-600">{line}</p>;
      }
      return <p key={i} className="text-slate-400 my-0.5 min-h-[1em]">{line}</p>;
    });
  };

  // Get the latest assistant message with tasks
  const activeTaskMessage = [...state.messages].reverse().find(m => m.role === Role.ASSISTANT && m.tasks && m.tasks.length > 0);
  const activeTasks = activeTaskMessage?.tasks || [];
  
  // Calculate progress on full task list
  const completedCount = activeTasks.filter(t => t.completed).length;
  const progress = activeTasks.length > 0 ? (completedCount / activeTasks.length) * 100 : 0;

  // Process tasks for display (Filter & Sort)
  const processedTasks = [...activeTasks]
    .filter(t => {
      if (taskFilter === 'pending') return !t.completed;
      if (taskFilter === 'completed') return t.completed;
      return true;
    })
    .sort((a, b) => {
      if (taskSort === 'status') {
         // Sort pending first (false) then completed (true)
         return Number(a.completed) - Number(b.completed);
      }
      // Default: Original order (which is usually by ID or index extraction order)
      return 0; 
    });

  return (
    <div className={`flex h-screen bg-[#020617] text-slate-200 font-sans overflow-hidden`}>
      <div className="flex-1 flex flex-col min-w-0">
        {/* HUD Header with Mode Switcher */}
        <header className="flex flex-col md:flex-row md:items-center justify-between px-6 py-3 bg-[#0f172a]/90 backdrop-blur-md border-b border-slate-800 shadow-2xl z-20 gap-4 shrink-0">
          <div className="flex items-center gap-4">
            <div className="relative">
              <div className={`absolute inset-0 bg-${activeStyle.primary}-500 blur-md opacity-20 animate-pulse`}></div>
              <div className={`relative p-2 bg-${activeStyle.primary}-600 rounded-lg transition-colors duration-500`}>
                <ShieldCheck className="w-6 h-6 text-white" strokeWidth={2.5} />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-black tracking-tighter text-white uppercase italic">{APP_TITLE}</h1>
                <span className={`px-1.5 py-0.5 bg-${activeStyle.primary}-500/10 border border-${activeStyle.primary}-500/30 text-[9px] font-bold text-${activeStyle.primary}-400 rounded uppercase transition-colors duration-500`}>L3 Node</span>
              </div>
              <p className="text-[10px] text-slate-500 font-bold uppercase tracking-[0.2em]">{APP_SUBTITLE}</p>
            </div>
          </div>

          {/* Mode Switcher */}
          <div className="flex items-center bg-slate-900/80 p-1 rounded-lg border border-slate-700/50">
            {Object.values(AppMode).map((mode) => {
              const isActive = currentMode === mode;
              const config = MODE_CONFIG[mode];
              const styles = modeStyles[mode];
              
              return (
                <button
                  key={mode}
                  onClick={() => switchMode(mode)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-[10px] font-bold uppercase tracking-wide transition-all duration-300 ${
                    isActive 
                      ? `bg-${styles.primary}-600 text-white shadow-lg` 
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  {styles.icon}
                  <span className="hidden lg:inline">{config.label.split('/')[0]}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3">
            <button 
              onClick={() => setIsTaskPanelOpen(!isTaskPanelOpen)}
              className={`p-2 rounded-lg transition-colors ${isTaskPanelOpen ? `text-${activeStyle.primary}-400 bg-${activeStyle.primary}-500/10` : 'text-slate-500 hover:text-slate-300'}`}
              title="Toggle Task Panel"
            >
              {isTaskPanelOpen ? <PanelRightClose size={18} /> : <PanelRightOpen size={18} />}
            </button>
            <button 
              onClick={() => {
                if(confirm("Discard current diagnostic session?")) {
                  setState(s => ({ ...s, messages: [getInitialMessage(currentMode)] }));
                }
              }}
              className="p-2 text-slate-500 hover:text-red-400 hover:bg-red-400/10 rounded-lg transition-colors"
              title="Clear Session"
            >
              <Trash2 size={18} />
            </button>
          </div>
        </header>

        {/* Main Content Area */}
        <div className="flex-1 flex overflow-hidden relative">
          
          {/* Diagnostic Viewport */}
          <div className="flex-1 flex flex-col min-w-0 bg-[radial-gradient(circle_at_50%_50%,_rgba(15,23,42,1)_0%,_rgba(2,6,23,1)_100%)] relative">
             <div className="absolute inset-0 opacity-[0.03] pointer-events-none bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')]"></div>

            <div 
              ref={scrollRef}
              className="flex-1 overflow-y-auto px-4 md:px-12 py-8 space-y-8 scroll-smooth custom-scrollbar"
            >
              {/* Dashboard View if only Initial Message */}
              {state.messages.length === 1 && (
                <div className="max-w-4xl mx-auto mb-12 animate-in fade-in slide-in-from-bottom-8 duration-700 delay-100">
                  <div className={`p-8 bg-${activeStyle.primary}-600/5 border border-${activeStyle.primary}-500/20 rounded-3xl backdrop-blur-sm transition-colors duration-500`}>
                    <h2 className="text-2xl font-black text-white uppercase italic tracking-tighter mb-4 flex items-center gap-3">
                      <Terminal className={`text-${activeStyle.primary}-500`} /> {MODE_CONFIG[currentMode].label}
                    </h2>
                    <p className="text-slate-400 leading-relaxed mb-6">
                      {MODE_CONFIG[currentMode].description}
                    </p>
                    
                    {/* Mode-specific suggested queries */}
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                      {(currentMode === AppMode.SUPPORT 
                        ? ['Port 8400/8403 Check', 'VSA Quiesce Failure', 'DDB Reconstruction', 'Index Cache Full', 'MediaAgent Offline', 'Restore 14:2 Error']
                        : currentMode === AppMode.ARCHITECT 
                        ? ['Ransomware Protection Design', 'Multi-Cloud Tiering Strategy', 'DDB Deduplication Sizing', 'CommServe LiveSync Setup', 'GridStor Architecture', 'Air Gap Configuration']
                        : ['CommServe Installation', 'MediaAgent Requirements', 'Firewall Config Steps', 'Silent Install Params', 'Storage Pool Creation', 'Plan Configuration']
                      ).map(t => (
                        <button 
                          key={t}
                          onClick={() => setInput(t)}
                          className={`px-4 py-2 bg-slate-900 border border-slate-700/50 rounded-xl text-left text-[11px] font-bold text-slate-400 hover:text-${activeStyle.primary}-400 hover:border-${activeStyle.primary}-500/50 transition-all flex items-center justify-between group`}
                        >
                          {t} <ArrowRight size={10} className="opacity-0 group-hover:opacity-100 -translate-x-2 group-hover:translate-x-0 transition-all" />
                        </button>
                      ))}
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
                      ? `bg-${activeStyle.primary}-600 border-${activeStyle.primary}-400 text-white shadow-lg shadow-${activeStyle.primary}-500/20` 
                      : 'bg-slate-900 border-slate-700 text-slate-400 shadow-xl'
                  }`}>
                    {msg.role === Role.USER ? <User size={22} /> : modeStyles[currentMode].icon}
                  </div>
                  
                  <div className={`flex flex-col space-y-2 flex-1 ${msg.role === Role.USER ? 'items-end' : 'items-start'}`}>
                    <div className={`group relative w-full max-w-3xl p-6 rounded-2xl border transition-all duration-300 ${
                      msg.role === Role.USER 
                        ? `bg-${activeStyle.primary}-600/10 border-${activeStyle.primary}-500/30 text-slate-100 rounded-tr-none` 
                        : 'bg-slate-900/60 backdrop-blur-sm border-slate-700/50 text-slate-200 rounded-tl-none hover:border-slate-500/30 shadow-2xl shadow-black/50'
                    }`}>
                      {msg.role === Role.ASSISTANT && msg.content && (
                        <div className={`absolute -left-3 top-6 w-1.5 h-12 bg-${activeStyle.primary}-500 rounded-full opacity-50 blur-[2px]`}></div>
                      )}
                      <div className="font-mono text-[13px] leading-relaxed break-words overflow-x-hidden">
                        {msg.content ? renderMessageContent(msg.content) : (
                          <div className={`flex items-center gap-3 text-${activeStyle.primary}-400/60 italic animate-pulse`}>
                            <Loader2 className="w-5 h-5 animate-spin" />
                            Processing in {MODE_CONFIG[currentMode].label} mode...
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center justify-between px-2 w-full max-w-3xl">
                      <div className="flex items-center gap-2">
                        <span className="text-[9px] font-bold text-slate-600 uppercase tracking-widest">
                          {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        </span>
                        {msg.role === Role.ASSISTANT && msg.content && (
                          <div className="flex items-center gap-1 text-[9px] font-bold text-emerald-500 uppercase tracking-tighter">
                            <CheckCircle2 size={10} /> Verified Engine Response
                          </div>
                        )}
                      </div>

                      {msg.role === Role.ASSISTANT && msg.content && (
                        <div className="flex items-center gap-3">
                          <button
                            onClick={() => exportMessage(msg, 'txt')}
                            className="text-[9px] font-bold text-slate-500 hover:text-slate-300 uppercase tracking-wider flex items-center gap-1 transition-colors"
                            title="Save as TXT"
                          >
                            <FileText size={10} /> TXT
                          </button>
                          <button
                            onClick={() => exportMessage(msg, 'html')}
                            className="text-[9px] font-bold text-slate-500 hover:text-slate-300 uppercase tracking-wider flex items-center gap-1 transition-colors"
                            title="Save as HTML"
                          >
                            <FileType size={10} /> HTML
                          </button>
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
            <div className="p-6 md:px-12 md:pb-12 bg-transparent relative z-10 shrink-0">
              <div className="max-w-5xl mx-auto">
                {attachedFiles.length > 0 && (
                  <div className="mb-3 flex flex-wrap gap-2 animate-in slide-in-from-bottom-2 duration-300">
                    {attachedFiles.map((file, idx) => (
                      <div key={idx} className={`flex items-center gap-2 px-3 py-1.5 bg-${activeStyle.primary}-500/10 border border-${activeStyle.primary}-500/30 rounded-lg group hover:border-${activeStyle.primary}-500 transition-all`}>
                        <FileText size={14} className={`text-${activeStyle.primary}-400`} />
                        <span className={`text-[11px] font-mono text-${activeStyle.primary}-200 max-w-[150px] truncate`}>{file.name}</span>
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
                  className={`relative group bg-slate-900/80 backdrop-blur-xl border border-slate-700/50 rounded-2xl shadow-2xl focus-within:border-${activeStyle.primary}-500/50 focus-within:ring-4 focus-within:ring-${activeStyle.primary}-500/10 transition-all overflow-hidden`}
                >
                  <div className="flex items-center justify-between px-4 py-2 border-b border-slate-800 bg-slate-950/50">
                    <div className="flex items-center gap-4">
                      <div className="flex gap-1.5">
                        <div className="w-2.5 h-2.5 rounded-full bg-red-500/40"></div>
                        <div className="w-2.5 h-2.5 rounded-full bg-amber-500/40"></div>
                        <div className="w-2.5 h-2.5 rounded-full bg-emerald-500/40"></div>
                      </div>
                      <div className="text-[10px] font-mono text-slate-500 uppercase tracking-widest ml-2">Input Terminal</div>
                      
                      <div className="relative group/version ml-4 border-l border-slate-800 pl-4">
                        <select
                          value={selectedVersion}
                          onChange={(e) => setSelectedVersion(e.target.value)}
                          className={`appearance-none bg-slate-800/50 border border-slate-700 rounded-md py-1 pl-3 pr-8 text-[10px] font-bold text-${activeStyle.primary}-400 uppercase tracking-wider focus:outline-none focus:ring-1 focus:ring-${activeStyle.primary}-500/50 cursor-pointer hover:bg-slate-800 transition-all`}
                        >
                          {COMMVAULT_VERSIONS.map(v => (
                            <option key={v} value={v} className="bg-slate-900 text-slate-300">{v}</option>
                          ))}
                        </select>
                        <ChevronDown size={12} className={`absolute right-2 top-1/2 -translate-y-1/2 text-${activeStyle.primary}-500 pointer-events-none`} />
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
                      placeholder={`[${MODE_CONFIG[currentMode].label} Mode]: Enter requirements, questions, or logs...`}
                      className="w-full bg-transparent border-none focus:ring-0 py-4 px-5 pr-16 text-slate-200 placeholder-slate-600 resize-none min-h-[120px] max-h-[400px] font-mono text-sm leading-relaxed"
                    />
                  </div>

                  <div className="absolute right-4 bottom-4 flex items-center gap-2">
                    <span className="hidden md:block text-[10px] font-mono text-slate-600 mr-2 uppercase tracking-tighter">SHIFT+ENTER FOR NEW LINE</span>
                    <button
                      type="submit"
                      disabled={state.isLoading || (!input.trim() && attachedFiles.length === 0)}
                      className={`p-3 bg-${activeStyle.primary}-600 hover:bg-${activeStyle.primary}-500 disabled:bg-slate-800 disabled:text-slate-600 text-white rounded-xl transition-all shadow-xl hover:shadow-${activeStyle.primary}-500/30 active:scale-95 flex items-center gap-2 font-bold text-xs uppercase tracking-tighter`}
                    >
                      {state.isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <><Send size={18} /> Transmit</>}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>

          {/* Task Management Sidebar */}
          {isTaskPanelOpen && (
            <div className={`w-80 bg-slate-950 border-l border-slate-800 flex flex-col transition-all duration-300 shrink-0`}>
              <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-[#0f172a]/50">
                <div className="flex items-center gap-2">
                  <ListTodo className={`text-${activeStyle.primary}-500`} size={18} />
                  <span className="text-xs font-bold text-slate-300 uppercase tracking-widest">Active Protocol</span>
                </div>
                <div className={`text-[10px] font-mono text-${activeStyle.primary}-400 bg-${activeStyle.primary}-900/20 px-2 py-0.5 rounded`}>
                  {activeTasks.length} STEPS
                </div>
              </div>

              {/* Filtering and Sorting Controls */}
              <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-3 bg-slate-900/20">
                <div className="flex bg-slate-900/50 rounded-lg p-0.5 border border-slate-800 flex-1">
                  {(['all', 'pending', 'completed'] as const).map((f) => (
                    <button 
                      key={f}
                      onClick={() => setTaskFilter(f)}
                      className={`flex-1 px-2 py-1 text-[9px] font-bold uppercase rounded transition-all ${
                        taskFilter === f 
                          ? `bg-${activeStyle.primary}-500/20 text-${activeStyle.primary}-300 shadow-sm` 
                          : 'text-slate-500 hover:text-slate-300'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
                
                <button 
                  onClick={() => setTaskSort(prev => prev === 'original' ? 'status' : 'original')}
                  className={`p-1.5 rounded border transition-all ${
                    taskSort === 'status' 
                      ? `border-${activeStyle.primary}-500/30 text-${activeStyle.primary}-400 bg-${activeStyle.primary}-900/20` 
                      : 'border-transparent text-slate-500 hover:text-slate-300 hover:bg-slate-800'
                  }`}
                  title="Sort by Status"
                >
                  <ArrowDownUp size={14} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
                {!activeTaskMessage ? (
                  <div className="flex flex-col items-center justify-center h-full text-slate-600 space-y-3">
                    <ListTodo size={40} className="opacity-20" />
                    <p className="text-xs text-center max-w-[150px]">Awaiting actionable intelligence from the neural core...</p>
                  </div>
                ) : (
                  <>
                    <div className="mb-4">
                      <div className="flex justify-between text-[10px] text-slate-500 mb-1 font-mono uppercase">
                        <span>Completion Status</span>
                        <span>{Math.round(progress)}%</span>
                      </div>
                      <div className="h-1 bg-slate-800 rounded-full overflow-hidden">
                        <div 
                          className={`h-full bg-${activeStyle.primary}-500 transition-all duration-500 ease-out`}
                          style={{ width: `${progress}%` }}
                        ></div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      {processedTasks.length === 0 ? (
                        <div className="text-center py-8 text-slate-600 text-[10px] italic">
                          No tasks match filter parameters.
                        </div>
                      ) : (
                        processedTasks.map((task) => (
                          <div 
                            key={task.id}
                            onClick={() => activeTaskMessage && toggleTask(activeTaskMessage.id, task.id)}
                            className={`group p-3 rounded-lg border cursor-pointer transition-all duration-200 ${
                              task.completed 
                                ? 'bg-slate-900/30 border-slate-800 opacity-50' 
                                : `bg-slate-900/60 border-slate-700/50 hover:border-${activeStyle.primary}-500/30 hover:bg-slate-800`
                            }`}
                          >
                            <div className="flex gap-3">
                              <div className={`mt-0.5 shrink-0 transition-colors ${task.completed ? 'text-emerald-500' : 'text-slate-600 group-hover:text-slate-400'}`}>
                                {task.completed ? <CheckSquare size={16} /> : <Square size={16} />}
                              </div>
                              <p className={`text-[11px] leading-relaxed transition-all ${
                                task.completed ? 'text-slate-600 line-through' : 'text-slate-300'
                              }`}>
                                {task.text}
                              </p>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </>
                )}
              </div>
              
              <div className="p-3 border-t border-slate-800 bg-slate-900/30 text-[9px] text-slate-600 font-mono text-center">
                COMMVAULT GUARDIAN TASK MANAGER v1.0
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default App;

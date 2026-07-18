import React, { useState, useEffect } from "react";
import { 
  GraduationCap, 
  Briefcase, 
  Calendar, 
  Download, 
  Sparkles, 
  Clock, 
  ArrowRight, 
  BookOpen, 
  Cpu, 
  BarChart, 
  AlertTriangle, 
  CheckCircle2, 
  Info, 
  X, 
  Check, 
  ChevronRight, 
  CalendarDays,
  Flame,
  CalendarRange,
  Zap,
  RotateCcw,
  LogOut,
  User as UserIcon,
  BookMarked
} from "lucide-react";
import { CalendarEvent, User, SavedCalendar, TrackType } from "./types";
import AuthModal from "./components/AuthModal";
import SavedCalendarsList from "./components/SavedCalendarsList";
import DailyCalibration from "./components/DailyCalibration";
import CalendarSync from "./components/CalendarSync";

// Preset configurations for user convenience
const PRESETS = {
  student: {
    coreSchedule: "Mon/Wed/Fri: CS 101 Lecture 09:00-11:00, physics lab Tue 13:00-15:00. Studying part-time.",
    deadlines: "Physics Midterm Exam next Thursday at 10:00 AM, SDE internship application deadline this Sunday night.",
    dailyHourBudget: 3,
    targetTrack: "SDE" as TrackType,
    preferredResource: "auto"
  },
  professional: {
    coreSchedule: "Mon-Fri: Full-time software developer job 09:00-17:00 with team sync daily at 10:00.",
    deadlines: "API Deployment sprint launch next Friday afternoon. Database scaling audit on Tuesday morning.",
    dailyHourBudget: 2,
    targetTrack: "AI" as TrackType,
    preferredResource: "auto"
  }
};

const TRACK_DETAILS = {
  SDE: {
    name: "SDE (DSA & Systems)",
    subtitle: "DSA, System Design, Backend & Frontend Mastery",
    icon: BookOpen,
    badgeColor: "bg-indigo-500/10 text-indigo-400 border-indigo-500/20",
    topics: ["Data Structures & Algorithms", "System Design", "Web Frameworks", "Concurrency & Database Indexing"]
  },
  AI: {
    name: "AI/ML Engineer Path",
    subtitle: "Python, Math, Deep Learning & LLMs",
    icon: Cpu,
    badgeColor: "bg-purple-500/10 text-purple-400 border-purple-500/20",
    topics: ["Python & PyTorch", "Linear Algebra & Stats", "Model Fine-tuning", "Retrieval-Augmented Generation (RAG)"]
  },
  "Data Science": {
    name: "Data Science Specialist",
    subtitle: "SQL, Stats, Data Viz & ETL Pipelines",
    icon: BarChart,
    badgeColor: "bg-amber-500/10 text-amber-400 border-amber-500/20",
    topics: ["Advanced SQL & Window Functions", "Probability & Hypothesis Testing", "Data Visualizations with D3/Pandas", "ETL Pipelines"]
  }
};

const RESOURCE_OPTIONS = {
  SDE: [
    { value: "auto", label: "AI Auto-Select (Best Free SDE Resources)" },
    { value: "Striver's A2Z DSA Sheet / Take U Forward Videos", label: "Striver's A2Z DSA Sheet (takeUforward)" },
    { value: "NeetCode", label: "NeetCode Practice & Concepts" },
    { value: "ByteByteGo", label: "ByteByteGo System Design" }
  ],
  AI: [
    { value: "auto", label: "AI Auto-Select (Best Free AI Resources)" },
    { value: "Stanford CS229 / Andrew Ng Coursera", label: "Stanford CS229 / Andrew Ng Series" },
    { value: "Fast.ai", label: "Fast.ai Practical Deep Learning" },
    { value: "Hugging Face Deep Learning NLP course", label: "Hugging Face NLP & Deep Learning" }
  ],
  "Data Science": [
    { value: "auto", label: "AI Auto-Select (Best Free Data Resources)" },
    { value: "Alex The Analyst (SQL/Tableau)", label: "Alex The Analyst Roadmap" },
    { value: "Kaggle Micro-courses", label: "Kaggle Micro-courses & Datasets" },
    { value: "StatQuest (Statistics)", label: "StatQuest (Visual Stats & Machine Learning)" }
  ]
};

// Generates an array of dates from start date for headers
function getNext7Days(startDateStr: string): { label: string; dateStr: string; dayOfWeek: string }[] {
  const dates = [];
  const baseDate = new Date(startDateStr + "T00:00:00");
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  
  for (let i = 0; i < 7; i++) {
    const current = new Date(baseDate);
    current.setDate(baseDate.getDate() + i);
    const yyyy = current.getFullYear();
    const mm = String(current.getMonth() + 1).padStart(2, "0");
    const dd = String(current.getDate()).padStart(2, "0");
    const dateStr = `${yyyy}-${mm}-${dd}`;
    dates.push({
      label: current.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      dateStr,
      dayOfWeek: days[current.getDay()]
    });
  }
  return dates;
}

export default function App() {
  const [persona, setPersona] = useState<"student" | "professional">("student");
  const [coreSchedule, setCoreSchedule] = useState(PRESETS.student.coreSchedule);
  const [deadlines, setDeadlines] = useState(PRESETS.student.deadlines);
  const [targetTrack, setTargetTrack] = useState<TrackType>("SDE");
  const [dailyHourBudget, setDailyHourBudget] = useState(3);
  const [preferredResource, setPreferredResource] = useState("auto");
  
  // Auth state
  const [token, setToken] = useState<string | null>(localStorage.getItem("token"));
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);

  // Set default start date to today's date formatted as YYYY-MM-DD
  const [startDate, setStartDate] = useState(() => {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, "0");
    const dd = String(today.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  });

  // State for generated calendar
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  
  // Interactive selected event
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [activeTab, setActiveTab] = useState<"grid" | "list">("grid");
  const [selectedDayFilter, setSelectedDayFilter] = useState<string>(""); // All days default

  // Loading animation simulation
  const loadingSteps = [
    "Analyzing Core Commitments & Constraints...",
    "Injecting Curriculum Topics for Career Track...",
    "Mapping Custom Learning Resource URLs & Guides...",
    "Fitting Career Upskilling modules into Hourly Budget...",
    "Formatting Time Slots & Ensuring No Overlaps...",
    "Finalizing UpskillSync Dynamic Calendar Schema..."
  ];

  // Auto-fetch profile if token is present
  useEffect(() => {
    const fetchProfile = async () => {
      if (!token) return;
      try {
        const response = await fetch("/api/auth/me", {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (response.ok) {
          const data = await response.json();
          setCurrentUser(data.user);
        } else {
          // Token expired
          handleLogout();
        }
      } catch (err) {
        console.error("Auth fetch failed", err);
      }
    };
    fetchProfile();
  }, [token]);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (loading) {
      setLoadingStep(0);
      interval = setInterval(() => {
        setLoadingStep((prev) => {
          if (prev < loadingSteps.length - 1) {
            return prev + 1;
          }
          return prev;
        });
      }, 1400);
    }
    return () => clearInterval(interval);
  }, [loading]);

  // Handle resource mapping changes when targetTrack changes
  useEffect(() => {
    setPreferredResource("auto");
  }, [targetTrack]);

  // Load a preset manually or when persona changes
  const handlePresetSelect = (selectedPersona: "student" | "professional") => {
    setPersona(selectedPersona);
    setCoreSchedule(PRESETS[selectedPersona].coreSchedule);
    setDeadlines(PRESETS[selectedPersona].deadlines);
    setTargetTrack(PRESETS[selectedPersona].targetTrack);
    setDailyHourBudget(PRESETS[selectedPersona].dailyHourBudget);
    setPreferredResource(PRESETS[selectedPersona].preferredResource);
  };

  // Reset to default
  const handleReset = () => {
    handlePresetSelect(persona);
  };

  // Auth helper callbacks
  const handleAuthSuccess = (user: User, tokenStr: string) => {
    localStorage.setItem("token", tokenStr);
    setToken(tokenStr);
    setCurrentUser(user);
    setShowAuthModal(false);
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    setToken(null);
    setCurrentUser(null);
  };

  const handleConnectionChange = (provider: "google" | "outlook", connected: boolean) => {
    if (currentUser) {
      setCurrentUser({
        ...currentUser,
        [`${provider}Connected`]: connected
      });
    }
  };

  // Fetch from Express Backend API
  const handleGenerateCalendar = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSelectedEvent(null);
    
    try {
      const response = await fetch("/api/generate-calendar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          persona,
          coreSchedule,
          deadlines,
          targetTrack,
          dailyHourBudget,
          startDate,
          preferredResource
        }),
      });

      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || "An error occurred while generating the calendar.");
      }

      setEvents(data.events || []);
      if (data.events && data.events.length > 0) {
        setSelectedDayFilter(""); // "All"
        setSelectedEvent(data.events[0]);
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to communicate with the server. Please verify your connection.");
    } finally {
      setLoading(false);
    }
  };

  // Save calendar helper for SavedCalendarsList
  const handleSaveCalendar = async (name: string): Promise<boolean> => {
    if (!token) return false;
    try {
      const response = await fetch("/api/calendars/save", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          name,
          targetTrack,
          dailyHourBudget,
          startDate,
          events
        })
      });
      return response.ok;
    } catch (err) {
      console.error(err);
      return false;
    }
  };

  const handleLoadCalendar = (cal: SavedCalendar) => {
    setEvents(cal.events);
    setTargetTrack(cal.targetTrack as any);
    setDailyHourBudget(cal.dailyHourBudget);
    setStartDate(cal.startDate);
    if (cal.events && cal.events.length > 0) {
      setSelectedEvent(cal.events[0]);
    }
  };

  // Export calendar using our backend .ics generator
  const handleExportICS = async () => {
    if (events.length === 0) return;
    
    try {
      const response = await fetch("/api/export-ics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ events }),
      });

      if (!response.ok) {
        throw new Error("Failed to export ICS.");
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `upskillsync_calendar_${targetTrack}.ics`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err: any) {
      console.error(err);
      alert("Error generating calendar file. Please try again.");
    }
  };

  const getBudgetIntensityLabel = (hours: number) => {
    if (hours <= 1) return { label: "Micro-upskilling", desc: "Perfect for quick reviews, system design summaries, or algorithmic flashcards." };
    if (hours <= 2) return { label: "Targeted Daily Growth", desc: "Allows for one coding challenge + solid theoretical review." };
    if (hours <= 4) return { label: "Intensive bootcamp style", desc: "Ideal for deep-dive programming, mini-projects, or complex mock interviews." };
    return { label: "Career pivot intensity", desc: "Highly demanding. High focus, massive project work, and multiple domain sessions." };
  };

  const intensity = getBudgetIntensityLabel(dailyHourBudget);
  const weekDates = getNext7Days(startDate);

  // Group events by date
  const eventsByDay: { [key: string]: CalendarEvent[] } = {};
  weekDates.forEach(day => {
    eventsByDay[day.dateStr] = events
      .filter(e => e.date === day.dateStr)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  });

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 flex flex-col font-sans selection:bg-indigo-500/30 selection:text-white">
      {/* Premium Bento-themed Header */}
      <header className="border-b border-slate-900 bg-slate-900/40 backdrop-blur-md sticky top-0 z-40 px-6 py-4">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-indigo-600 flex items-center justify-center font-bold text-white shadow-lg shadow-indigo-500/20">
              US
            </div>
            <div>
              <h1 className="text-xl font-bold font-display tracking-tight text-white flex items-center gap-2">
                Upskill<span className="text-indigo-400">Sync</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 font-medium">AI Planner</span>
              </h1>
              <p className="text-xs text-slate-400">syncing your daily routine with career progression -Dynamic AI-optimized calendar builder</p>
            </div>
          </div>
          
          <div className="flex items-center space-x-3">
            {currentUser ? (
              <div className="flex items-center gap-3 bg-slate-900 border border-slate-800 px-4 py-1.5 rounded-full text-xs">
                <UserIcon className="h-3.5 w-3.5 text-indigo-400" />
                <span className="text-slate-200 font-semibold">{currentUser.username}</span>
                <div className="w-[1px] h-3 bg-slate-800"></div>
                <button
                  onClick={handleLogout}
                  className="text-slate-400 hover:text-rose-400 transition-colors flex items-center gap-1 cursor-pointer"
                  title="Sign Out"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Logout</span>
                </button>
              </div>
            ) : (
              <button
                onClick={() => setShowAuthModal(true)}
                className="bg-indigo-600 hover:bg-indigo-500 px-4 py-2 rounded-full text-xs font-bold text-white shadow-sm transition-all cursor-pointer"
              >
                Sign In / Sign Up
              </button>
            )}
            <div className="flex items-center space-x-2 bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-full text-xs font-medium text-slate-400">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>Engine Ready</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Area in Bento Grid Structure */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* LEFT BENTO BOXES: Configuration & Database Panels (4/12 Cols) */}
          <aside className="lg:col-span-4 flex flex-col gap-6">
            
            {/* Input Configuration Form */}
            <section className="bg-slate-900 border border-slate-800 rounded-3xl p-6 flex flex-col shadow-xl shadow-indigo-500/5">
              <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-6">
                <h2 className="text-base font-semibold text-white flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-indigo-400" />
                  Architect Controls
                </h2>
                <button 
                  onClick={handleReset}
                  title="Reset to current persona default template" 
                  className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-all cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>

              <form onSubmit={handleGenerateCalendar} className="space-y-6">
                
                {/* Persona Selector Toggle */}
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Persona Configuration
                  </label>
                  <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800">
                    <button
                      type="button"
                      onClick={() => {
                        setPersona("student");
                        setCoreSchedule(PRESETS.student.coreSchedule);
                        setDeadlines(PRESETS.student.deadlines);
                      }}
                      className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                        persona === "student"
                          ? "bg-indigo-600 text-white shadow-sm"
                          : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      Student Preset
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPersona("professional");
                        setCoreSchedule(PRESETS.professional.coreSchedule);
                        setDeadlines(PRESETS.professional.deadlines);
                      }}
                      className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                        persona === "professional"
                          ? "bg-indigo-600 text-white shadow-sm"
                          : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      Professional Preset
                    </button>
                  </div>
                </div>

                {/* Target Career Track Selector */}
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Career Upskilling Track
                  </label>
                  <select
                    value={targetTrack}
                    onChange={(e) => setTargetTrack(e.target.value as any)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-200 hover:border-slate-700 transition-all cursor-pointer"
                  >
                    <option value="SDE">Software Development Engineer (SDE)</option>
                    <option value="AI">AI/ML Engineer Path</option>
                    <option value="Data Science">Data Science Specialist</option>
                  </select>
                </div>

                {/* PREFERRED LEARNING RESOURCES (NEW FEATURE) */}
                <div className="space-y-2 p-4 bg-slate-950 rounded-2xl border border-slate-800">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <BookMarked className="h-3.5 w-3.5 text-indigo-400" />
                    Preferred Learning Resource
                  </label>
                  <select
                    value={preferredResource}
                    onChange={(e) => setPreferredResource(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2.5 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-200 cursor-pointer"
                  >
                    {RESOURCE_OPTIONS[targetTrack].map(opt => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                  <p className="text-[10px] text-slate-500 mt-1 leading-normal">
                    AI will automatically construct study topics, schedule blocks, and reference links associated with this specific learning resource.
                  </p>
                </div>

                {/* Start Date input */}
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-slate-500" />
                    Calendar Start Date
                  </label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-200 hover:border-slate-700 transition-all"
                  />
                </div>

                {/* Core Schedule Description */}
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    {persona === "student" ? "Core Lectures / Job Shifts" : "9-to-5 Office Commitments"}
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={coreSchedule}
                    onChange={(e) => setCoreSchedule(e.target.value)}
                    placeholder={persona === "student" ? "e.g., CS 101 Mon/Wed/Fri from 9am-12pm." : "e.g., Job Mon-Fri from 9am-5pm."}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-200 hover:border-slate-700 transition-all resize-none"
                  />
                </div>

                {/* Deadlines Description */}
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <Flame className="h-3.5 w-3.5 text-rose-500" />
                    Critical Deadlines (Exams/Launch Sprints)
                  </label>
                  <textarea
                    rows={2}
                    value={deadlines}
                    onChange={(e) => setDeadlines(e.target.value)}
                    placeholder={persona === "student" ? "e.g., Midterm next Thursday at 10:00 AM." : "e.g., Sprint API Deployment next Friday."}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-200 hover:border-slate-700 transition-all resize-none"
                  />
                </div>

                {/* Time Budget Slider (Beautiful Bento card inline) */}
                <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 space-y-3">
                  <div className="flex justify-between items-center">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Daily Upskill Budget
                    </label>
                    <span className="text-indigo-400 font-mono font-bold text-sm">
                      {dailyHourBudget} Hours
                    </span>
                  </div>
                  
                  <input
                    type="range"
                    min={1}
                    max={8}
                    value={dailyHourBudget}
                    onChange={(e) => setDailyHourBudget(Number(e.target.value))}
                    className="w-full accent-indigo-500 bg-slate-800 h-1.5 rounded-lg appearance-none cursor-pointer focus:outline-none"
                  />
                  
                  <div className="pt-1">
                    <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1">
                      <Zap className="h-3 w-3 fill-emerald-400 text-emerald-400" />
                      {intensity.label}
                    </span>
                    <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                      {intensity.desc}
                    </p>
                  </div>
                </div>

                {/* Generate Button */}
                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed text-white font-bold py-4 rounded-2xl shadow-lg shadow-indigo-500/10 hover:shadow-indigo-500/20 transition-all transform active:scale-95 flex items-center justify-center space-x-2 cursor-pointer"
                  >
                    {loading ? (
                      <>
                        <svg className="animate-spin -ml-1 mr-3 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        <span>Architecting Master Calendar...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4 text-indigo-300" />
                        <span>Generate My Calendar</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </section>

            {/* Saved Calendars Sidebar (NEW MODULAR COMPONENT) */}
            <SavedCalendarsList 
              token={token}
              currentEvents={events}
              targetTrack={targetTrack}
              dailyHourBudget={dailyHourBudget}
              startDate={startDate}
              onLoadCalendar={handleLoadCalendar}
              onSaveTrigger={handleSaveCalendar}
            />

            {/* Daily Calibration Check-in Widget (NEW MODULAR COMPONENT) */}
            {events.length > 0 && (
              <DailyCalibration
                events={events}
                targetTrack={targetTrack}
                dailyHourBudget={dailyHourBudget}
                startDate={startDate}
                onCalibrationSuccess={(calibratedEvents) => {
                  setEvents(calibratedEvents);
                  if (calibratedEvents.length > 0) {
                    setSelectedEvent(calibratedEvents[0]);
                  }
                }}
              />
            )}
          </aside>

          {/* RIGHT BENTO BOX: Dashboard Calendar View (8/12 Cols) */}
          <section className="lg:col-span-8 flex flex-col gap-6">
            
            {/* Error view */}
            {error && (
              <div className="bg-rose-500/10 border border-rose-500/30 p-4 rounded-2xl flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-rose-400 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <h4 className="text-xs font-bold text-rose-300">Architect Generation Error</h4>
                  <p className="text-xs text-rose-200 mt-1">{error}</p>
                </div>
                <button onClick={() => setError(null)} className="text-rose-400 hover:text-rose-200">
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* Loading Steps UI */}
            {loading ? (
              <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 shadow-xl flex flex-col items-center justify-center min-h-[500px]">
                <div className="relative flex items-center justify-center mb-6">
                  {/* Outer spinning ring */}
                  <div className="animate-spin rounded-full h-16 w-16 border-4 border-slate-800 border-t-indigo-500 border-r-indigo-400/50"></div>
                  {/* Central icon */}
                  <div className="absolute h-8 w-8 bg-indigo-500/10 rounded-lg flex items-center justify-center text-indigo-400 animate-pulse">
                    <Sparkles className="h-4 w-4" />
                  </div>
                </div>

                <h3 className="text-sm font-bold text-slate-200 font-display">UpskillSync AI is calculating your optimal master calendar</h3>
                <p className="text-xs text-slate-400 mt-1 max-w-xs text-center">Gemini is parsing inputs, analyzing deadlines, and pacing upskilling topics.</p>

                {/* Progress Indicators */}
                <div className="mt-8 space-y-2 w-full max-w-md">
                  {loadingSteps.map((step, idx) => {
                    const isDone = loadingStep > idx;
                    const isActive = loadingStep === idx;
                    return (
                      <div 
                        key={idx} 
                        className={`flex items-center gap-3 p-3 rounded-xl border text-xs transition-all duration-300 ${
                          isDone 
                            ? "bg-emerald-500/5 border-emerald-500/20 text-emerald-400" 
                            : isActive 
                            ? "bg-indigo-500/10 border-indigo-500/20 text-indigo-200 shadow-xs font-medium" 
                            : "bg-slate-950/20 border-transparent text-slate-600"
                        }`}
                      >
                        <div className={`h-4.5 w-4.5 rounded-full flex items-center justify-center text-[9px] ${
                          isDone ? "bg-emerald-500 text-white" : isActive ? "bg-indigo-600 text-white animate-pulse" : "bg-slate-800 text-slate-500"
                        }`}>
                          {isDone ? <Check className="h-2.5 w-2.5 stroke-[3]" /> : idx + 1}
                        </div>
                        <span className="flex-1 truncate">{step}</span>
                        {isActive && <span className="text-[9px] text-indigo-400 bg-indigo-500/10 px-1.5 py-0.5 rounded animate-pulse">Active</span>}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : events.length === 0 ? (
              /* EMPTY LANDING STATE */
              <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 shadow-xl flex flex-col items-center justify-center min-h-[500px] text-center">
                <div className="h-16 w-16 bg-slate-950 rounded-2xl border border-slate-800 flex items-center justify-center text-slate-400 mb-5 shadow-inner">
                  <CalendarRange className="h-8 w-8 text-indigo-400" />
                </div>
                <h3 className="text-base font-bold font-display text-white">Your Master Calendar Awaits</h3>
                <p className="text-xs text-slate-400 mt-2 max-w-md leading-relaxed">
                  Configure your career track, adjust your available daily hours, specify any commitments, and click <strong className="text-indigo-400">"Generate My Calendar"</strong>. Our architect will construct a customized .ics syllabus calendar.
                </p>

                {/* Track explanations inside grid boxes */}
                <div className="mt-8 pt-6 border-t border-slate-800/80 w-full max-w-2xl">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 block mb-4">Explore our supported tech track syllabi models:</span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-4 bg-slate-950/50 hover:bg-slate-950 border border-slate-800 rounded-2xl transition-all text-left">
                      <div className="flex items-center gap-1.5 text-indigo-400">
                        <BookOpen className="h-4 w-4" />
                        <span className="text-xs font-bold">SDE Architect</span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1.5 leading-relaxed">Focuses on LeetCode arrays, dynamic programming, system architecture, index configurations.</p>
                    </div>
                    <div className="p-4 bg-slate-950/50 hover:bg-slate-950 border border-slate-800 rounded-2xl transition-all text-left">
                      <div className="flex items-center gap-1.5 text-purple-400">
                        <Cpu className="h-4 w-4" />
                        <span className="text-xs font-bold">AI/ML Engineer</span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1.5 leading-relaxed">Focuses on PyTorch loss modeling, statistics fundamentals, fine-tuning, RAG frameworks.</p>
                    </div>
                    <div className="p-4 bg-slate-950/50 hover:bg-slate-950 border border-slate-800 rounded-2xl transition-all text-left">
                      <div className="flex items-center gap-1.5 text-amber-400">
                        <BarChart className="h-4 w-4" />
                        <span className="text-xs font-bold">Data Specialist</span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1.5 leading-relaxed">Focuses on advanced SQL windowing, probability hyp-testing, data pipeline designs.</p>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              /* ACTIVE CALENDAR STATE */
              <div className="space-y-6">
                
                {/* Metric Summary Widgets Bar (Top layer of bento) */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl flex items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-400">
                      <Zap className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Selected Path</p>
                      <p className="text-xs font-bold text-slate-200">{TRACK_DETAILS[targetTrack].name}</p>
                    </div>
                  </div>

                  <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl flex items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-rose-500/10 text-rose-400">
                      <Flame className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Total Hours Structured</p>
                      <p className="text-xs font-bold text-slate-200">
                        {events.reduce((sum, e) => sum + e.durationHours, 0)} Hours Plan
                      </p>
                    </div>
                  </div>

                  <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl flex items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400">
                      <Clock className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Daily Hour Budget</p>
                      <p className="text-xs font-bold text-slate-200">{dailyHourBudget} Hours Max</p>
                    </div>
                  </div>
                </div>

                {/* Major Schedule View container */}
                <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 flex flex-col shadow-xl shadow-indigo-500/5 space-y-6">
                  
                  {/* Calendar controller headers */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
                    <div>
                      <h3 className="text-lg font-semibold text-white">Master Schedule: {weekDates[0].label} — {weekDates[6].label}</h3>
                    </div>

                    <div className="flex items-center gap-3 self-end sm:self-auto">
                      <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">View:</span>
                      <div className="p-1 bg-slate-950 rounded-xl border border-slate-800 flex gap-1">
                        <button
                          onClick={() => setActiveTab("grid")}
                          className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all cursor-pointer ${
                            activeTab === "grid" ? "bg-indigo-600 text-white shadow-sm" : "text-slate-400 hover:text-slate-200"
                          }`}
                        >
                          7-Day Grid
                        </button>
                        <button
                          onClick={() => setActiveTab("list")}
                          className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all cursor-pointer ${
                            activeTab === "list" ? "bg-indigo-600 text-white shadow-sm" : "text-slate-400 hover:text-slate-200"
                          }`}
                        >
                          Agenda List
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Standardized beautiful legends from bento design spec */}
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500 mr-2">Legend:</span>
                    <div className="flex items-center space-x-2 bg-slate-950 border border-slate-800 text-[10px] font-bold text-slate-400 px-3 py-1.5 rounded-lg">
                      <div className="w-2 h-2 rounded-full bg-slate-500"></div>
                      <span>CORE</span>
                    </div>
                    <div className="flex items-center space-x-2 bg-slate-950 border border-slate-800 text-[10px] font-bold text-rose-400 px-3 py-1.5 rounded-lg">
                      <div className="w-2 h-2 rounded-full bg-rose-500"></div>
                      <span>CRITICAL</span>
                    </div>
                    <div className="flex items-center space-x-2 bg-slate-950 border border-slate-800 text-[10px] font-bold text-emerald-400 px-3 py-1.5 rounded-lg">
                      <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
                      <span>UPSKILL</span>
                    </div>
                  </div>

                  {/* WEEK GRID format */}
                  {activeTab === "grid" && (
                    <div className="grid grid-cols-1 md:grid-cols-7 gap-2">
                      {weekDates.map((day) => {
                        const dayEvents = eventsByDay[day.dateStr] || [];
                        return (
                          <div 
                            key={day.dateStr} 
                            className="bg-slate-950/40 border border-slate-800/80 rounded-2xl p-3 min-h-[220px] flex flex-col space-y-2"
                          >
                            {/* Day info heading */}
                            <div className="text-center pb-2 border-b border-slate-800">
                              <div className="text-[10px] font-mono text-slate-500 font-bold uppercase tracking-wider">{day.dayOfWeek}</div>
                              <div className="text-xs font-bold text-slate-300">{day.label}</div>
                            </div>

                            {/* Daily events */}
                            <div className="space-y-2 flex-1">
                              {dayEvents.length === 0 ? (
                                <div className="text-[9px] text-slate-600 text-center py-8 italic font-medium">No tasks</div>
                              ) : (
                                dayEvents.map((event) => {
                                  const isSelected = selectedEvent?.id === event.id;
                                  
                                  // Detailed category style mapping matching Bento spec
                                  let styleClass = "bg-slate-800/20 border-slate-700/40 text-slate-400";
                                  if (event.category === "deadline") {
                                    styleClass = "bg-rose-500/10 border-rose-500/30 text-rose-400";
                                  } else if (event.category === "upskilling") {
                                    styleClass = "bg-emerald-500/10 border-emerald-500/30 text-emerald-400";
                                  }

                                  return (
                                    <button
                                      key={event.id}
                                      type="button"
                                      onClick={() => setSelectedEvent(event)}
                                      className={`w-full text-left p-2.5 rounded-xl border text-xs transition-all cursor-pointer ${styleClass} ${
                                        isSelected 
                                          ? "ring-2 ring-indigo-500 ring-offset-2 ring-offset-slate-900 font-bold" 
                                          : "hover:bg-slate-800/30"
                                      }`}
                                    >
                                      <div className="flex justify-between items-start text-[9px] opacity-80 font-mono">
                                        <span>{event.startTime}</span>
                                        <span>{event.durationHours}h</span>
                                      </div>
                                      <p className="font-semibold text-[11px] leading-snug mt-1 truncate line-clamp-2">
                                        {event.title}
                                      </p>
                                    </button>
                                  );
                                })
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* AGENDA LIST format */}
                  {activeTab === "list" && (
                    <div className="space-y-4">
                      {/* Day list filter bar */}
                      <div className="flex flex-wrap gap-1.5 border-b border-slate-800 pb-3">
                        <button
                          onClick={() => setSelectedDayFilter("")}
                          className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all cursor-pointer ${
                            selectedDayFilter === "" ? "bg-indigo-600 text-white" : "bg-slate-950 border border-slate-855 text-slate-400 hover:text-slate-200"
                          }`}
                        >
                          All Week
                        </button>
                        {weekDates.map((day) => (
                          <button
                            key={day.dateStr}
                            onClick={() => setSelectedDayFilter(day.dateStr)}
                            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all cursor-pointer ${
                              selectedDayFilter === day.dateStr ? "bg-indigo-600 text-white" : "bg-slate-950 border border-slate-855 text-slate-400 hover:text-slate-200"
                            }`}
                          >
                            {day.dayOfWeek} ({day.label})
                          </button>
                        ))}
                      </div>

                      {/* Filter items list */}
                      <div className="space-y-4">
                        {weekDates
                          .filter(day => selectedDayFilter === "" || day.dateStr === selectedDayFilter)
                          .map((day) => {
                            const dayEvents = eventsByDay[day.dateStr] || [];
                            if (dayEvents.length === 0) return null;
                            
                            return (
                              <div key={day.dateStr} className="border-b border-slate-800/60 last:border-0 pb-4 last:pb-0">
                                <h4 className="text-xs font-bold text-slate-300 flex items-center gap-2 mb-2">
                                  <span className="bg-slate-950 border border-slate-800 text-slate-400 px-1.5 py-0.5 rounded font-mono text-[10px]">
                                    {day.dayOfWeek}
                                  </span>
                                  {day.label}
                                </h4>
                                
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                  {dayEvents.map((event) => {
                                    let badgeColor = "bg-slate-950 border-slate-800 text-slate-400";
                                    if (event.category === "deadline") badgeColor = "bg-rose-500/10 border-rose-500/30 text-rose-400";
                                    if (event.category === "upskilling") badgeColor = "bg-emerald-500/10 border-emerald-500/30 text-emerald-400";

                                    return (
                                      <div
                                        key={event.id}
                                        onClick={() => setSelectedEvent(event)}
                                        className={`p-3 rounded-xl border hover:shadow-xs transition-all cursor-pointer flex justify-between gap-3 ${
                                          selectedEvent?.id === event.id 
                                            ? "border-indigo-500 bg-indigo-500/5 ring-1 ring-indigo-500" 
                                            : "border-slate-800 bg-slate-950/30 hover:border-slate-700"
                                        }`}
                                      >
                                        <div className="flex-1 min-w-0">
                                          <div className="flex items-center gap-1.5">
                                            <span className={`text-[9px] font-mono px-2 py-0.5 rounded-full border ${badgeColor}`}>
                                              {event.category.toUpperCase()}
                                            </span>
                                            <span className="text-[10px] text-slate-400 font-mono">
                                              {event.startTime} - {event.endTime} ({event.durationHours}h)
                                            </span>
                                          </div>
                                          <h5 className="text-xs font-bold text-slate-200 mt-1.5 truncate">{event.title}</h5>
                                          <p className="text-[11px] text-slate-400 mt-1 truncate">{event.description}</p>
                                        </div>
                                        <ChevronRight className="h-4 w-4 text-slate-500 self-center" />
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    </div>
                  )}

                </div>

                {/* Direct Google and Microsoft API Sync Widget (NEW COMPONENT INTEGRATION) */}
                <CalendarSync 
                  token={token}
                  events={events}
                  googleConnected={!!currentUser?.googleConnected}
                  outlookConnected={!!currentUser?.outlookConnected}
                  onConnectionChange={handleConnectionChange}
                />

                {/* BOTTOM METRICS SYNC ROW (From Bento spec) */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch">
                  <div className="md:col-span-8 bg-indigo-600/10 border border-indigo-500/20 rounded-2xl p-4 flex items-center justify-between gap-4">
                    <div className="flex items-center space-x-3 min-w-0">
                      <div className="p-2.5 bg-indigo-600 rounded-xl text-white shrink-0">
                        <Download className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-white">Manual ICS Download Sync</p>
                        <p className="text-[10px] text-indigo-400 truncate">Calibrated master plan with preferred learning resources</p>
                      </div>
                    </div>
                    <button 
                      onClick={handleExportICS}
                      className="bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-bold px-6 py-2.5 rounded-xl transition-all shrink-0 cursor-pointer"
                    >
                      Export .ics Calendar
                    </button>
                  </div>

                  <div className="md:col-span-4 flex space-x-3 bg-slate-900 border border-slate-800 rounded-2xl p-4 justify-around">
                    <div className="text-center flex-1">
                      <p className="text-[10px] font-bold uppercase text-slate-500">Upskill Velocity</p>
                      <p className="text-xl font-mono font-bold text-emerald-400 mt-1">+15%</p>
                    </div>
                    <div className="w-[1px] h-full bg-slate-800"></div>
                    <div className="text-center flex-1">
                      <p className="text-[10px] font-bold uppercase text-slate-500">Adaptability score</p>
                      <p className="text-xl font-mono font-bold text-indigo-400 mt-1">99</p>
                    </div>
                  </div>
                </div>

                {/* EVENT DETAIL FLOATING DRAWER */}
                {selectedEvent && (
                  <div className="bg-slate-900 border-2 border-indigo-500 rounded-3xl p-6 shadow-2xl transition-all duration-300">
                    <div className="flex flex-col sm:flex-row items-start justify-between gap-4 border-b border-slate-800 pb-4 mb-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className={`text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full border ${
                            selectedEvent.category === "deadline" 
                              ? "bg-rose-500/10 border-rose-500/30 text-rose-400" 
                              : selectedEvent.category === "upskilling" 
                              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400" 
                              : "bg-slate-950 border-slate-800 text-slate-400"
                          }`}>
                            {selectedEvent.category.toUpperCase()}
                          </span>
                          <span className="text-xs font-mono text-slate-400 flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {selectedEvent.date} @ {selectedEvent.startTime} - {selectedEvent.endTime} ({selectedEvent.durationHours}h)
                          </span>
                        </div>
                        <h3 className="text-base font-bold font-display text-white mt-2 flex items-center gap-2">
                          {selectedEvent.title}
                        </h3>
                      </div>

                      <button 
                        onClick={() => setSelectedEvent(null)}
                        className="p-1 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg cursor-pointer"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="space-y-4">
                      {/* Description */}
                      <div>
                        <h4 className="text-[10px] font-mono font-bold text-slate-500 uppercase tracking-wider mb-2">Focus Guidelines & Study Topics</h4>
                        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 text-xs text-slate-300 leading-relaxed whitespace-pre-wrap">
                          {selectedEvent.description}
                        </div>
                      </div>

                      {/* Study Helpers */}
                      {selectedEvent.category === "upskilling" && (
                        <div className="p-4 bg-indigo-500/5 rounded-2xl border border-indigo-500/20 flex items-start gap-3">
                          <div className="p-1.5 rounded-lg bg-indigo-600 text-white self-start">
                            <Sparkles className="h-3.5 w-3.5" />
                          </div>
                          <div>
                            <h5 className="text-xs font-bold text-indigo-300">Curriculum Matching</h5>
                            <p className="text-[11px] text-indigo-200 mt-0.5">
                              This block is dynamically mapped to key components of the <strong className="font-semibold text-indigo-400">{targetTrack}</strong> track syllabus, with preferred curated resources embedded.
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

              </div>
            )}

          </section>

        </div>
      </main>

      {/* Auth Modal Trigger */}
      {showAuthModal && (
        <AuthModal 
          onClose={() => setShowAuthModal(false)}
          onSuccess={handleAuthSuccess}
        />
      )}

      {/* Modern Bento Footer */}
      <footer className="border-t border-slate-900 bg-slate-950 py-6 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>© 2026 UpskillSync Dynamic AI-optimized Calendar Builder. Built on standard React & Tailwind.</p>
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-500"></span>
              Secure Server-Side API Connection
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}

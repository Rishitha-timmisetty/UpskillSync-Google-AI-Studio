import React, { useState } from "react";
import { Sparkles, CalendarRange, CheckCircle2, AlertTriangle, HelpCircle, Loader2, RefreshCw } from "lucide-react";
import { CalendarEvent } from "../types";

interface DailyCalibrationProps {
  events: CalendarEvent[];
  targetTrack: string;
  dailyHourBudget: number;
  startDate: string;
  onCalibrationSuccess: (updatedEvents: CalendarEvent[]) => void;
}

export default function DailyCalibration({
  events,
  targetTrack,
  dailyHourBudget,
  startDate,
  onCalibrationSuccess
}: DailyCalibrationProps) {
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filter upskilling events to present for selection
  const upskillEvents = events.filter(e => e.category === "upskilling");
  const defaultTask = upskillEvents[0] || null;
  const [selectedEventId, setSelectedEventId] = useState<string>(defaultTask?.id || "");

  const activeTask = upskillEvents.find(e => e.id === selectedEventId) || defaultTask;

  const handleRecalibrate = async () => {
    if (!selectedOption || !activeTask) return;
    setLoading(true);
    setSuccessMsg(null);
    setErrorMsg(null);

    // Assume today is the event date or the next date
    const nextDate = activeTask.date; 

    try {
      const response = await fetch("/api/recalibrate-calendar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          events,
          feedback: {
            option: selectedOption,
            taskTitle: activeTask.title,
            date: nextDate
          },
          targetTrack,
          dailyHourBudget,
          startDate
        })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Recalibration failed.");
      }

      onCalibrationSuccess(data.events || []);
      
      let feedbackMsg = "Pace verified! Schedule remains optimized.";
      if (selectedOption === 2) {
        feedbackMsg = "Calibration complete! Today's upskilling hours scaled down by 25%. Missed blocks shifted to the weekend.";
      } else if (selectedOption === 3) {
        feedbackMsg = `Calibration complete! Unfinished block "${activeTask.title}" shifted forward. Master schedule regenerated.`;
      }
      setSuccessMsg(feedbackMsg);
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to recalibrate schedule.");
    } finally {
      setLoading(false);
    }
  };

  if (upskillEvents.length === 0) {
    return null;
  }

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl shadow-indigo-500/5 relative overflow-hidden">
      {/* Background glow */}
      <div className="absolute -right-24 -bottom-24 w-48 h-48 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none"></div>

      <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
        <div className="flex items-center gap-2">
          <CalendarRange className="h-4.5 w-4.5 text-emerald-400" />
          <h3 className="text-xs font-bold text-white uppercase tracking-wider">Adaptive Daily Calibration</h3>
        </div>
        <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
          Soft Pace Adjuster
        </span>
      </div>

      <p className="text-[11px] text-slate-400 mb-4 leading-relaxed">
        Yesterday's upskilling schedule was generated with {dailyHourBudget}h budget. How are you holding up with the workload?
      </p>

      {/* Select Yesterday's Task */}
      <div className="space-y-1.5 mb-4">
        <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Select Task to Calibrate</label>
        <select
          value={selectedEventId}
          onChange={(e) => {
            setSelectedEventId(e.target.value);
            setSuccessMsg(null);
            setErrorMsg(null);
          }}
          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
        >
          {upskillEvents.map(e => (
            <option key={e.id} value={e.id}>{e.date} — {e.title}</option>
          ))}
        </select>
      </div>

      {activeTask && (
        <div className="mb-4 p-3 bg-slate-950 rounded-xl border border-slate-800/60 text-xs">
          <span className="text-[9px] font-mono text-indigo-400 font-bold block mb-0.5">CURRENT SELECTION:</span>
          <span className="font-bold text-slate-200">{activeTask.title}</span>
          <p className="text-[10px] text-slate-500 mt-1 line-clamp-1">{activeTask.description}</p>
        </div>
      )}

      {/* Feedback Options */}
      <div className="space-y-2 mb-4">
        <button
          type="button"
          onClick={() => setSelectedOption(1)}
          className={`w-full text-left p-3 rounded-2xl border text-xs transition-all flex items-start gap-2.5 ${
            selectedOption === 1
              ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-300 shadow-sm"
              : "bg-slate-950/40 border-slate-850 text-slate-400 hover:bg-slate-950 hover:text-slate-200 hover:border-slate-800"
          }`}
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold block">1. Completed successfully!</span>
            <span className="text-[10px] opacity-80 block mt-0.5">Keep current pace. The study modules are sized perfectly.</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSelectedOption(2)}
          className={`w-full text-left p-3 rounded-2xl border text-xs transition-all flex items-start gap-2.5 ${
            selectedOption === 2
              ? "bg-amber-500/10 border-amber-500/40 text-amber-300 shadow-sm"
              : "bg-slate-950/40 border-slate-850 text-slate-400 hover:bg-slate-950 hover:text-slate-200 hover:border-slate-800"
          }`}
        >
          <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold block">2. Partially completed / Felt overwhelmed</span>
            <span className="text-[10px] opacity-80 block mt-0.5">Reduce today's upskilling by 25% and push excess study blocks to the weekend.</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSelectedOption(3)}
          className={`w-full text-left p-3 rounded-2xl border text-xs transition-all flex items-start gap-2.5 ${
            selectedOption === 3
              ? "bg-rose-500/10 border-rose-500/40 text-rose-300 shadow-sm"
              : "bg-slate-950/40 border-slate-850 text-slate-400 hover:bg-slate-950 hover:text-slate-200 hover:border-slate-800"
          }`}
        >
          <HelpCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold block">3. Could not touch it (Work/Exam crunch)</span>
            <span className="text-[10px] opacity-80 block mt-0.5">Reschedule unfinished tasks forward. Recalculate remaining 7 days dynamically.</span>
          </div>
        </button>
      </div>

      {successMsg && (
        <div className="mb-4 p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-xs text-emerald-400 font-semibold flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="mb-4 p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl text-xs text-rose-400 font-semibold">
          {errorMsg}
        </div>
      )}

      {/* Trigger button */}
      <button
        type="button"
        disabled={loading || selectedOption === null}
        onClick={handleRecalibrate}
        className="w-full bg-slate-950 border border-slate-800 hover:bg-slate-900 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold py-3 px-4 rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer border-dashed"
      >
        {loading ? (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" />
            <span>Recalibrating schedule with AI...</span>
          </>
        ) : (
          <>
            <RefreshCw className="h-3.5 w-3.5 text-emerald-400" />
            <span>Apply Soft Pace Adjustment</span>
          </>
        )}
      </button>
    </div>
  );
}

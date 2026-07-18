import React, { useState, useEffect } from "react";
import { FolderHeart, Trash2, CalendarDays, ArrowRight, Loader2, Save } from "lucide-react";
import { SavedCalendar, CalendarEvent } from "../types";

interface SavedCalendarsListProps {
  token: string | null;
  currentEvents: CalendarEvent[];
  targetTrack: string;
  dailyHourBudget: number;
  startDate: string;
  onLoadCalendar: (calendar: SavedCalendar) => void;
  onSaveTrigger: (name: string) => Promise<boolean>;
}

export default function SavedCalendarsList({
  token,
  currentEvents,
  targetTrack,
  dailyHourBudget,
  startDate,
  onLoadCalendar,
  onSaveTrigger
}: SavedCalendarsListProps) {
  const [calendars, setCalendars] = useState<SavedCalendar[]>([]);
  const [loading, setLoading] = useState(false);
  const [saveName, setSaveName] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const fetchCalendars = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const response = await fetch("/api/calendars/list", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.ok) {
        const data = await response.json();
        setCalendars(data);
      }
    } catch (err) {
      console.error("Failed to load saved calendars", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchCalendars();
    } else {
      setCalendars([]);
    }
  }, [token]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!saveName.trim() || !token) return;
    setSaving(true);
    setSaveError(null);

    try {
      const success = await onSaveTrigger(saveName.trim());
      if (success) {
        setSaveName("");
        await fetchCalendars();
      } else {
        setSaveError("Failed to save calendar.");
      }
    } catch (err: any) {
      setSaveError(err.message || "Error saving.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!token || !confirm("Are you sure you want to delete this saved schedule?")) return;

    try {
      const response = await fetch(`/api/calendars/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.ok) {
        setCalendars(prev => prev.filter(c => c.id !== id));
      }
    } catch (err) {
      console.error("Error deleting calendar", err);
    }
  };

  if (!token) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 text-center">
        <FolderHeart className="h-8 w-8 text-slate-500 mx-auto mb-3" />
        <h3 className="text-xs font-bold text-slate-300">Saved Calendars</h3>
        <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
          Sign in to save multiple calendar configurations and load them instantly.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 space-y-5">
      <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
        <FolderHeart className="h-4.5 w-4.5 text-indigo-400" />
        <h3 className="text-xs font-bold text-white uppercase tracking-wider">Your Saved Schedules</h3>
      </div>

      {/* Save current calendar form */}
      {currentEvents.length > 0 && (
        <form onSubmit={handleSave} className="space-y-2 p-3 bg-slate-950 rounded-2xl border border-slate-800">
          <div className="flex justify-between items-center mb-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase">Save Active Schedule</span>
            <span className="text-[9px] font-mono text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded">Ready</span>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              required
              value={saveName}
              onChange={(e) => setSaveName(e.target.value)}
              placeholder="e.g., SDE July Sprint"
              className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-200"
            />
            <button
              type="submit"
              disabled={saving}
              className="bg-indigo-600 hover:bg-indigo-500 p-2 rounded-xl text-white transition-all disabled:opacity-50 cursor-pointer flex items-center justify-center shrink-0"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            </button>
          </div>
          {saveError && <p className="text-[10px] text-rose-400">{saveError}</p>}
        </form>
      )}

      {/* Calendars List */}
      <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
        {loading ? (
          <div className="flex items-center justify-center py-6 text-slate-500 text-xs gap-2">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-400" />
            <span>Loading database...</span>
          </div>
        ) : calendars.length === 0 ? (
          <p className="text-[11px] text-slate-500 italic text-center py-6">No saved schedules yet. Build one above and hit Save!</p>
        ) : (
          calendars.map((cal) => (
            <div
              key={cal.id}
              onClick={() => onLoadCalendar(cal)}
              className="p-2.5 bg-slate-950/50 hover:bg-slate-950 border border-slate-800 hover:border-slate-700 rounded-xl transition-all cursor-pointer flex justify-between items-center group gap-2"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-bold text-slate-200 truncate">{cal.name}</span>
                  <span className="text-[8px] font-mono font-bold uppercase tracking-wider text-indigo-400 bg-indigo-500/10 px-1 py-0.5 rounded shrink-0">
                    {cal.targetTrack}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 mt-1">
                  <CalendarDays className="h-3 w-3 text-slate-500 shrink-0" />
                  <span className="text-[9px] text-slate-500 truncate">{cal.startDate} ({cal.events.length} events)</span>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                <button
                  type="button"
                  onClick={(e) => handleDelete(cal.id, e)}
                  className="p-1 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-all"
                  title="Delete calendar"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
                <ArrowRight className="h-3 w-3 text-slate-400" />
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

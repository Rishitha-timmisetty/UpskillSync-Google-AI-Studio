import React, { useState, useEffect } from "react";
import { Calendar, CheckCircle, RefreshCw, Loader2, ArrowRight, Chrome, Play, X, Info } from "lucide-react";
import { CalendarEvent, SyncLog } from "../types";

interface CalendarSyncProps {
  token: string | null;
  events: CalendarEvent[];
  googleConnected: boolean;
  outlookConnected: boolean;
  onConnectionChange: (provider: "google" | "outlook", connected: boolean) => void;
}

export default function CalendarSync({
  token,
  events,
  googleConnected,
  outlookConnected,
  onConnectionChange
}: CalendarSyncProps) {
  const [syncing, setSyncing] = useState(false);
  const [syncLogs, setSyncLogs] = useState<SyncLog[]>([]);
  const [syncSuccess, setSyncSuccess] = useState(false);
  const [showConsole, setShowConsole] = useState(false);
  const [isSandbox, setIsSandbox] = useState(false);

  // Setup Listener for the OAuth popup callback
  useEffect(() => {
    const handleMessage = async (event: MessageEvent) => {
      // Allow current host/domain or preview runtime domains
      const origin = event.origin;
      if (!origin.endsWith(".run.app") && !origin.includes("localhost") && !origin.includes("127.0.0.1")) {
        return;
      }

      if (event.data?.type === "OAUTH_AUTH_SUCCESS") {
        const { provider, code } = event.data;
        if (!token) return;

        try {
          // Exchange code or simulate post connection setup
          const response = await fetch("/api/auth/save-tokens", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({ provider, token: `tok_${provider}_${code}_${Date.now()}` })
          });

          if (response.ok) {
            onConnectionChange(provider, true);
          }
        } catch (err) {
          console.error("Failed saving connection tokens:", err);
        }
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [token, onConnectionChange]);

  const handleConnect = async (provider: "google" | "outlook") => {
    try {
      const response = await fetch(`/api/auth/${provider}/url`);
      if (!response.ok) {
        throw new Error("Failed to generate OAuth redirect.");
      }
      const { url } = await response.json();

      // Open Popup window for the provider's OAuth auth screen
      const popup = window.open(
        url,
        `${provider}_oauth_popup`,
        "width=560,height=680,status=no,toolbar=no,menubar=no"
      );

      if (!popup) {
        alert("Please enable popups for this site to connect your calendar account.");
      }
    } catch (err) {
      console.error(err);
      alert("Error initiating connection.");
    }
  };

  const handleDisconnect = async (provider: "google" | "outlook") => {
    if (!token || !confirm(`Are you sure you want to disconnect your ${provider === "google" ? "Google" : "Outlook"} account?`)) return;

    try {
      const response = await fetch("/api/auth/disconnect", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ provider })
      });

      if (response.ok) {
        onConnectionChange(provider, false);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleSyncPush = async (provider: "google" | "outlook") => {
    if (!token || events.length === 0) return;
    setSyncing(true);
    setSyncSuccess(false);
    setShowConsole(true);
    setSyncLogs([]);

    try {
      const response = await fetch(`/api/sync/${provider}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ events })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Synchronizer rejected events.");
      }

      setIsSandbox(!!data.isSimulated);
      setSyncLogs(data.logs || []);
      setSyncSuccess(true);
    } catch (err: any) {
      setSyncLogs([{
        status: "error",
        eventName: "System Sync Handler Failure",
        error: err.message || "Failed to establish a network route to sync servers."
      }]);
    } finally {
      setSyncing(false);
    }
  };

  if (!token) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 text-center">
        <Calendar className="h-8 w-8 text-slate-500 mx-auto mb-3" />
        <h3 className="text-sm font-bold text-slate-300 font-display">Dynamic Calendar Sync</h3>
        <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto leading-relaxed">
          Create an account to synchronize your generated study schedules directly with Google Calendar and Microsoft Outlook APIs.
        </p>
      </div>
    );
  }

  const isAnyConnected = googleConnected || outlookConnected;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl shadow-indigo-500/5 space-y-6">
      
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <Calendar className="h-4.5 w-4.5 text-indigo-400" />
          <h3 className="text-xs font-bold text-white uppercase tracking-wider">Direct API Synchronizer</h3>
        </div>
        <span className="text-[9px] font-mono font-bold uppercase text-indigo-400 bg-indigo-500/10 px-2.5 py-0.5 rounded-full border border-indigo-500/20">
          Sync Integration Engine
        </span>
      </div>

      <p className="text-xs text-slate-400 leading-relaxed">
        Say goodbye to downloading static calendar files. Link your work or study accounts below to dynamically push and replace scheduled upskilling blocks directly.
      </p>

      {/* Account Connection cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        
        {/* Google Calendar Card */}
        <div className="p-4 bg-slate-950 rounded-2xl border border-slate-850 flex flex-col justify-between gap-3 relative overflow-hidden">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-red-500/10 text-red-400">
              <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24">
                <path d="M12.24 10.285V13.4h6.887c-.275 1.565-1.88 4.604-6.887 4.604-4.33 0-7.859-3.579-7.859-8s3.529-8 7.859-8c2.46 0 4.105 1.025 5.047 1.926l2.427-2.334C17.955 2.192 15.34 1 12.24 1 5.48 1 0 6.48 0 13.24s5.48 12.24 12.24 12.24c7.055 0 11.75-4.945 11.75-11.95 0-.8-.087-1.41-.192-2.245H12.24z"/>
              </svg>
            </div>
            <div>
              <span className="text-xs font-bold text-slate-200 block">Google Calendar</span>
              <span className={`text-[9px] font-mono ${googleConnected ? "text-emerald-400" : "text-slate-500"}`}>
                {googleConnected ? "Connected" : "Not connected"}
              </span>
            </div>
          </div>

          <div className="flex gap-2">
            {googleConnected ? (
              <>
                <button
                  type="button"
                  disabled={events.length === 0}
                  onClick={() => handleSyncPush("google")}
                  className="flex-1 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-900 disabled:text-slate-600 font-bold text-xs text-white py-2 px-3 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1"
                >
                  <RefreshCw className="h-3 w-3 animate-pulse" />
                  Push Sync
                </button>
                <button
                  type="button"
                  onClick={() => handleDisconnect("google")}
                  className="bg-slate-900 hover:bg-slate-800 border border-slate-800 p-2 text-slate-400 hover:text-rose-400 rounded-xl transition-all"
                  title="Disconnect"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => handleConnect("google")}
                className="w-full bg-slate-900 hover:bg-slate-850 border border-slate-800 hover:border-slate-700 text-xs text-slate-300 py-2 rounded-xl transition-all font-semibold"
              >
                Connect Google
              </button>
            )}
          </div>
        </div>

        {/* Outlook Calendar Card */}
        <div className="p-4 bg-slate-950 rounded-2xl border border-slate-850 flex flex-col justify-between gap-3 relative overflow-hidden">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-sky-500/10 text-sky-400">
              <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24">
                <path d="M11.4 0H0v11.4h11.4V0zm12.6 0H12.6v11.4H24V0zM11.4 12.6H0V24h11.4V12.6zm12.6 0H12.6V24H24V12.6z"/>
              </svg>
            </div>
            <div>
              <span className="text-xs font-bold text-slate-200 block">Outlook Calendar</span>
              <span className={`text-[9px] font-mono ${outlookConnected ? "text-emerald-400" : "text-slate-500"}`}>
                {outlookConnected ? "Connected" : "Not connected"}
              </span>
            </div>
          </div>

          <div className="flex gap-2">
            {outlookConnected ? (
              <>
                <button
                  type="button"
                  disabled={events.length === 0}
                  onClick={() => handleSyncPush("outlook")}
                  className="flex-1 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-900 disabled:text-slate-600 font-bold text-xs text-white py-2 px-3 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1"
                >
                  <RefreshCw className="h-3 w-3 animate-pulse" />
                  Push Sync
                </button>
                <button
                  type="button"
                  onClick={() => handleDisconnect("outlook")}
                  className="bg-slate-900 hover:bg-slate-800 border border-slate-800 p-2 text-slate-400 hover:text-rose-400 rounded-xl transition-all"
                  title="Disconnect"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => handleConnect("outlook")}
                className="w-full bg-slate-900 hover:bg-slate-850 border border-slate-800 hover:border-slate-700 text-xs text-slate-300 py-2 rounded-xl transition-all font-semibold"
              >
                Connect Microsoft
              </button>
            )}
          </div>
        </div>

      </div>

      {/* Developer Sandbox Notice when credentials are not configured */}
      {!process.env.GOOGLE_CLIENT_ID && isAnyConnected && (
        <div className="p-3 bg-indigo-500/5 rounded-2xl border border-indigo-500/20 text-[11px] text-indigo-300 flex items-start gap-2.5">
          <Info className="h-4 w-4 text-indigo-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold block">Developer Sandbox Sync Active</span>
            <span className="opacity-80 block mt-0.5">
              Client IDs are missing in settings. UpskillSync has automatically activated its simulation sandbox. You can push events to visualize the real API requests/response outputs!
            </span>
          </div>
        </div>
      )}

      {/* Live sync console / checklist log */}
      {showConsole && (
        <div className="bg-slate-950 border border-slate-850 rounded-2xl p-4 space-y-3">
          <div className="flex justify-between items-center border-b border-slate-850 pb-2">
            <span className="text-[10px] font-mono text-slate-400 font-bold flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-indigo-500 animate-ping"></span>
              Sync Console Logging
            </span>
            <button
              onClick={() => setShowConsole(false)}
              className="text-slate-500 hover:text-slate-300 p-0.5 rounded"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="space-y-1 max-h-[140px] overflow-y-auto font-mono text-[10px] text-slate-400 pr-1 select-none">
            {syncing ? (
              <div className="flex items-center gap-2 text-indigo-400 py-2">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Synchronizing calendar events... streaming API calls...</span>
              </div>
            ) : syncLogs.length === 0 ? (
              <p className="text-slate-600 italic">No logs compiled yet.</p>
            ) : (
              syncLogs.map((log, index) => {
                const isSuccess = log.status === "success";
                return (
                  <div key={index} className={`py-1 border-b border-slate-900/50 last:border-0 leading-relaxed ${isSuccess ? "text-slate-300" : "text-rose-400"}`}>
                    <div>
                      <span className={isSuccess ? "text-emerald-400" : "text-rose-500"}>
                        {isSuccess ? "✔ SUCCESS:" : "✘ ERROR:"}
                      </span>{" "}
                      <span>{log.eventName}</span>
                    </div>
                    {log.apiEndpoint && (
                      <div className="text-slate-500 pl-4 text-[9px]">
                        Route: <span className="text-slate-400">{log.apiEndpoint}</span>
                      </div>
                    )}
                    {log.apiResponseId && (
                      <div className="text-slate-500 pl-4 text-[9px]">
                        Resource ID: <span className="text-indigo-400 font-bold">{log.apiResponseId}</span>
                      </div>
                    )}
                    {log.error && (
                      <div className="text-rose-500 pl-4 text-[9px] font-bold">
                        Reason: {log.error}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {syncSuccess && (
            <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-2.5 text-xs text-emerald-400 font-medium flex items-center gap-2">
              <CheckCircle className="h-4 w-4" />
              <span>
                Synchronization complete! {events.length} schedule blocks successfully pushed.
              </span>
            </div>
          )}
        </div>
      )}

    </div>
  );
}

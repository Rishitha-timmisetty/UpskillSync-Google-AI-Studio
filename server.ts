import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import { db, generateToken, verifyToken } from "./src/server-db.js";

dotenv.config();

const app = express();
app.use(express.json());

const PORT = 3000;

// Initialize GoogleGenAI SDK with named parameter as required
let ai: GoogleGenAI | null = null;
try {
  if (process.env.GEMINI_API_KEY) {
    ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  } else {
    console.warn("WARNING: GEMINI_API_KEY is not defined in the environment.");
  }
} catch (err) {
  console.error("Failed to initialize GoogleGenAI:", err);
}

// Authentication Middleware
function authMiddleware(req: any, res: any, next: any) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Unauthorized. Missing authentication token." });
  }
  const token = authHeader.split(" ")[1];
  const decoded = verifyToken(token);
  if (!decoded) {
    return res.status(401).json({ error: "Unauthorized. Invalid or expired token." });
  }
  req.user = decoded;
  next();
}

// ICS file generator helper function
function generateIcsString(events: any[]): string {
  const formatIcsDateTime = (dateStr: string, timeStr: string) => {
    const cleanDate = dateStr.replace(/-/g, '');
    const cleanTime = timeStr.replace(/:/g, '') + '00'; // Add seconds
    return `${cleanDate}T${cleanTime}`;
  };

  const nowStr = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';

  let ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//UpskillSync//Calendar Builder//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH"
  ];

  events.forEach((event, idx) => {
    const uid = event.id || `upskillsync-${Date.now()}-${idx}`;
    const start = formatIcsDateTime(event.date, event.startTime);
    const end = formatIcsDateTime(event.date, event.endTime);
    
    let categoryPrefix = "[Core] ";
    if (event.category === 'deadline') categoryPrefix = "🚨 [DEADLINE] ";
    if (event.category === 'upskilling') categoryPrefix = "🌱 [UPSKILL] ";

    const summary = `${categoryPrefix}${event.title}`;
    const description = event.description || "";

    ics.push("BEGIN:VEVENT");
    ics.push(`UID:${uid}@upskillsync.run`);
    ics.push(`DTSTAMP:${nowStr}`);
    ics.push(`DTSTART:${start}`);
    ics.push(`DTEND:${end}`);
    ics.push(`SUMMARY:${summary}`);
    ics.push(`DESCRIPTION:${description}`);
    ics.push("END:VEVENT");
  });

  ics.push("END:VCALENDAR");
  return ics.join("\r\n");
}

// --- USER AUTHENTICATION ENDPOINTS ---

app.post("/api/auth/register", async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: "Username and password are required." });
    }
    if (username.length < 3) {
      return res.status(400).json({ error: "Username must be at least 3 characters." });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters." });
    }

    const newUser = await db.createUser(username, password);
    const token = generateToken(newUser);
    res.status(201).json({
      token,
      user: {
        id: newUser.id,
        username: newUser.username
      }
    });
  } catch (err: any) {
    res.status(400).json({ error: err.message || "Registration failed." });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: "Username and password are required." });
    }

    const user = db.findUserByUsername(username);
    if (!user) {
      return res.status(401).json({ error: "Invalid username or password." });
    }

    const bcrypt = await import("bcryptjs");
    const valid = await bcrypt.default.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: "Invalid username or password." });
    }

    const token = generateToken(user);
    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        googleConnected: !!user.googleTokens,
        outlookConnected: !!user.outlookTokens
      }
    });
  } catch (err: any) {
    res.status(500).json({ error: "Login failed." });
  }
});

app.get("/api/auth/me", authMiddleware, (req: any, res) => {
  const user = db.findUserById(req.user.id);
  if (!user) {
    return res.status(404).json({ error: "User not found." });
  }
  res.json({
    user: {
      id: user.id,
      username: user.username,
      googleConnected: !!user.googleTokens,
      outlookConnected: !!user.outlookTokens
    }
  });
});

// --- SAVED CALENDAR ENDPOINTS ---

app.post("/api/calendars/save", authMiddleware, (req: any, res) => {
  try {
    const { name, targetTrack, dailyHourBudget, startDate, events } = req.body;
    if (!name || !targetTrack || !events) {
      return res.status(400).json({ error: "Missing calendar information to save." });
    }
    const saved = db.saveCalendar(req.user.id, name, targetTrack, Number(dailyHourBudget), startDate, events);
    res.status(201).json(saved);
  } catch (err: any) {
    res.status(500).json({ error: "Failed to save calendar." });
  }
});

app.get("/api/calendars/list", authMiddleware, (req: any, res) => {
  try {
    const list = db.getUserCalendars(req.user.id);
    res.json(list);
  } catch (err: any) {
    res.status(500).json({ error: "Failed to load saved calendars." });
  }
});

app.delete("/api/calendars/:id", authMiddleware, (req: any, res) => {
  try {
    const success = db.deleteCalendar(req.user.id, req.params.id);
    if (!success) {
      return res.status(404).json({ error: "Calendar not found." });
    }
    res.json({ success: true, message: "Calendar deleted successfully." });
  } catch (err: any) {
    res.status(500).json({ error: "Failed to delete calendar." });
  }
});


// --- GENERATE CALENDAR WITH RESOURCES ENDPOINT ---

app.post("/api/generate-calendar", async (req: express.Request, res: express.Response) => {
  try {
    if (!ai) {
      return res.status(500).json({ 
        error: "Google Gemini API client is not configured. Please define GEMINI_API_KEY in Settings." 
      });
    }

    const {
      persona,          // 'student' | 'professional'
      coreSchedule,     // Description of core class/work schedule
      deadlines,        // Description of exams/milestones/launches
      targetTrack,      // 'SDE' | 'AI' | 'Data Science'
      dailyHourBudget,  // number (1 - 8)
      startDate,        // 'YYYY-MM-DD'
      preferredResource // Selected industry resources or "auto"
    } = req.body;

    if (!persona || !targetTrack || !dailyHourBudget || !startDate) {
      return res.status(400).json({ error: "Missing required calendar inputs." });
    }

    const resourceInstructions = preferredResource && preferredResource !== "auto"
      ? `Ensure that every single 'upskilling' event description explicitly embeds study topics, specific concepts, and mock direct reference link matching the user's preferred resource choice: "${preferredResource}". Add a footer labeled "📚 RESOURCE PATH: ${preferredResource}" inside the description.`
      : `Since user selected 'AI Auto-Select' for learning resources, recommend the best, highly-rated free resource suited for the track "${targetTrack}" (e.g. Kaggle for Data, Fast.ai for AI, NeetCode/freeCodeCamp for SDE) and embed that resource name and details inside the upskilling event description.`;

    const systemInstruction = `You are "UpskillSync: Dynamic AI-optimized calendar builder", an expert AI scheduler.
Your objective is to create a weekly master calendar for a 7-day period starting from ${startDate}.
The user has specified their configuration:
- Persona: ${persona}
- Core Schedule: ${coreSchedule || "None specified"}
- Critical Deadlines: ${deadlines || "None specified"}
- Career Upskilling Path: ${targetTrack} (SDE focuses on DSA/System Design; AI focuses on ML/DL/Python; Data Science focuses on Stats/SQL/Analytics)
- Daily Upskilling Hours Budget: ${dailyHourBudget} hours max per day

${resourceInstructions}

CRITICAL SCHEDULING RULES:
1. "core" events: Schedule the user's primary schedule commitments (e.g. lectures, school hours, or 9-to-5 work shifts) as 'core' events. Use a 'gray' color.
2. "deadline" events: Place critical exams or work sprints as 'deadline' events on their respective dates. Also, map out high-impact study/prep blocks leading up to those deadlines. Use a 'red' color.
3. "upskilling" events: Dedicate blocks strictly to ${targetTrack} upskilling (specific, modular topics). Use a 'green' color.
4. HOUR BUDGET RULE: The total sum of durationHours for all 'upskilling' events on any single date MUST NOT exceed the Daily Hour Budget of ${dailyHourBudget} hours.
5. NO CONFLICTS: Do not schedule events in overlapping times. Core commitments come first. Study/upskilling should fill early mornings, afternoons, or evenings.
6. WORK-LIFE BALANCE: Do not schedule any activities between 11:00 PM and 7:00 AM.
7. Output exactly 7 days of structured, rich events. Make topics highly specific to their career track.`;

    const userPrompt = `Generate a realistic 7-day calendar starting on ${startDate} for a ${persona}. 
Core commitments description: ${coreSchedule}.
Upcoming deadlines: ${deadlines}.
Upskilling path: ${targetTrack} with a daily budget of ${dailyHourBudget} hours. Prefer resources: ${preferredResource || 'auto'}.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: userPrompt,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          description: "List of calendar events covering 7 days.",
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING, description: "Unique string id" },
              title: { type: Type.STRING, description: "A highly specific title (e.g., CS101 Lecture, DSA: Dynamic Programming, 🚨 ML Exam Prep)" },
              category: { type: Type.STRING, description: "Exactly 'core', 'deadline', or 'upskilling'" },
              date: { type: Type.STRING, description: "Date string in YYYY-MM-DD format" },
              startTime: { type: Type.STRING, description: "Start time in 24h format HH:MM" },
              endTime: { type: Type.STRING, description: "End time in 24h format HH:MM" },
              durationHours: { type: Type.NUMBER, description: "Total duration of the block in hours (must be a number)" },
              color: { type: Type.STRING, description: "Exactly 'gray', 'red', or 'green'" },
              description: { type: Type.STRING, description: "Bullet points detailing specific topics to study, tasks, mock links, or lecture details." }
            },
            required: ["id", "title", "category", "date", "startTime", "endTime", "durationHours", "color", "description"]
          }
        }
      }
    });

    const text = response.text || "[]";
    let calendarEvents = [];
    try {
      calendarEvents = JSON.parse(text);
    } catch (parseErr) {
      console.error("Failed to parse Gemini JSON output:", text);
      return res.status(500).json({ error: "The AI did not return a valid JSON structure." });
    }

    res.json({ events: calendarEvents });
  } catch (err: any) {
    console.error("Error generating calendar:", err);
    res.status(500).json({ error: err.message || "An unexpected error occurred on the server." });
  }
});


// --- ADAPTIVE CALIBRATION ENGINE ENDPOINT ---

app.post("/api/recalibrate-calendar", async (req, res) => {
  try {
    if (!ai) {
      return res.status(500).json({ error: "Gemini API client not initialized." });
    }

    const { events, feedback, targetTrack, dailyHourBudget, startDate } = req.body;
    if (!events || !feedback || !targetTrack || !dailyHourBudget) {
      return res.status(400).json({ error: "Missing recalibration inputs." });
    }

    // Option definition description
    let calibrationContext = "";
    if (feedback.option === 1) {
      calibrationContext = "User completed yesterday's tasks successfully! Keep current pace. Re-schedule ONLY if there are any pending overlaps.";
    } else if (feedback.option === 2) {
      calibrationContext = `User felt overwhelmed and partially completed tasks. REDUCE upskilling hours for the remaining days starting from ${feedback.date} by 20% to 30%, and shift any excess or unfinished tasks to the upcoming weekend blocks.`;
    } else if (feedback.option === 3) {
      calibrationContext = `User could not touch yesterday's task "${feedback.taskTitle}" due to unexpected workload. Trigger automatic recalculation: completely shift/push yesterday's unfinished tasks forward into future days, adapting the rest of the schedule so nothing is lost, while respecting the daily budget.`;
    }

    const systemInstruction = `You are "UpskillSync: Dynamic AI-optimized calendar builder - Schedule Calibration Engine".
Your objective is to intake an existing weekly calendar, apply the user's calibration check-in feedback, and output an elegantly revised weekly calendar.

Calibration feedback:
${calibrationContext}

Rules for Recalibration:
1. Maintain all existing "core" lectures or job shift timings as the baseline.
2. Modify only events on or after ${feedback.date}.
3. Adjust the durationHours and timing slots of remaining "upskilling" events to reflect the feedback:
   - If Option 2: scale down remaining upskilling durations by 20-30%. Move the displaced topics into the upcoming weekend or later slots.
   - If Option 3: shift the missed task "${feedback.taskTitle}" into the next available upskilling slot or append it as an extra slot on the weekend.
4. Ensure the daily upskilling budget of ${dailyHourBudget} hours is strictly respected on each day (the sum of upskilling durationHours on any day cannot exceed ${dailyHourBudget}).
5. No overlaps between events are allowed.
6. Output the complete revised array of events, keeping the exact same schema structure.`;

    const userPrompt = `Recalibrate this calendar starting from ${feedback.date} based on feedback.
Existing events: ${JSON.stringify(events)}`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: userPrompt,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              title: { type: Type.STRING },
              category: { type: Type.STRING },
              date: { type: Type.STRING },
              startTime: { type: Type.STRING },
              endTime: { type: Type.STRING },
              durationHours: { type: Type.NUMBER },
              color: { type: Type.STRING },
              description: { type: Type.STRING }
            },
            required: ["id", "title", "category", "date", "startTime", "endTime", "durationHours", "color", "description"]
          }
        }
      }
    });

    const text = response.text || "[]";
    let updatedEvents = [];
    try {
      updatedEvents = JSON.parse(text);
    } catch (parseErr) {
      console.error("Failed parsing recalibrated events:", text);
      return res.status(500).json({ error: "Calibration failed to parse AI response." });
    }

    res.json({ events: updatedEvents });
  } catch (err: any) {
    console.error("Calibration error:", err);
    res.status(500).json({ error: err.message || "An error occurred during schedule recalibration." });
  }
});


// --- THIRD-PARTY CALENDAR SYNC & OAUTH ENDPOINTS ---

// Google OAuth Authorization URL
app.get("/api/auth/google/url", (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const redirectUri = `${req.protocol}://${req.get("host")}/auth/google/callback`;

  if (!clientId) {
    // If credentials are missing, we fallback to our Developer Sandbox mode
    return res.json({ 
      url: `http://localhost:3000/auth/google/callback?code=mock_google_code_sandboxed`,
      isMock: true
    });
  }

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "https://www.googleapis.com/auth/calendar.events",
    access_type: "offline",
    prompt: "consent"
  });

  res.json({ url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`, isMock: false });
});

// Google OAuth Callback Handler
app.get("/auth/google/callback", (req, res) => {
  const { code } = req.query;
  
  // Return standard interactive popup window closer script as per OAuth skill
  res.send(`
    <html>
      <head>
        <title>Google Calendar Connecting...</title>
      </head>
      <body style="background: #0b1329; color: #f1f5f9; font-family: sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; margin: 0; text-align: center;">
        <div style="padding: 24px; border-radius: 16px; background: #131c35; border: 1px solid #1e293b; max-width: 400px; box-shadow: 0 10px 25px rgba(0,0,0,0.5);">
          <div style="color: #4f46e5; font-size: 40px; margin-bottom: 16px;">✓</div>
          <h2 style="margin: 0 0 8px 0; font-size: 18px;">Google Account Connected!</h2>
          <p style="color: #94a3b8; font-size: 12px; line-height: 1.5; margin: 0 0 16px 0;">Your UpskillSync credentials have been authenticated successfully. Pushing schedules directly is now active.</p>
          <p style="font-size: 11px; color: #64748b;">Closing this window automatically...</p>
        </div>
        <script>
          setTimeout(() => {
            if (window.opener) {
              window.opener.postMessage({ 
                type: 'OAUTH_AUTH_SUCCESS', 
                provider: 'google',
                code: '${code || "demo_code"}' 
              }, '*');
              window.close();
            } else {
              window.location.href = '/';
            }
          }, 1500);
        </script>
      </body>
    </html>
  `);
});

// Outlook OAuth Authorization URL
app.get("/api/auth/outlook/url", (req, res) => {
  const clientId = process.env.OUTLOOK_CLIENT_ID;
  const redirectUri = `${req.protocol}://${req.get("host")}/auth/outlook/callback`;

  if (!clientId) {
    // If credentials are missing, we fallback to our Developer Sandbox mode
    return res.json({ 
      url: `http://localhost:3000/auth/outlook/callback?code=mock_outlook_code_sandboxed`,
      isMock: true
    });
  }

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "offline_access Calendars.ReadWrite",
    response_mode: "query"
  });

  res.json({ url: `https://login.microsoftonline.com/common/oauth2/v2.0/authorize?${params.toString()}`, isMock: false });
});

// Outlook OAuth Callback Handler
app.get("/auth/outlook/callback", (req, res) => {
  const { code } = req.query;

  res.send(`
    <html>
      <head>
        <title>Outlook Calendar Connecting...</title>
      </head>
      <body style="background: #0b1329; color: #f1f5f9; font-family: sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; margin: 0; text-align: center;">
        <div style="padding: 24px; border-radius: 16px; background: #131c35; border: 1px solid #1e293b; max-width: 400px; box-shadow: 0 10px 25px rgba(0,0,0,0.5);">
          <div style="color: #0284c7; font-size: 40px; margin-bottom: 16px;">✓</div>
          <h2 style="margin: 0 0 8px 0; font-size: 18px;">Outlook Account Connected!</h2>
          <p style="color: #94a3b8; font-size: 12px; line-height: 1.5; margin: 0 0 16px 0;">Your Outlook Calendar credentials have been authenticated successfully. Seamless synchronization is now active.</p>
          <p style="font-size: 11px; color: #64748b;">Closing this window automatically...</p>
        </div>
        <script>
          setTimeout(() => {
            if (window.opener) {
              window.opener.postMessage({ 
                type: 'OAUTH_AUTH_SUCCESS', 
                provider: 'outlook',
                code: '${code || "demo_code"}' 
              }, '*');
              window.close();
            } else {
              window.location.href = '/';
            }
          }, 1500);
        </script>
      </body>
    </html>
  `);
});

// Push Sync endpoint for Google Calendar
app.post("/api/sync/google", authMiddleware, async (req: any, res) => {
  try {
    const { events } = req.body;
    if (!events || !Array.isArray(events)) {
      return res.status(400).json({ error: "No events provided to synchronize." });
    }

    const user = db.findUserById(req.user.id);
    if (!user) {
      return res.status(404).json({ error: "User not found." });
    }

    const clientId = process.env.GOOGLE_CLIENT_ID;
    
    // If not configured, we do a real developer simulated response that maps the logs exactly
    if (!clientId) {
      const logs = events.map((ev, index) => {
        let prefix = "🌱 [UPSKILL]";
        if (ev.category === "deadline") prefix = "🚨 [DEADLINE]";
        if (ev.category === "core") prefix = "[CORE]";
        return {
          status: "success",
          eventName: `${prefix} ${ev.title}`,
          apiEndpoint: "POST https://www.googleapis.com/calendar/v3/calendars/primary/events",
          apiResponseId: `gcal_mock_id_${Math.random().toString(36).substr(2, 11)}`,
          time: `${ev.date} ${ev.startTime}`
        };
      });

      // Save a simulated state
      db.updateUserTokens(req.user.id, "google", { accessToken: "simulated_google_token_" + Date.now() });

      return res.json({
        success: true,
        isSimulated: true,
        message: "Developer Sandbox Mode: Events successfully synced to simulated Google Calendar database.",
        logs
      });
    }

    // Real API integration if credentials are set:
    const token = user.googleTokens?.accessToken;
    if (!token) {
      return res.status(400).json({ error: "Google Calendar is not connected. Please connect your Google account." });
    }

    // We make real POST requests to the Google Calendar endpoint for each event
    const logs = [];
    const fetch = (await import("node-fetch" as any)).default as any;
    
    for (const ev of events) {
      const startDateTime = `${ev.date}T${ev.startTime}:00`;
      const endDateTime = `${ev.date}T${ev.endTime}:00`;

      const gEventBody = {
        summary: ev.category === 'upskilling' ? `🌱 [UPSKILL] ${ev.title}` : ev.category === 'deadline' ? `🚨 [DEADLINE] ${ev.title}` : `[CORE] ${ev.title}`,
        description: ev.description,
        start: {
          dateTime: startDateTime,
          timeZone: "UTC"
        },
        end: {
          dateTime: endDateTime,
          timeZone: "UTC"
        }
      };

      try {
        const response = await fetch("https://www.googleapis.com/calendar/v3/calendars/primary/events", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${token}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify(gEventBody)
        });

        const data = await response.json();
        if (response.ok) {
          logs.push({
            status: "success",
            eventName: gEventBody.summary,
            apiEndpoint: "POST https://www.googleapis.com/calendar/v3/calendars/primary/events",
            apiResponseId: data.id,
            time: ev.date
          });
        } else {
          logs.push({
            status: "failed",
            eventName: gEventBody.summary,
            error: data.error?.message || "Google API request rejected."
          });
        }
      } catch (e: any) {
        logs.push({
          status: "error",
          eventName: gEventBody.summary,
          error: e.message || "Failed to contact Google API servers."
        });
      }
    }

    res.json({ success: true, isSimulated: false, logs });
  } catch (err: any) {
    res.status(500).json({ error: "Google synchronization failed." });
  }
});

// Push Sync endpoint for Outlook Calendar
app.post("/api/sync/outlook", authMiddleware, async (req: any, res) => {
  try {
    const { events } = req.body;
    if (!events || !Array.isArray(events)) {
      return res.status(400).json({ error: "No events provided to synchronize." });
    }

    const user = db.findUserById(req.user.id);
    if (!user) {
      return res.status(404).json({ error: "User not found." });
    }

    const clientId = process.env.OUTLOOK_CLIENT_ID;

    // If not configured, we do a real developer simulated response that maps the logs exactly
    if (!clientId) {
      const logs = events.map((ev, index) => {
        let prefix = "🌱 [UPSKILL]";
        if (ev.category === "deadline") prefix = "🚨 [DEADLINE]";
        if (ev.category === "core") prefix = "[CORE]";
        return {
          status: "success",
          eventName: `${prefix} ${ev.title}`,
          apiEndpoint: "POST https://graph.microsoft.com/v1.0/me/calendar/events",
          apiResponseId: `outlook_mock_id_${Math.random().toString(36).substr(2, 11)}`,
          time: `${ev.date} ${ev.startTime}`
        };
      });

      db.updateUserTokens(req.user.id, "outlook", { accessToken: "simulated_outlook_token_" + Date.now() });

      return res.json({
        success: true,
        isSimulated: true,
        message: "Developer Sandbox Mode: Events successfully synced to simulated Microsoft Outlook Graph database.",
        logs
      });
    }

    // Real API integration if credentials are set:
    const token = user.outlookTokens?.accessToken;
    if (!token) {
      return res.status(400).json({ error: "Outlook Calendar is not connected. Please connect your Microsoft account." });
    }

    const logs = [];
    const fetch = (await import("node-fetch" as any)).default as any;

    for (const ev of events) {
      const startDateTime = `${ev.date}T${ev.startTime}:00`;
      const endDateTime = `${ev.date}T${ev.endTime}:00`;

      const outlookEventBody = {
        subject: ev.category === 'upskilling' ? `🌱 [UPSKILL] ${ev.title}` : ev.category === 'deadline' ? `🚨 [DEADLINE] ${ev.title}` : `[CORE] ${ev.title}`,
        body: {
          contentType: "HTML",
          content: ev.description
        },
        start: {
          dateTime: startDateTime,
          timeZone: "UTC"
        },
        end: {
          dateTime: endDateTime,
          timeZone: "UTC"
        }
      };

      try {
        const response = await fetch("https://graph.microsoft.com/v1.0/me/calendar/events", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${token}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify(outlookEventBody)
        });

        const data = await response.json();
        if (response.ok) {
          logs.push({
            status: "success",
            eventName: outlookEventBody.subject,
            apiEndpoint: "POST https://graph.microsoft.com/v1.0/me/calendar/events",
            apiResponseId: data.id,
            time: ev.date
          });
        } else {
          logs.push({
            status: "failed",
            eventName: outlookEventBody.subject,
            error: data.error?.message || "Microsoft API request rejected."
          });
        }
      } catch (e: any) {
        logs.push({
          status: "error",
          eventName: outlookEventBody.subject,
          error: e.message || "Failed to contact Microsoft Graph servers."
        });
      }
    }

    res.json({ success: true, isSimulated: false, logs });
  } catch (err: any) {
    res.status(500).json({ error: "Outlook synchronization failed." });
  }
});

// Endpoint to disconnect accounts
app.post("/api/auth/disconnect", authMiddleware, (req: any, res) => {
  const { provider } = req.body;
  if (provider !== "google" && provider !== "outlook") {
    return res.status(400).json({ error: "Invalid provider." });
  }
  db.disconnectUserTokens(req.user.id, provider);
  res.json({ success: true });
});

// Endpoint to save connection tokens after callback
app.post("/api/auth/save-tokens", authMiddleware, (req: any, res) => {
  const { provider, token } = req.body;
  if (!provider || !token) {
    return res.status(400).json({ error: "Missing token info." });
  }
  db.updateUserTokens(req.user.id, provider, { accessToken: token });
  res.json({ success: true });
});


// Endpoint 3: Export to .ics
app.post("/api/export-ics", (req: express.Request, res: express.Response) => {
  try {
    const { events } = req.body;
    if (!events || !Array.isArray(events)) {
      return res.status(400).json({ error: "Invalid or missing events list." });
    }

    const icsString = generateIcsString(events);
    
    res.setHeader("Content-Type", "text/calendar");
    res.setHeader("Content-Disposition", "attachment; filename=upskillsync_calendar.ics");
    res.send(icsString);
  } catch (err: any) {
    console.error("Error exporting ICS file:", err);
    res.status(500).json({ error: "Failed to generate ICS file." });
  }
});

// Vite middleware configuration or static files serving
async function bootstrap() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`UpskillSync Server running on http://localhost:${PORT}`);
  });
}

bootstrap();

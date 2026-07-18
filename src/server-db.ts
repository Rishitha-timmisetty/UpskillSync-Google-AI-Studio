import fs from "fs";
import path from "path";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

const DB_PATH = path.join(process.cwd(), "db.json");

export interface OAuthTokens {
  accessToken: string;
  refreshToken?: string;
  expiryDate?: number; // timestamp in ms
}

export interface User {
  id: string;
  username: string;
  passwordHash: string;
  googleTokens?: OAuthTokens;
  outlookTokens?: OAuthTokens;
}

export interface CalendarEvent {
  id: string;
  title: string;
  category: "core" | "deadline" | "upskilling";
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  durationHours: number;
  color: "gray" | "red" | "green";
  description: string;
}

export interface SavedCalendar {
  id: string;
  userId: string;
  name: string;
  targetTrack: string;
  dailyHourBudget: number;
  startDate: string;
  events: CalendarEvent[];
  createdAt: string;
}

interface DatabaseSchema {
  users: User[];
  calendars: SavedCalendar[];
}

function initDb() {
  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify({ users: [], calendars: [] }, null, 2));
  }
}

function readDb(): DatabaseSchema {
  initDb();
  try {
    const data = fs.readFileSync(DB_PATH, "utf-8");
    return JSON.parse(data);
  } catch (err) {
    console.error("Error reading database file, resetting:", err);
    return { users: [], calendars: [] };
  }
}

function writeDb(data: DatabaseSchema) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
}

// Database Operations
export const db = {
  // User operations
  createUser: async (username: string, passwordPlain: string): Promise<User> => {
    const data = readDb();
    const existing = data.users.find(u => u.username.toLowerCase() === username.toLowerCase());
    if (existing) {
      throw new Error("Username already exists");
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(passwordPlain, salt);
    
    const newUser: User = {
      id: "usr_" + Math.random().toString(36).substr(2, 9),
      username,
      passwordHash
    };

    data.users.push(newUser);
    writeDb(data);
    return newUser;
  },

  findUserByUsername: (username: string): User | undefined => {
    const data = readDb();
    return data.users.find(u => u.username.toLowerCase() === username.toLowerCase());
  },

  findUserById: (id: string): User | undefined => {
    const data = readDb();
    return data.users.find(u => u.id === id);
  },

  updateUserTokens: (id: string, provider: "google" | "outlook", tokens: OAuthTokens) => {
    const data = readDb();
    const idx = data.users.findIndex(u => u.id === id);
    if (idx !== -1) {
      if (provider === "google") {
        data.users[idx].googleTokens = tokens;
      } else {
        data.users[idx].outlookTokens = tokens;
      }
      writeDb(data);
    }
  },

  disconnectUserTokens: (id: string, provider: "google" | "outlook") => {
    const data = readDb();
    const idx = data.users.findIndex(u => u.id === id);
    if (idx !== -1) {
      if (provider === "google") {
        delete data.users[idx].googleTokens;
      } else {
        delete data.users[idx].outlookTokens;
      }
      writeDb(data);
    }
  },

  // Calendar operations
  saveCalendar: (userId: string, name: string, targetTrack: string, dailyHourBudget: number, startDate: string, events: CalendarEvent[]): SavedCalendar => {
    const data = readDb();
    const newCalendar: SavedCalendar = {
      id: "cal_" + Math.random().toString(36).substr(2, 9),
      userId,
      name,
      targetTrack,
      dailyHourBudget,
      startDate,
      events,
      createdAt: new Date().toISOString()
    };
    data.calendars.push(newCalendar);
    writeDb(data);
    return newCalendar;
  },

  getUserCalendars: (userId: string): SavedCalendar[] => {
    const data = readDb();
    return data.calendars.filter(c => c.userId === userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  deleteCalendar: (userId: string, calendarId: string): boolean => {
    const data = readDb();
    const initialLen = data.calendars.length;
    data.calendars = data.calendars.filter(c => !(c.id === calendarId && c.userId === userId));
    writeDb(data);
    return data.calendars.length < initialLen;
  },

  getCalendarById: (userId: string, calendarId: string): SavedCalendar | undefined => {
    const data = readDb();
    return data.calendars.find(c => c.id === calendarId && c.userId === userId);
  }
};

// JWT Helper Functions
const JWT_SECRET = process.env.JWT_SECRET || "super-secret-jwt-key-replace-in-production";

export function generateToken(user: User): string {
  return jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: "7d" });
}

export function verifyToken(token: string): { id: string; username: string } | null {
  try {
    return jwt.verify(token, JWT_SECRET) as { id: string; username: string };
  } catch (err) {
    return null;
  }
}

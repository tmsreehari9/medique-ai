import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { db } from "../../../lib/db";
import { User, Appt } from "../../../models";

const SLOTS = ["09:00","09:30","10:00","10:30","11:00","11:30","14:00","14:30"];
const key = () => {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 32) throw new Error("JWT_SECRET missing");
  return new TextEncoder().encode(s);
};
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

async function session(): Promise<any> {
  const t = (await cookies()).get("s")?.value;
  try { return t ? (await jwtVerify(t, key())).payload : null; } catch { return null; }
}
async function signIn(id: string, role: string, name: string) {
  const t = await new SignJWT({ id, role, name }).setProtectedHeader({ alg: "HS256" }).setExpirationTime("8h").sign(key());
  (await cookies()).set("s", t, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/" });
  return NextResponse.json({ ok: true });
}

export async function GET() {
  await db();
  const me = await session();
  const doctors = await User.find({ role: "doctor" }, "name department minutes").lean();
  let appts: any[] = [];
  if (me) {
    const filter = me.role === "patient" ? { patient: me.id } : me.role === "doctor" ? { doctor: me.id, date: today() } : {};
    appts = await Appt.find(filter).sort({ date: 1, token: 1 }).populate("doctor", "name minutes").populate("patient", "name").lean();
    if (me.role === "patient") for (const a of appts) {
      if (a.status === "waiting") {
        const ahead = await Appt.countDocuments({ doctor: a.doctor._id, date: a.date, token: { $lt: a.token }, status: { $in: ["waiting", "serving"] } });
        a.wait = ahead * a.doctor.minutes;
      }
    }
  }
  return NextResponse.json({ me, doctors, appts, slots: SLOTS, today: today() });
}

export async function POST(req: NextRequest) {
  const action = req.nextUrl.pathname.split("/").pop();
  const b = await req.json().catch(() => ({}));
  const s = (k: string) => String(b[k] ?? "").trim();
  await db();

  if (action === "register" || action === "login") {
    const login = s("login").toLowerCase(), pw = s("password");
    if (action === "login" && login === "admin") {
      return process.env.ADMIN_PASSWORD && pw === process.env.ADMIN_PASSWORD ? signIn("admin", "admin", "Admin") : bad("Wrong login or password", 401);
    }
    if (action === "login") {
      const u = await User.findOne({ login });
      return u && await bcrypt.compare(pw, u.hash) ? signIn(String(u._id), u.role, u.name) : bad("Wrong login or password", 401);
    }
    if (!s("name") || !/^(\S+@\S+\.\S+|\d{10})$/.test(login) || pw.length < 8) return bad("Enter name, email or 10-digit phone, and 8+ character password");
    if (await User.exists({ login })) return bad("Account already exists");
    const u = await User.create({ name: s("name"), login, hash: await bcrypt.hash(pw, 10), role: "patient" });
    return signIn(String(u._id), "patient", u.name);
  }
  if (action === "logout") { (await cookies()).delete("s"); return NextResponse.json({ ok: true }); }

  const me = await session();
  if (!me) return bad("Please log in", 401);

  if (action === "doctor" && me.role === "admin") {
    const login = s("login").toLowerCase(), minutes = Number(b.minutes);
    if (!s("name") || !s("department") || !login || login === "admin" || !(minutes > 0) || s("password").length < 8) return bad("Fill all fields (password 8+ characters)");
    if (await User.exists({ login })) return bad("That doctor ID is taken");
    await User.create({ name: s("name"), department: s("department"), minutes, login, hash: await bcrypt.hash(s("password"), 10), role: "doctor" });
  } else if (action === "password" && me.role === "doctor") {
    const u = await User.findById(me.id);
    if (!await bcrypt.compare(s("current"), u.hash) || s("password").length < 8) return bad("Check current password; new one needs 8+ characters");
    u.hash = await bcrypt.hash(s("password"), 10); await u.save();
  } else if (action === "book" && me.role === "patient") {
    const doctor = s("doctor"), date = s("date"), slot = s("slot");
    if (!/^[a-f\d]{24}$/.test(doctor) || !/^\d{4}-\d\d-\d\d$/.test(date) || date < today() || !SLOTS.includes(slot) || !await User.exists({ _id: doctor, role: "doctor" })) return bad("Choose a doctor, date and time");
    const last = await Appt.findOne({ doctor, date }).sort({ token: -1 });
    try { await Appt.create({ doctor, date, slot, patient: me.id, token: (last?.token || 0) + 1 }); }
    catch (e: any) { if (e.code === 11000) return bad("Slot just taken, pick another", 409); throw e; }
  } else if (action === "status") {
    const status = s("status"), id = s("id");
    if (!/^[a-f\d]{24}$/.test(id)) return bad("Unknown appointment");
    const allowed = me.role === "patient" ? ["cancelled"] : me.role === "doctor" ? ["serving", "completed", "skipped", "waiting"] : [];
    if (!allowed.includes(status)) return bad("Not allowed", 403);
    const own: any = me.role === "patient" ? { patient: me.id, status: "waiting" } : { doctor: me.id };
    if (status === "serving" && await Appt.exists({ doctor: me.id, date: today(), status: "serving" })) return bad("Complete the current patient first");
    await Appt.updateOne({ _id: id, ...own, active: true }, { status, active: status !== "cancelled" });
  } else return bad("Not allowed", 403);
  return NextResponse.json({ ok: true });
}

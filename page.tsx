"use client";
import { useEffect, useState } from "react";

export default function Home() {
  const [d, setD] = useState<any>(null);
  const [msg, setMsg] = useState("");
  const [signup, setSignup] = useState(false);

  const load = async () => {
    const r = await fetch("/api/data", { cache: "no-store" });
    r.ok ? setD(await r.json()) : setMsg("Cannot reach the database. Check the Vercel environment variables.");
  };
  useEffect(() => { load(); const t = setInterval(load, 15000); return () => clearInterval(t); }, []);

  const post = async (action: string, body: any = {}) => {
    const r = await fetch("/api/" + action, { method: "POST", body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({ error: "Server error" }));
    setMsg(j.error || "Done");
    await load();
  };
  const form = (action: string, fields: string[][], label: string, extra?: any) => (
    <form key={action} onSubmit={e => { e.preventDefault(); post(action, Object.fromEntries(new FormData(e.currentTarget))); }}>
      {extra}
      {fields.map(([n, p, t]) => <input key={n} name={n} placeholder={p} aria-label={p} type={t || "text"} required />)}
      <button>{label}</button>
    </form>
  );

  if (!d) return <main>{msg || "Loading..."}</main>;
  const { me, doctors, appts, slots, today } = d;
  const set = (id: string, status: string) => post("status", { id, status });

  return <>
    <header><b>✚ MediQueue Hospital</b>{me && <button onClick={() => post("logout")}>Sign out {me.name}</button>}</header>
    {!me && <div className="hero"><h1>Care without the long wait</h1><p>Book a doctor, get your token and follow the queue online.</p></div>}
    <main>
      <p role="status">{msg}</p>
      {!me && <div className="grid">
        <section className="card">
          <h2>{signup ? "New patient" : "Log in"}</h2>
          {signup
            ? form("register", [["name","Full name"],["login","Email or phone"],["password","Password (8+)","password"]], "Create profile")
            : form("login", [["login","Email, phone or staff ID"],["password","Password","password"]], "Log in")}
          <button onClick={() => setSignup(!signup)}>{signup ? "I have an account" : "New patient"}</button>
        </section>
        <section className="card"><h2>Our doctors</h2>
          {doctors.map((x: any) => <div className="row" key={x._id}>{x.name}, {x.department}</div>)}
          {!doctors.length && <p>Doctors will appear here soon.</p>}
        </section>
      </div>}

      {me?.role === "patient" && <section className="card"><h2>Book an appointment</h2>
        {form("book", [["date","Date","date"]], "Book", <>
          <select name="doctor" aria-label="Service and doctor">{doctors.map((x: any) => <option key={x._id} value={x._id}>{x.department}: {x.name}</option>)}</select>
          <select name="slot" aria-label="Time">{slots.map((x: string) => <option key={x}>{x}</option>)}</select>
        </>)}
      </section>}

      {me?.role === "admin" && <section className="card"><h2>Add a doctor</h2>
        {form("doctor", [["name","Doctor name"],["department","Department"],["minutes","Minutes per patient","number"],["login","Doctor ID"],["password","Initial password","password"]], "Add doctor")}
      </section>}

      {me && <section className="card"><h2>{me.role === "doctor" ? "Today’s queue" : "Appointments"}</h2>
        {appts.map((a: any) => <div className="row" key={a._id}>
          <b>Token {a.token}</b> · {a.date} {a.slot} · {me.role === "patient" ? a.doctor?.name : a.patient?.name} · {a.status}
          {a.wait != null && a.date === today && <> · about {a.wait} min (estimate)</>}
          <div>
            {me.role === "patient" && a.status === "waiting" && <button onClick={() => set(a._id, "cancelled")}>Cancel</button>}
            {me.role === "doctor" && a.status === "waiting" && <><button onClick={() => set(a._id, "serving")}>Start</button><button onClick={() => set(a._id, "skipped")}>Skip</button></>}
            {me.role === "doctor" && a.status === "serving" && <button onClick={() => set(a._id, "completed")}>Complete</button>}
            {me.role === "doctor" && a.status === "skipped" && <button onClick={() => set(a._id, "waiting")}>Recall</button>}
          </div>
        </div>)}
        {!appts.length && <p>No appointments yet.</p>}
      </section>}

      {me?.role === "doctor" && <section className="card"><h2>Change password</h2>
        {form("password", [["current","Current password","password"],["password","New password (8+)","password"]], "Update")}
      </section>}
    </main>
    <footer>For emergencies, contact the hospital directly.</footer>
  </>;
}

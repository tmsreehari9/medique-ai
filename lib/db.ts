import mongoose from "mongoose";
const g = global as any;
export async function db() {
  g.conn ??= mongoose.connect(process.env.MONGODB_URI!).catch(e => { g.conn = null; throw e; });
  await g.conn;
}

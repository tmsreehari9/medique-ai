import { Schema, model, models } from "mongoose";
const user = new Schema({
  name: { type: String, required: true }, login: { type: String, required: true, unique: true },
  hash: { type: String, required: true }, role: { type: String, enum: ["patient", "doctor"] },
  department: String, minutes: Number,
});
const appt = new Schema({
  doctor: { type: Schema.Types.ObjectId, ref: "User" }, patient: { type: Schema.Types.ObjectId, ref: "User" },
  date: String, slot: String, token: Number, status: { type: String, default: "waiting" }, active: { type: Boolean, default: true },
});
appt.index({ doctor: 1, date: 1, slot: 1 }, { unique: true, partialFilterExpression: { active: true } });
appt.index({ doctor: 1, date: 1, token: 1 }, { unique: true });
export const User: any = models.User || model("User", user);
export const Appt: any = models.Appt || model("Appt", appt);

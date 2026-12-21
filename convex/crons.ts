import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();
// 9:30 am in India: a gentle reminder for families who want one.
crons.daily("reminders", { hourUTC: 4, minuteUTC: 0 }, internal.reminders.run, {});
export default crons;

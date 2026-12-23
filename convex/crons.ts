import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();
crons.cron("Deliver local 8 AM briefs", "* * * * *", internal.briefs.due);
export default crons;

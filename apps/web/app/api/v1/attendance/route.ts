import { AttendanceInput } from "@site/shared";
import { route, body, noMoney } from "@/lib/api";
import { markAttendance } from "@/lib/site";

export const POST = route("attendance.mark", async (user, req) => {
  const row = await markAttendance(user, await body(req, AttendanceInput));
  return row ? noMoney(user, row, ["wage"]) : { removed: true };
});

import "server-only";
import { getDocument } from "@/lib/content/store";

export type Automation =
  | "donorWelcome"
  | "donationThanks"
  | "donationFailed"
  | "monthlyReminder"
  | "campaignAnnouncement"
  | "givingNudge"
  | "volunteerReceived"
  | "volunteerApproved"
  | "eventRegistration"
  | "teamGiftNotice";

/** Whether an automatic email is switched on (Admin → Communication → Automations). */
export async function automationOn(key: Automation) {
  const doc = (await getDocument("automations")) as Record<string, unknown>;
  return doc[key] !== false;
}

export async function teamNotifyEmail() {
  const doc = (await getDocument("automations")) as Record<string, unknown>;
  return (typeof doc.teamNotifyEmail === "string" && doc.teamNotifyEmail) || process.env.GIFT_NOTIFY_EMAIL || "";
}

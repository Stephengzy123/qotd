import { resolveWebhooks } from "@/lib/webhook-destinations";
import { parsePacificDateTime, type SendScheduleMode } from "@/lib/qotd";

export async function readDeliverySettings(form: FormData) {
  const destination = String(form.get("destination") || "discord");
  if (destination !== "discord" && destination !== "live") throw new Error("Choose Discord + /live or /live only under Send to.");
  const removePings = form.get("removePings") === "on";
  const webhookIds = [...new Set(form.getAll("webhookIds").map(String))];
  if (destination === "discord") await resolveWebhooks(webhookIds);
  if (webhookIds.length > 10 || webhookIds.some(id => id !== "primary" && !/^[0-9a-f-]{36}$/i.test(id))) throw new Error("Select up to 10 Discord channels from the destination list.");
  return { destination, removePings, webhookIds };
}

export function readSendScheduleSettings(form: FormData) {
  const mode = String(form.get("sendScheduleMode") || "auto") as SendScheduleMode;
  if (mode !== "auto" && mode !== "disabled" && mode !== "exact") throw new Error("Choose when this announcement should send under Automatic send.");
  if (mode !== "exact") return { mode, sendAt: null as Date | null };
  const sendAt = parsePacificDateTime(String(form.get("sendAt") || ""));
  if (!sendAt) throw new Error("Enter a date and time for the send. Use Pacific time. If the clocks jump forward on that date, choose a time outside the skipped hour.");
  if (sendAt.getTime() <= Date.now()) throw new Error("That send time has already passed. Choose a later date and time in Pacific time.");
  return { mode, sendAt };
}

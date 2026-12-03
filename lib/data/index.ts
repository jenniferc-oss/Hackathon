import "server-only";
import { cache } from "react";
import { listAll } from "../airtable/client";
import * as M from "../airtable/map";
import { MODIFIED, type TableKey } from "../airtable/schema";
import type { AirtableRecord } from "../airtable/map";
import { DEFAULT_SETTINGS, type Dataset } from "../domain/types";
import { SAMPLE } from "./sample";

export type Source = "sample" | "airtable";

export function dataSource(): Source {
  return process.env.DATA_SOURCE === "airtable" ? "airtable" : "sample";
}

/** Writes only when reading live Airtable AND the operator has opted in. */
export function writesEnabled(): boolean {
  return dataSource() === "airtable" && process.env.AIRTABLE_WRITES === "1";
}

async function fromAirtable(): Promise<Dataset> {
  // Record id → Airtable's "Last modified" time, so the browser can tell whose edit is newer.
  const modified: Record<string, string> = {};
  const get = async (t: TableKey): Promise<AirtableRecord[]> => {
    const rs = await listAll(t);
    const f = MODIFIED[t];
    if (f) for (const r of rs) if (typeof r.fields[f] === "string") modified[r.id] = r.fields[f] as string;
    return rs;
  };
  // Sequential on purpose: the client throttles to Airtable's 5 req/s limit anyway.
  const conferences = (await get("conferences")).map(M.toConference);
  const tasks = (await get("tasks")).map(M.toTask);
  const leads = (await get("leads")).map(M.toLead);
  const contacts = (await get("network")).map(M.toContact);
  const devices = (await get("devices")).map(M.toDevice);
  const shipments = (await get("shipments")).map(M.toShipment);
  const printOrders = (await get("printOrders")).map(M.toPrintOrder);
  const bookings = (await get("bookings")).map(M.toBooking);
  const clearances = (await get("clearances")).map(M.toClearance);
  const claims = (await get("claims")).map(M.toClaim);
  const literature = (await get("literature")).map(M.toLiterature);
  const promoSends = (await get("promoSends")).map(M.toPromoSend);
  const social = (await get("social")).map(M.toSocialPost);
  const orders = (await get("orders")).map(M.toOrder);
  const expenses = (await get("expenses")).map(M.toExpense);
  const consents = (await get("consents")).map(M.toConsent);
  const settingsRow = (await get("settings"))[0];
  const settings = M.toSettings(settingsRow);
  return { expenses, consents, conferences, tasks, leads, contacts, devices, shipments, printOrders, bookings, clearances, claims, literature, promoSends, social, orders, settings, settingsId: settingsRow?.id, modified };
}

/** The whole dataset for one request. Conferences come back sorted by start date. */
export const getDataset = cache(async (): Promise<Dataset> => {
  const d = dataSource() === "airtable" ? await fromAirtable() : SAMPLE;
  return { ...d, conferences: [...d.conferences].sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0)) };
});

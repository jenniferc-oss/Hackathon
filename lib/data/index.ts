import "server-only";
import { cache } from "react";
import { listAll } from "../airtable/client";
import * as M from "../airtable/map";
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
  // Sequential on purpose: the client throttles to Airtable's 5 req/s limit anyway.
  const conferences = (await listAll("conferences")).map(M.toConference);
  const tasks = (await listAll("tasks")).map(M.toTask);
  const leads = (await listAll("leads")).map(M.toLead);
  const contacts = (await listAll("network")).map(M.toContact);
  const devices = (await listAll("devices")).map(M.toDevice);
  const shipments = (await listAll("shipments")).map(M.toShipment);
  const printOrders = (await listAll("printOrders")).map(M.toPrintOrder);
  const bookings = (await listAll("bookings")).map(M.toBooking);
  const clearances = (await listAll("clearances")).map(M.toClearance);
  const claims = (await listAll("claims")).map(M.toClaim);
  const literature = (await listAll("literature")).map(M.toLiterature);
  const promoSends = (await listAll("promoSends")).map(M.toPromoSend);
  const social = (await listAll("social")).map(M.toSocialPost);
  const orders = (await listAll("orders")).map(M.toOrder);
  // No expense, consent, country or sale columns in the base yet: costs come from the event record.
  return { expenses: [], consents: [], conferences, tasks, leads, contacts, devices, shipments, printOrders, bookings, clearances, claims, literature, promoSends, social, orders, settings: DEFAULT_SETTINGS };
}

/** The whole dataset for one request. Conferences come back sorted by start date. */
export const getDataset = cache(async (): Promise<Dataset> => {
  const d = dataSource() === "airtable" ? await fromAirtable() : SAMPLE;
  return { ...d, conferences: [...d.conferences].sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0)) };
});

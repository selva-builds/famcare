/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as crons from "../crons.js";
import type * as details from "../details.js";
import type * as families from "../families.js";
import type * as http from "../http.js";
import type * as inviteForm from "../inviteForm.js";
import type * as photos from "../photos.js";
import type * as reminders from "../reminders.js";
import type * as secrets from "../secrets.js";
import type * as telegram from "../telegram.js";
import type * as telegramFormat from "../telegramFormat.js";
import type * as waitlist from "../waitlist.js";
import type * as whatsapp from "../whatsapp.js";
import type * as whatsappFormat from "../whatsappFormat.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  crons: typeof crons;
  details: typeof details;
  families: typeof families;
  http: typeof http;
  inviteForm: typeof inviteForm;
  photos: typeof photos;
  reminders: typeof reminders;
  secrets: typeof secrets;
  telegram: typeof telegram;
  telegramFormat: typeof telegramFormat;
  waitlist: typeof waitlist;
  whatsapp: typeof whatsapp;
  whatsappFormat: typeof whatsappFormat;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};

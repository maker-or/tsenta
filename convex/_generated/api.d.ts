/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as agent from "../agent.js";
import type * as applications from "../applications.js";
import type * as approvals from "../approvals.js";
import type * as auth from "../auth.js";
import type * as briefAgent from "../briefAgent.js";
import type * as briefs from "../briefs.js";
import type * as chats from "../chats.js";
import type * as crons from "../crons.js";
import type * as dashboard from "../dashboard.js";
import type * as http from "../http.js";
import type * as lib_brief from "../lib/brief.js";
import type * as lib_crypto from "../lib/crypto.js";
import type * as lib_emails from "../lib/emails.js";
import type * as lib_employerForm from "../lib/employerForm.js";
import type * as lib_errors from "../lib/errors.js";
import type * as lib_jobs from "../lib/jobs.js";
import type * as lib_mail from "../lib/mail.js";
import type * as lib_parse from "../lib/parse.js";
import type * as lib_posthogAi from "../lib/posthogAi.js";
import type * as lib_profileQuestions from "../lib/profileQuestions.js";
import type * as lib_reading from "../lib/reading.js";
import type * as lib_resume from "../lib/resume.js";
import type * as lib_resumeDiff from "../lib/resumeDiff.js";
import type * as lib_sandbox_access from "../lib/sandbox/access.js";
import type * as lib_sandbox_data from "../lib/sandbox/data.js";
import type * as lib_sandbox_network from "../lib/sandbox/network.js";
import type * as lib_sandbox_tools from "../lib/sandbox/tools.js";
import type * as lib_tsenta from "../lib/tsenta.js";
import type * as passes from "../passes.js";
import type * as sandbox from "../sandbox.js";
import type * as store from "../store.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  agent: typeof agent;
  applications: typeof applications;
  approvals: typeof approvals;
  auth: typeof auth;
  briefAgent: typeof briefAgent;
  briefs: typeof briefs;
  chats: typeof chats;
  crons: typeof crons;
  dashboard: typeof dashboard;
  http: typeof http;
  "lib/brief": typeof lib_brief;
  "lib/crypto": typeof lib_crypto;
  "lib/emails": typeof lib_emails;
  "lib/employerForm": typeof lib_employerForm;
  "lib/errors": typeof lib_errors;
  "lib/jobs": typeof lib_jobs;
  "lib/mail": typeof lib_mail;
  "lib/parse": typeof lib_parse;
  "lib/posthogAi": typeof lib_posthogAi;
  "lib/profileQuestions": typeof lib_profileQuestions;
  "lib/reading": typeof lib_reading;
  "lib/resume": typeof lib_resume;
  "lib/resumeDiff": typeof lib_resumeDiff;
  "lib/sandbox/access": typeof lib_sandbox_access;
  "lib/sandbox/data": typeof lib_sandbox_data;
  "lib/sandbox/network": typeof lib_sandbox_network;
  "lib/sandbox/tools": typeof lib_sandbox_tools;
  "lib/tsenta": typeof lib_tsenta;
  passes: typeof passes;
  sandbox: typeof sandbox;
  store: typeof store;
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

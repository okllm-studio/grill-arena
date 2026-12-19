// What the Remote access switch of the Facilitator page shows, from the Remote access state of /api/info.
// Shared by the browser (imported by app.js) and the tests: no DOM here.

import { t } from "./i18n.js";

/** Reasons of a failed opening and warnings that have their own sentence; any other code gets a generic one. */
const REASONS = ["download-failed", "timeout", "exited", "unavailable"];
const WARNINGS = ["dropped"];

/**
 * @param {{state: "closed" | "opening" | "open" | "external", publicAddress?: string, reason?: string, warning?: string}} remoteAccess
 * @param {string} [language] interface language of the page
 * @returns {{on: boolean, disabled: boolean, label: string, notice: string | null}}
 *   `on`: Remote access is open (or external); `disabled`: the Facilitator cannot use the switch;
 *   `notice`: the reason of the last failed opening or the warning of the last drop, in one sentence.
 */
export function remoteAccessSwitch(remoteAccess, language) {
  const state = remoteAccess?.state ?? "closed";
  const { reason, warning } = remoteAccess ?? {};
  let notice = null;
  if (reason) notice = t(`remoteAccess.reason.${REASONS.includes(reason) ? reason : "other"}`, {}, language);
  else if (warning) notice = t(`remoteAccess.warning.${WARNINGS.includes(warning) ? warning : "other"}`, {}, language);
  return {
    on: state === "open" || state === "external",
    disabled: state === "opening" || state === "external",
    label: t(`remoteAccess.state.${state}`, {}, language),
    notice,
  };
}

/** Refusals of the Remote access routes that have their own sentence; any other status gets a generic one. */
const REFUSALS = { 409: "notify.remoteAccessBusy", 503: "notify.serverStopping" };

/**
 * The message shown when the Facilitator's Remote access action is refused, in the page's language:
 * the server's own text (in English) is never shown.
 * @param {number} status HTTP status of the refusal
 * @param {string} [language] interface language of the page
 * @returns {string | null} null for a failed opening (502), whose reason shows under the switch
 */
export function remoteAccessRefusal(status, language) {
  if (status === 502) return null;
  return t(REFUSALS[status] ?? "notify.remoteAccessRefused", {}, language);
}

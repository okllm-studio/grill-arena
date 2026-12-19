import { test } from "node:test";
import assert from "node:assert/strict";
import { remoteAccessSwitch, remoteAccessRefusal } from "../public/remote-access.js";
import { t } from "../public/i18n.js";

test("closed Remote access: the switch is off and can be turned on, with nothing under it", () => {
  assert.deepEqual(remoteAccessSwitch({ state: "closed" }, "en"), {
    on: false,
    disabled: false,
    label: "Remote access closed",
    notice: null,
  });
});

test("opening Remote access: the switch says so and cannot be clicked", () => {
  const view = remoteAccessSwitch({ state: "opening" }, "en");
  assert.equal(view.label, "Opening remote access…");
  assert.equal(view.disabled, true);
});

test("open Remote access: the switch is on and can be turned off", () => {
  const view = remoteAccessSwitch({ state: "open", publicAddress: "https://a.trycloudflare.com" }, "en");
  assert.deepEqual([view.on, view.disabled, view.label], [true, false, "Remote access open"]);
});

test("external Public address: the switch is on, disabled and marked external", () => {
  const view = remoteAccessSwitch({ state: "external", publicAddress: "https://grill.example.org" }, "fr");
  assert.deepEqual([view.on, view.disabled, view.label], [true, true, "Adresse externe"]);
});

test("a failed opening shows its reason in one sentence, in the page's language", () => {
  assert.equal(
    remoteAccessSwitch({ state: "closed", reason: "exited" }, "en").notice,
    "Remote access could not open: no Internet connection, or the network blocks Cloudflare.",
  );
  assert.match(remoteAccessSwitch({ state: "closed", reason: "timeout" }, "fr").notice, /trop de temps/);
});

test("every known reason has its own sentence, different from the generic one, in both languages", () => {
  for (const language of ["en", "fr"]) {
    const generic = remoteAccessSwitch({ state: "closed", reason: "something-new" }, language).notice;
    const sentences = ["download-failed", "timeout", "exited", "unavailable"].map(
      (reason) => remoteAccessSwitch({ state: "closed", reason }, language).notice,
    );
    assert.equal(new Set([generic, ...sentences]).size, 5, language);
    for (const sentence of sentences) assert.doesNotMatch(sentence, /^remoteAccess\./);
  }
});

test("an unknown reason or warning gets a generic sentence, never the raw code", () => {
  assert.equal(
    remoteAccessSwitch({ state: "closed", reason: "Remote access is not available yet" }, "en").notice,
    t("remoteAccess.reason.other", {}, "en"),
  );
  assert.equal(
    remoteAccessSwitch({ state: "closed", warning: "Remote access dropped" }, "en").notice,
    t("remoteAccess.warning.other", {}, "en"),
  );
});

test("a drop shows a warning that remote Players are cut off", () => {
  assert.equal(
    remoteAccessSwitch({ state: "closed", warning: "dropped" }, "en").notice,
    "Remote access dropped: Players at a distance are disconnected. Turn it on again to get a new address.",
  );
});

test("a refused Remote access action is told in the page's language, never with the server's English text", () => {
  assert.equal(remoteAccessRefusal(409, "en"), "Remote access is changing state: its current state is shown again.");
  assert.equal(remoteAccessRefusal(503, "fr"), "Le serveur s’arrête : l’accès à distance n’est plus disponible.");
  assert.equal(remoteAccessRefusal(500, "en"), "Remote access: action refused");
  for (const language of ["en", "fr"]) {
    const texts = [409, 503, 500].map((status) => remoteAccessRefusal(status, language));
    assert.equal(new Set(texts).size, 3, language);
  }
});

test("a failed opening (502) gives no refusal message: its reason shows under the switch", () => {
  assert.equal(remoteAccessRefusal(502, "en"), null);
});

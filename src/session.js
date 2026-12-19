// Session: in-memory state of a multiplayer grilling (Players, Steps, Votes, Comments).
import { randomUUID } from "node:crypto";
import { t, plural, DEFAULT_LANGUAGE, catalogues } from "../public/i18n.js";
import { decide, gains, consensusLevel, stepConsensus, DEFAULT_SCALE } from "./arbitration.js";

/** Request refused by a rule of the Session; `httpStatus` is the HTTP code to return. */
export class Refusal extends Error {
  constructor(httpStatus, message, details = {}) {
    super(message);
    this.httpStatus = httpStatus;
    this.details = details;
  }
}

const isSupportedLanguage = (language) => typeof language === "string" && Object.hasOwn(catalogues, language);

export class Session {
  constructor({ title, prompt = "", scale = DEFAULT_SCALE, startedAt = Date.now(), language }) {
    this.id = randomUUID();
    this.startedAt = startedAt;
    this.scale = scale;
    this.title = title;
    this.prompt = prompt;
    this.players = [];
    this.steps = [];
    this.ended = false;
    /** The Facilitator published the statistics before the end of the Session. */
    this.statisticsPublished = false;
    /** The distribution of Votes is shown before closing, once half of the Players have voted. */
    this.liveDistribution = false;
    /** Ids of the Players the Facilitator appointed to open and close Steps in their place. */
    this.coFacilitators = [];
    /** Interface language of the Session, never locked; an unsupported initial value falls back to the default language. */
    this.language = isSupportedLanguage(language) ? language : DEFAULT_LANGUAGE;
  }

  /** `resume`: a nickname already taken returns its Player instead of being refused. Returns `{player, created}`. */
  join(nickname, { resume = false } = {}) {
    nickname = String(nickname ?? "").trim();
    if (!nickname) throw new Refusal(400, "Empty nickname");
    const existing = this.players.find((p) => p.nickname.toLowerCase() === nickname.toLowerCase());
    if (existing) {
      if (!resume) throw new Refusal(409, `Nickname "${nickname}" already taken`);
      return { player: existing, created: false };
    }
    if (this.ended) throw new Refusal(409, "Session ended");
    const player = { id: randomUUID(), nickname };
    this.players.push(player);
    return { player, created: true };
  }

  /** The initial prompt can be edited until the first Step is opened. */
  get promptLocked() {
    return this.steps.length > 0 && this.steps[0].state !== "pending";
  }

  /** Sets whether the live distribution is shown; frozen when Step 1 is opened. */
  configure({ liveDistribution }) {
    if (this.promptLocked) throw new Refusal(409, "Setting locked: Step 1 is open");
    this.liveDistribution = liveDistribution === true;
  }

  /** Changes the interface language; unlike the other settings, it is never locked. */
  setLanguage(language) {
    if (!isSupportedLanguage(language)) throw new Refusal(400, "Unsupported language");
    this.language = language;
  }

  /** Replaces the initial prompt, shown to Players until it is locked. */
  setPrompt(prompt) {
    if (this.promptLocked) throw new Refusal(409, "Prompt locked: Step 1 is open");
    this.prompt = String(prompt ?? "");
  }

  publish({ number, settled, remaining, questions }) {
    if (this.ended) throw new Refusal(409, "Session ended");
    if (this.currentStep && this.currentStep.state !== "closed") throw new Refusal(409, "The previous Step is not closed");
    for (const [field, value] of Object.entries({ number, settled, remaining })) {
      if (!Number.isInteger(value) || value < 0) throw new Refusal(400, `${field} must be a non-negative integer`);
    }
    validateQuestions(questions);
    this.validateReasks(questions);
    const step = {
      id: randomUUID(),
      number,
      settled,
      remaining,
      questions: numberQuestions(questions, this.steps),
      state: "pending",
      // questionId → playerId → optionId / text
      votes: Object.fromEntries(questions.map((q) => [q.id, {}])),
      // questionId → playerId → true (explicit Abstentions, distinct from a Vote and from no answer)
      abstentions: Object.fromEntries(questions.map((q) => [q.id, {}])),
      comments: Object.fromEntries(questions.map((q) => [q.id, {}])),
    };
    this.steps.push(step);
    return step;
  }

  /**
   * A re-asked Question names a Question to re-ask from a closed Step, not yet re-asked;
   * ids are unique across the whole Session.
   */
  validateReasks(questions) {
    const existing = this.steps.flatMap((s) => s.questions);
    const reasked = new Set(existing.map((q) => q.reaskOf).filter(Boolean));
    for (const q of questions) {
      if (existing.some((e) => e.id === q.id)) throw new Refusal(400, `Question ${q.id}: id already used in the Session`);
      if (q.reaskOf === undefined) continue;
      const reaskable = this.steps.some(
        (s) => s.state === "closed" && s.questions.some((e) => e.id === q.reaskOf && s.outcomes[e.id].status === "to_reask"),
      );
      if (!reaskable) throw new Refusal(400, `Question ${q.id}: ${q.reaskOf} is not a question to re-ask`);
      if (reasked.has(q.reaskOf)) throw new Refusal(400, `Question ${q.id}: ${q.reaskOf} is already re-asked`);
      reasked.add(q.reaskOf);
    }
  }

  /**
   * Sets, changes or removes a Player's Vote and/or Comment.
   * `abstain: true` = Abstention (replaces a Vote); `option` = Vote (replaces an Abstention);
   * `comment: ""` = erased; absent field = unchanged. There is no way back to "no answer".
   */
  answer(stepId, questionId, playerId, { option, abstain, comment }) {
    const step = this.step(stepId);
    if (step.state === "pending") throw new Refusal(409, "Step not open yet");
    if (step.state === "closed") throw new Refusal(409, "Step closed");
    const question = step.questions.find((q) => q.id === questionId);
    if (!question) throw new Refusal(404, "Unknown question");
    this.player(playerId);
    if (option === null) throw new Refusal(400, "A null option is not an answer: send abstain: true to abstain");
    if (abstain !== undefined && abstain !== true) throw new Refusal(400, "abstain must be true");
    if (option === undefined && abstain === undefined && comment === undefined) {
      throw new Refusal(400, "Nothing to record: send an option, abstain: true or a comment");
    }
    if (option !== undefined && abstain === true) throw new Refusal(400, "Choose an option or abstain, not both");
    if (option !== undefined && !question.options.some((o) => o.id === option)) {
      throw new Refusal(400, "Unknown option");
    }
    const abstentions = ((step.abstentions ??= {})[questionId] ??= {});
    if (option !== undefined) {
      step.votes[questionId][playerId] = option;
      delete abstentions[playerId];
    } else if (abstain === true) {
      delete step.votes[questionId][playerId];
      abstentions[playerId] = true;
    }
    if (comment !== undefined) {
      if (comment === "") delete step.comments[questionId][playerId];
      else step.comments[questionId][playerId] = comment;
    }
  }

  /** Opens the vote of a published Step: the only transition from "pending" to "open". */
  open(stepId) {
    const step = this.step(stepId);
    if (step.state !== "pending") throw new Refusal(409, "Step already open or closed");
    step.state = "open";
    // Players present at the Opening: only they can be penalised for a Non-answer on this Step.
    step.present = this.players.map((p) => p.id);
  }

  /**
   * Closes a Step with the Facilitator's decisions.
   * @param {{tiebreaks?: Record<string, string>, toReask?: string[]}} decisions
   */
  close(stepId, { tiebreaks = {}, toReask = [] } = {}) {
    const step = this.step(stepId);
    if (step.state !== "open") throw new Refusal(409, "Step not open");
    if (!Array.isArray(toReask)) throw new Refusal(400, "toReask must be a list of question ids");
    if (tiebreaks === null || typeof tiebreaks !== "object" || Array.isArray(tiebreaks)) {
      throw new Refusal(400, "tiebreaks must map question ids to option ids");
    }
    const alreadyReasked = step.questions.find((q) => q.reaskOf && toReask.includes(q.id));
    if (alreadyReasked) throw new Refusal(409, `Question ${alreadyReasked.id} already re-asked once: a question is re-asked only once`);
    const outcomes = Object.fromEntries(
      step.questions.map((q) => [
        q.id,
        decide(q, step.votes[q.id], {
          tiebreak: tiebreaks[q.id],
          toReask: toReask.includes(q.id),
          alreadyReasked: Boolean(q.reaskOf),
        }),
      ]),
    );
    const tied = Object.entries(outcomes)
      .filter(([, outcome]) => outcome.status === "tie")
      .map(([question, outcome]) => ({ question, tiedOptions: outcome.tiedOptions }));
    if (tied.length) throw new Refusal(409, "Tie to break", { tied });

    step.outcomes = outcomes;
    step.gains = {};
    for (const q of step.questions) {
      const nonAnswers = this.nonAnswersIn(step, q);
      for (const [playerId, g] of Object.entries(gains(q, step.votes[q.id], step.outcomes[q.id], this.scale, nonAnswers))) {
        const total = (step.gains[playerId] ??= { points: 0 });
        total.points += g.points;
      }
    }
    step.state = "closed";
  }

  /** Result of a closed Step, as Claude receives it. */
  result(stepId) {
    const step = this.step(stepId);
    return {
      step: { id: step.id, number: step.number },
      questions: step.questions.map((q) => this.questionResult(step, q)),
      consensus: this.stepConsensus(step),
      scoreboard: this.scoreboard(),
    };
  }

  /** Consensus figures of a closed Step. */
  stepConsensus(step) {
    return stepConsensus(step.questions.map((q) => consensusLevel(step.outcomes[q.id])));
  }

  questionResult(step, question) {
    const outcome = step.outcomes[question.id];
    return {
      id: question.id,
      number: question.number,
      status: outcome.status,
      ...(outcome.status === "selected" && { selected: outcome.selected }),
      ...(outcome.split && { split: true }),
      ...(consensusLevel(outcome) && { consensus: consensusLevel(outcome) }),
      distribution: outcome.distribution,
      abstentions: Object.keys(this.abstainedIn(step, question)).length,
      nonAnswers: this.nonAnswersIn(step, question).length,
      comments: this.players
        .filter((p) => p.id in step.comments[question.id])
        .map((p) => ({ nickname: p.nickname, text: step.comments[question.id][p.id] })),
    };
  }

  /** Scoreboard, from the best total to the lowest. */
  scoreboard() {
    const closed = this.steps.filter((s) => s.state === "closed");
    const last = closed.at(-1);
    return this.players
      .map((p) => {
        let points = 0;
        for (const s of closed) points += s.gains[p.id]?.points ?? 0;
        return { nickname: p.nickname, points, total: points, stepGain: last?.gains[p.id]?.points ?? 0 };
      })
      .sort((a, b) => b.total - a.total || a.nickname.localeCompare(b.nickname));
  }

  /** Explicit Abstentions of a Question: playerId → true. */
  abstainedIn(step, question) {
    return step.abstentions?.[question.id] ?? {};
  }

  /**
   * Ids of the Players who answered a Question neither with a Vote nor with an Abstention: among those present
   * at the Opening of the Step (a Step saved without that list concerns every Player).
   */
  nonAnswersIn(step, question) {
    const present = step.present ?? this.players.map((p) => p.id);
    return present.filter((id) => !this.hasAnswered(step, question, id));
  }

  /** Whether a Player answered a Question with a Vote or an Abstention. */
  hasAnswered(step, question, playerId) {
    return playerId in step.votes[question.id] || playerId in this.abstainedIn(step, question);
  }

  /**
   * What a Question of the open Step shows besides its counter, given its number of `answered` Players: whether it
   * is complete (for everyone); to whoever leads the closing (`leading`), the awaited Players, in alphabetical order,
   * once at most two are missing and no more are missing than have answered; the live distribution if enabled.
   */
  openProgress(step, question, answered, { leading }) {
    const missing = this.players.length - answered;
    const showAwaited = leading && missing >= 1 && missing <= 2 && missing <= answered;
    return {
      complete: this.players.length > 0 && missing === 0,
      ...(showAwaited && {
        awaited: this.players
          .filter((p) => !this.hasAnswered(step, question, p.id))
          .map((p) => p.nickname)
          .sort((a, b) => a.localeCompare(b)),
      }),
      ...(this.liveDistribution &&
        answered * 2 >= this.players.length && { distribution: this.distributionOf(step, question) }),
    };
  }

  /** Number of Votes per Option of a Question, without Abstentions. */
  distributionOf(step, question) {
    const distribution = Object.fromEntries(question.options.map((o) => [o.id, 0]));
    for (const option of Object.values(step.votes[question.id])) distribution[option] += 1;
    return distribution;
  }

  appointCoFacilitator(playerId) {
    this.player(playerId);
    if (!this.coFacilitators.includes(playerId)) this.coFacilitators.push(playerId);
  }

  revokeCoFacilitator(playerId) {
    this.coFacilitators = this.coFacilitators.filter((id) => id !== playerId);
  }

  isCoFacilitator(playerId) {
    return this.coFacilitators.includes(playerId);
  }

  player(playerId) {
    const player = this.players.find((p) => p.id === playerId);
    if (!player) throw new Refusal(404, "Unknown player");
    return player;
  }

  /** Participation statistics over the closed Steps: Votes, Comments, Abstentions and Non-answers per Player. */
  statistics() {
    const closed = this.steps.filter((s) => s.state === "closed");
    return this.players.map((p) => {
      const stats = { nickname: p.nickname, votes: 0, comments: 0, abstentions: 0, nonAnswers: 0 };
      for (const s of closed) {
        for (const q of s.questions) {
          if (p.id in s.votes[q.id]) stats.votes += 1;
          else if (p.id in this.abstainedIn(s, q)) stats.abstentions += 1;
          else if (this.nonAnswersIn(s, q).includes(p.id)) stats.nonAnswers += 1;
          if (p.id in s.comments[q.id]) stats.comments += 1;
        }
      }
      return stats;
    });
  }

  /** Publishes the Scoreboard and the statistics to all Players, without waiting for the end. */
  publishStatistics() {
    this.statisticsPublished = true;
  }

  /** Ends the Session and returns the Summary as Markdown. */
  end() {
    if (this.currentStep && this.currentStep.state !== "closed") throw new Refusal(409, "A Step is not closed");
    this.ended = true;
    return this.summary(this.language);
  }

  /** Summary as Markdown; its fixed skeleton comes from the translation catalogue. */
  summary(lang = DEFAULT_LANGUAGE) {
    const lines = [t("summary.title", { title: this.title }, lang), ""];
    for (const step of this.steps.filter((s) => s.state === "closed")) {
      lines.push(t("summary.step", { number: step.number }, lang), "");
      for (const q of step.questions) {
        const outcome = step.outcomes[q.id];
        const reasked = q.reaskOf ? ` ${t("summary.reaskedFrom", { number: this.question(q.reaskOf).number }, lang)}` : "";
        const heading = t("summary.questionHeading", { number: q.number, title: q.title }, lang) + reasked;
        if (outcome.status === "to_reask") {
          lines.push(`- ${heading}: ${t("summary.toReask", {}, lang)}${outcome.split ? ` ${t("summary.splitVote", {}, lang)}` : ""}`);
          continue;
        }
        const option = q.options.find((o) => o.id === outcome.selected);
        const label = `${option.id}. ${option.label}`;
        const nature = t(outcome.selected === q.recommended ? "summary.recommended" : "summary.notRecommended", {}, lang);
        lines.push(`- ${heading}: ${label} (${nature})`);
      }
      lines.push("");
    }
    lines.push(t("summary.scoreboard", {}, lang), "");
    this.scoreboard().forEach((row, i) => {
      const points = plural(row.points, "noun.Point", lang);
      lines.push(t("summary.scoreRow", { rank: i + 1, nickname: row.nickname, total: row.total, points }, lang));
    });
    return lines.join("\n") + "\n";
  }

  question(questionId) {
    return this.steps.flatMap((s) => s.questions).find((q) => q.id === questionId);
  }

  step(stepId) {
    const step = this.steps.find((s) => s.id === stepId);
    if (!step) throw new Refusal(404, "Unknown step");
    return step;
  }

  get currentStep() {
    return this.steps.at(-1);
  }

  /** Complete state, for Storage. */
  toJSON() {
    const { id, title, prompt, startedAt, scale, players, steps, ended, statisticsPublished, liveDistribution, coFacilitators, language } = this;
    return { id, title, prompt, startedAt, scale, players, steps, ended, statisticsPublished, liveDistribution, coFacilitators, language };
  }

  static restore(data) {
    // A Session saved before the language setting existed was shown in English.
    return Object.assign(Object.create(Session.prototype), { language: "en" }, data);
  }

  /** What a Player is allowed to see. */
  viewFor(playerId, { facilitator = false } = {}) {
    const step = this.currentStep;
    return {
      session: {
        id: this.id,
        title: this.title,
        ...((!this.promptLocked || facilitator) && { prompt: this.prompt ?? "" }),
        promptLocked: this.promptLocked,
        liveDistribution: this.liveDistribution === true,
        language: isSupportedLanguage(this.language) ? this.language : DEFAULT_LANGUAGE,
        statisticsPublished: this.statisticsPublished === true,
        ended: this.ended,
        ...(this.ended && { summary: this.summary(this.language) }),
      },
      players: this.players.length,
      coFacilitator: this.isCoFacilitator(playerId),
      ...(facilitator && {
        participants: this.players.map((p) => ({ id: p.id, nickname: p.nickname, coFacilitator: this.isCoFacilitator(p.id) })),
      }),
      ...((this.ended || this.statisticsPublished || facilitator || this.isCoFacilitator(playerId)) && {
        scoreboard: this.scoreboard(),
        statistics: this.statistics(),
      }),
      step: step && {
        id: step.id,
        number: step.number,
        settled: step.settled,
        remaining: step.remaining,
        state: step.state,
        open: step.state === "open",
        ...(step.state === "closed" && { consensus: this.stepConsensus(step) }),
        questions: (step.state === "pending" ? [] : step.questions).map((q) => {
          const abstained = this.abstainedIn(step, q);
          const voters = Object.keys(step.votes[q.id]).length + Object.keys(abstained).length;
          return {
            id: q.id,
            number: q.number,
            reaskOfNumber: q.reaskOf && this.question(q.reaskOf).number,
            title: q.title,
            body: q.body,
            options: q.options,
            recommended: q.recommended,
            voters,
            myVote: step.votes[q.id][playerId] ?? null,
            myAbstention: playerId in abstained,
            myComment: step.comments[q.id][playerId] ?? "",
            ...(step.state === "open" &&
              this.openProgress(step, q, voters, { leading: facilitator || this.isCoFacilitator(playerId) })),
            ...(step.state === "closed" && { result: this.questionResult(step, q) }),
          };
        }),
      },
      // All closed Steps, most recent first.
      results: this.steps
        .filter((s) => s.state === "closed")
        .reverse()
        .map((s) => ({
          id: s.id,
          number: s.number,
          consensus: this.stepConsensus(s),
          questions: s.questions.map((q) => ({
            id: q.id,
            number: q.number,
            title: q.title,
            options: q.options,
            recommended: q.recommended,
            myVote: s.votes[q.id][playerId] ?? null,
            myAbstention: playerId in this.abstainedIn(s, q),
            result: this.questionResult(s, q),
          })),
        })),
    };
  }
}

function validateQuestions(questions) {
  if (!Array.isArray(questions) || questions.length === 0) throw new Refusal(400, "Step without questions");
  const ids = new Set();
  for (const q of questions) {
    if (!q?.id) throw new Refusal(400, "Question without id");
    if (ids.has(q.id)) throw new Refusal(400, `Question ${q.id} duplicated`);
    ids.add(q.id);
    if (!Array.isArray(q.options) || q.options.length === 0) {
      throw new Refusal(400, `Question ${q.id} without options`);
    }
    const optionIds = new Set(q.options.map((o) => o?.id));
    if (optionIds.size !== q.options.length || optionIds.has(undefined)) {
      throw new Refusal(400, `Question ${q.id}: options without id or duplicated`);
    }
    if (!q.recommended) throw new Refusal(400, `Question ${q.id} without recommended option`);
    if (!optionIds.has(q.recommended)) {
      throw new Refusal(400, `Question ${q.id}: the recommended ${q.recommended} is not an option`);
    }
  }
}

/** Gives each Question its Number, continuous over the Session. */
function numberQuestions(questions, previousSteps) {
  const already = previousSteps.reduce((n, s) => n + s.questions.length, 0);
  return questions.map((q, i) => ({ ...q, number: already + i + 1 }));
}

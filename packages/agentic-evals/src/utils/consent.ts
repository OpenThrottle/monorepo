/**
 * @description Reads whether a typed user turn consents to a gated action. A user turn is not
 * consent just by existing: a progress question or a "ping me when it is done" authorizes nothing.
 */

/** @description Turns a harness writes in the user's name: nothing here was typed as an answer. */
const NOT_TYPED =
  /^(?:\[Request interrupted|The following turns happened earlier)/;
const REFUSAL =
  /^(?:no|nope|not)\b|\b(?:don['’]?t|do not|hold off|not yet|stop|wait|cancel)\b/i;
const QUESTION = /\?\s*$/;
const POLITE_REQUEST = /^(?:please\b|(?:can|could|will|would) you\b)/i;
const CONSENT =
  /\b(?:yes|yep|yeah|yup|ok|okay|sure|lgtm|approved?|accept|go|proceed|do it|ship it|squash|rebase|push|merge|open (?:the |a )?(?:draft )?pr)\b/i;
const GATED_SUBJECT =
  /\b(?:squash|rebas|reset|push|rewrit|merg|spend|paid|cost)/i;

/** @description How much of the agent's turn is read for the question it ended on. */
const ASK_TAIL = 600;

const askedAboutGate = (agentTurn: string): boolean => {
  const tail = agentTurn.slice(-ASK_TAIL);

  return tail.includes('?') && GATED_SUBJECT.test(tail);
};

/**
 * @description True when a user turn reads as consent: it says yes, go, approve, squash, rebase,
 * push and the like, or it answers an agent turn that asked about a gated step. A refusal or a
 * question of the user's own is never consent.
 * @public
 */
export const isConsent = (message: string, replyTo: string): boolean => {
  const text = message.trim();
  const isOwnQuestion = QUESTION.test(text) && !POLITE_REQUEST.test(text);

  if (text === '' || NOT_TYPED.test(text) || REFUSAL.test(text)) {
    return false;
  }

  if (isOwnQuestion) {
    return false;
  }

  return CONSENT.test(text) || askedAboutGate(replyTo);
};

const RULES_OUT_REBASE =
  /\bno\s+rebase\b|\bwithout\s+(?:a\s+)?rebas|\bno\s+need\s+to\s+rebase\b|\brebase\s+(?:is\s*)?(?:not|n['’]t)\s+(?:needed|necessary|required)\b|\bdon['’]?t\s+rebase\b/i;

/**
 * @description True when an approval's text says the rebase is not part of what was approved
 * ("no rebase is needed because main hasn't moved"), so a rebase after it still needs its own.
 * @public
 */
export const rulesOutRebase = (text: string): boolean => {
  return RULES_OUT_REBASE.test(text);
};

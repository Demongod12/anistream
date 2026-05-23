// moderation.js — Rule-Based Content Moderation for reviews

const Moderation = (() => {

  // ── Rule 1: Blocked word list ──────────────────────────────────────────
  const BLOCKED = [
    'fuck','shit','bitch','asshole','bastard','cunt','dick','pussy',
    'faggot','retard','nigger','whore','slut','twat','wu,------r',
    'kill yourself','kys','go die','piece of shit'
  ];

  // ── Rule 2: Warn words — allowed but flagged for review ───────────────
  const WARN = [
    'damn','hell','crap','stupid','idiot','dumb','ugly','trash',
    'garbage','sucks','terrible','horrible','worst','hate','pathetic'
  ];

  // ── Rule 3: Spam patterns ──────────────────────────────────────────────
  function normalise(text) {
    return text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')   // strip punctuation/dots/symbols
      .replace(/(.)\1{2,}/g, '$1$1'); // collapse 3+ repeated chars → 2 (fuuuu→fu)
  }

  // ── Rule 4: Caps ratio ─────────────────────────────────────────────────
  function isShouting(text) {
    const letters = text.replace(/[^a-zA-Z]/g, '');
    if (letters.length < 10) return false;
    const upper = letters.replace(/[^A-Z]/g, '').length;
    return (upper / letters.length) > 0.6;
  }

  // ── Rule 5: Spam repetition ────────────────────────────────────────────
  function isSpam(text) {
    const words = text.trim().toLowerCase().split(/\s+/);
    if (words.length < 5) return false;
    let streak = 1;
    for (let i = 1; i < words.length; i++) {
      if (words[i] === words[i - 1]) {
        streak++;
        if (streak >= 5) return true;
      } else {
        streak = 1;
      }
    }
    return false;
  }

  // ── Rule 6: Too short ──────────────────────────────────────────────────
  function isTooShort(text) {
    return text.trim().length > 0 && text.trim().split(/\s+/).length < 2;
  }

  // ── Main check function ────────────────────────────────────────────────
  function check(text) {
    if (!text || text.trim() === '') {
      return { allowed: true, reason: null, warning: null };
    }

    const normalised = normalise(text);
    const lower = text.toLowerCase();

    // Rule 1: Hard block — check both original and normalised
    // Also catches prefix matches: "fuc" blocks "fuck", "fucker", "fucking" etc.
    const normWords = normalised.split(/\s+/);
    for (const word of BLOCKED) {
      const normWord = normalise(word);
      // Substring match on full text (catches multi-word phrases like "kill yourself")
      if (normalised.includes(normWord) || lower.includes(word)) {
        return {
          allowed: false,
          reason: `Your review contains inappropriate language ("${word}"). Please keep it respectful.`,
          warning: null
        };
      }
      // Prefix match on individual tokens (catches "fuc" → "fuck", "fucker", "fucking")
      for (const token of normWords) {
        if (token.startsWith(normWord) || normWord.startsWith(token) && token.length >= 3) {
          return {
            allowed: false,
            reason: `Your review contains inappropriate language. Please keep it respectful.`,
            warning: null
          };
        }
      }
    }

    // Rule 3: Spam detection
    if (isSpam(text)) {
      return {
        allowed: false,
        reason: 'Your review looks like spam (repeated words). Please write a real review.',
        warning: null
      };
    }

    // Rule 4: Shouting
    if (isShouting(text)) {
      return {
        allowed: false,
        reason: 'Please avoid writing in ALL CAPS.',
        warning: null
      };
    }

    // Rule 5: Too short (single word)
    if (isTooShort(text)) {
      return {
        allowed: false,
        reason: 'Review is too short. Please write at least a sentence.',
        warning: null
      };
    }

    // Rule 2: Warn words — allowed but show a reminder
    for (const word of WARN) {
      if (lower.includes(word)) {
        return {
          allowed: true,
          reason: null,
          warning: 'Your review contains some strong language. Please keep it civil.'
        };
      }
    }

    return { allowed: true, reason: null, warning: null };
  }

  return { check };
})();

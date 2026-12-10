/*
 * ASCENT global leaderboards (Big Quiz, Daily Quiz, Crew Lab minigames).
 * Talks only to the two public RPCs in supabase/migrations/20261209111257_add_ascent_leaderboards.sql.
 * Scores are self-reported by the browser; the server enforces bounds and a short cooldown.
 */
(function () {
  'use strict';

  var NAME_KEY = 'ascent-lb-name-v1';
  var NAME_RE = /^[A-Za-z0-9][A-Za-z0-9 ._-]{1,17}$/;
  // Names that are never allowed on a public board. Matches leetspeak, spacing, punctuation and repeated letters.
  // The server enforces the same list (ascent_leaderboard_name_blocked); this copy gives instant feedback.
  var BLOCK_SUB = ["nigg", "faggot", "fagot", "fuck", "bitch", "retard", "hitler", "rapist", "kankerhomo", "flikker", "mongool", "neger", "pedo"];
  var BLOCK_TOKEN = ["cunt", "whore", "hoer", "slut", "dick", "pussy", "asshole", "ass", "shit", "bastard", "dyke", "rape", "coon", "spic", "chink", "gook", "kike", "tranny", "nazi", "kut", "lul", "klootzak", "kanker", "sukkel", "hufter", "debiel", "eikel", "tering", "godverdomme", "kakker"];
  function normalizeName(name) {
    return String(name || '').toLowerCase().replace(/[0134578@$!+]/g, function (c) {
      return { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '@': 'a', '$': 's', '!': 'i', '+': 't' }[c];
    });
  }
  function squeeze(s) { return s.replace(/(.)\1+/g, '$1'); }
  function blockedName(name) {
    var s = normalizeName(name);
    var letters = s.replace(/[^a-z]/g, '');
    var squeezed = squeeze(letters);
    var i;
    for (i = 0; i < BLOCK_SUB.length; i++) {
      if (letters.indexOf(BLOCK_SUB[i]) >= 0 || squeezed.indexOf(BLOCK_SUB[i]) >= 0) return true;
    }
    var tokens = s.split(/[^a-z]+/).filter(Boolean);
    for (i = 0; i < tokens.length; i++) {
      var raw = tokens[i], sq = squeeze(raw);
      if (BLOCK_TOKEN.indexOf(raw) >= 0 || BLOCK_TOKEN.indexOf(sq) >= 0) return true;
    }
    return false;
  }

  function config() {
    var c = window.ASCENT_MULTIPLAYER;
    if (!c || !c.url || !c.anonKey) throw new Error('Leaderboards are not configured yet.');
    return c;
  }

  // Sends one RPC call. withBearer adds the Authorization header that older keys need.
  function send(fn, args, withBearer) {
    var c = config();
    var headers = { apikey: c.anonKey, 'Content-Type': 'application/json', Accept: 'application/json' };
    if (withBearer) headers.Authorization = 'Bearer ' + c.anonKey;
    return fetch(c.url + '/rest/v1/rpc/' + fn, { method: 'POST', headers: headers, body: JSON.stringify(args) })
      .then(function (res) {
        return res.text().then(function (text) {
          var data = null;
          try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
          if (!res.ok) {
            var message = data && (data.message || data.hint);
            throw new Error(message || 'The leaderboard did not respond. Try again.');
          }
          return data;
        });
      });
  }

  // New publishable keys (sb_publishable_...) work with the apikey header alone; the
  // Authorization header is tried second so older projects keep working.
  function rpc(fn, args) {
    config();
    return send(fn, args, false).catch(function () {
      return send(fn, args, true);
    });
  }

  function savedName() {
    try { return localStorage.getItem(NAME_KEY) || ''; } catch (e) { return ''; }
  }

  function rememberName(name) {
    try { localStorage.setItem(NAME_KEY, name); } catch (e) {}
  }

  window.AscentLeaderboard = {
    NAME_RE: NAME_RE,
    validName: function (name) { return NAME_RE.test(String(name || '').trim()); },
    blockedName: blockedName,
    savedName: savedName,
    top: function (board, limit) {
      return rpc('ascent_leaderboard_top', { p_board: board, p_limit: limit || 10 });
    },
    submit: function (board, name, score) {
      var clean = String(name || '').trim();
      if (blockedName(clean)) return Promise.reject(new Error('That pilot name is not allowed. Choose another name.'));
      return rpc('ascent_leaderboard_submit', { p_board: board, p_name: clean, p_score: Math.round(score) })
        .then(function (result) { rememberName(clean); return result; });
    }
  };
})();

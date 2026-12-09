/*
 * ASCENT global leaderboards (Big Quiz, Daily Quiz, Crew Lab minigames).
 * Talks only to the two public RPCs in supabase/migrations/20261209111257_add_ascent_leaderboards.sql.
 * Scores are self-reported by the browser; the server enforces bounds and a short cooldown.
 */
(function () {
  'use strict';

  var NAME_KEY = 'ascent-lb-name-v1';
  var NAME_RE = /^[A-Za-z0-9][A-Za-z0-9 ._-]{1,17}$/;

  function config() {
    var c = window.ASCENT_MULTIPLAYER;
    if (!c || !c.url || !c.anonKey) throw new Error('Leaderboards are not configured yet.');
    return c;
  }

  function rpc(fn, args) {
    var c = config();
    return fetch(c.url + '/rest/v1/rpc/' + fn, {
      method: 'POST',
      headers: { apikey: c.anonKey, Authorization: 'Bearer ' + c.anonKey, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(args)
    }).then(function (res) {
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

  function savedName() {
    try { return localStorage.getItem(NAME_KEY) || ''; } catch (e) { return ''; }
  }

  function rememberName(name) {
    try { localStorage.setItem(NAME_KEY, name); } catch (e) {}
  }

  window.AscentLeaderboard = {
    NAME_RE: NAME_RE,
    validName: function (name) { return NAME_RE.test(String(name || '').trim()); },
    savedName: savedName,
    top: function (board, limit) {
      return rpc('ascent_leaderboard_top', { p_board: board, p_limit: limit || 10 });
    },
    submit: function (board, name, score) {
      var clean = String(name || '').trim();
      return rpc('ascent_leaderboard_submit', { p_board: board, p_name: clean, p_score: Math.round(score) })
        .then(function (result) { rememberName(clean); return result; });
    }
  };
})();

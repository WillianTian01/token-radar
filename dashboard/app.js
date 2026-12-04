// Token Radar's page: one static file, no network, no framework. It reads window.RADAR
// (written by main.ts beside the page), renders the ranked board, a detail view for every
// protocol, the live-token set kept apart, and the model that priced the board. The URL hash
// drives the view, so a link can open the board, a filter or one protocol's detail:
//   #slug=veda            a protocol's detail view
//   #scope=watchlist      only the watchlist rows
//   #cat=Risk%20Curators  one category
//   #q=lend               a text search
//   #sort=tvl             sort the board by TVL

(function () {
  'use strict';
  var D = window.RADAR;
  if (!D || !Array.isArray(D.rows)) {
    document.getElementById('board').textContent = 'Token Radar: no data found beside this page.';
    return;
  }

  var root = document.getElementById('board');
  root.setAttribute('aria-busy', 'false');

  // ------------------------------------------------------------ helpers
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function money(n) {
    if (n == null || !isFinite(n)) return '—';
    var a = Math.abs(n);
    if (a >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (a >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (a >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    return '$' + Math.round(n);
  }
  function moneyFull(n) {
    if (n == null || !isFinite(n)) return '—';
    return '$' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function pct(n) {
    if (n == null || !isFinite(n)) return '—';
    return (n > 0 ? '+' : '') + n.toFixed(1) + '%';
  }
  function ageLabel(days) {
    if (days == null) return 'unknown';
    if (days < 30) return days + 'd';
    if (days < 365) return Math.round(days / 30) + 'mo';
    return (days / 365).toFixed(1) + 'y';
  }
  function catLabel(c) { return c || 'Uncategorised'; }
  function bySlug(slug) {
    for (var i = 0; i < D.rows.length; i++) if (D.rows[i].slug === slug) return D.rows[i];
    return null;
  }
  /** A farm step string is "action. Cost: …. Time: …." — split it for the detail view. */
  function splitStep(s) {
    var c = s.indexOf(' Cost: ');
    if (c < 0) return { text: s, cost: '', time: '' };
    var t = s.lastIndexOf(' Time: ');
    if (t < 0) return { text: s.slice(0, c), cost: s.slice(c + 7), time: '' };
    var time = s.slice(t + 7);
    if (time.charAt(time.length - 1) === '.') time = time.slice(0, -1);
    var cost = s.slice(c + 7, t);
    if (cost.charAt(cost.length - 1) === '.') cost = cost.slice(0, -1);
    return { text: s.slice(0, c), cost: cost, time: time };
  }

  // ------------------------------------------------------------ state
  var state = { q: '', cat: 'all', scope: 'all', sort: 'rank', dir: 1, selected: null };
  function readHash() {
    var h = new URLSearchParams(window.location.hash.slice(1));
    state.q = h.get('q') || '';
    state.cat = h.get('cat') || 'all';
    state.scope = h.get('scope') || 'all';
    state.sort = h.get('sort') || 'rank';
    state.selected = h.get('slug') || null;
  }
  function writeHash() {
    var h = new URLSearchParams();
    if (state.q) h.set('q', state.q);
    if (state.cat !== 'all') h.set('cat', state.cat);
    if (state.scope !== 'all') h.set('scope', state.scope);
    if (state.sort !== 'rank') h.set('sort', state.sort);
    if (state.selected) h.set('slug', state.selected);
    var s = h.toString();
    history.replaceState(null, '', s ? '#' + s : window.location.pathname + window.location.search);
  }

  var categories = [];
  (function () {
    var seen = {};
    D.rows.forEach(function (r) { var c = catLabel(r.category); if (!seen[c]) { seen[c] = 1; categories.push(c); } });
    categories.sort();
  })();

  var SORTS = {
    rank: function (a, b) { return a.rank - b.rank; },
    implied: function (a, b) { return b.implied_value_usd - a.implied_value_usd; },
    tvl: function (a, b) { return b.tvl_usd - a.tvl_usd; },
    change: function (a, b) { return (b.change_7d || 0) - (a.change_7d || 0); },
    age: function (a, b) { return (b.age_days || 0) - (a.age_days || 0); },
  };

  function filtered() {
    var q = state.q.trim().toLowerCase();
    var rows = D.rows.filter(function (r) {
      if (state.scope === 'watchlist' && !r.watchlist) return false;
      if (state.scope === 'early' && r.watchlist) return false;
      if (state.cat !== 'all' && catLabel(r.category) !== state.cat) return false;
      if (q) {
        var hay = (r.name + ' ' + r.slug + ' ' + catLabel(r.category) + ' ' + r.chains.join(' ')).toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
    var key = SORTS[state.sort] || SORTS.rank;
    rows.sort(function (a, b) { return key(a, b) * (state.sort === 'rank' ? 1 : state.dir); });
    return rows;
  }

  // ------------------------------------------------------------ render
  var maxImplied = D.rows.length ? D.rows[0].implied_value_usd : 1;
  var watchCount = D.rows.filter(function (r) { return r.watchlist; }).length;

  function headerHtml() {
    return '<header class="top"><div class="brand"><span class="mark" aria-hidden="true"></span>' +
      '<div><div class="brand-name">Token Radar</div><h1>Which launch is worth farming next?</h1></div></div>' +
      '<div class="top-meta"><span>Snapshot <b>' + esc(D.as_of) + '</b></span>' +
      '<span><b>' + D.rows.length + '</b> protocols ranked</span>' +
      '<span><b>' + watchCount + '</b> on the watchlist</span>' +
      '<span>Model <b>' + esc(D.model_version) + '</b></span></div></header>' +
      '<div class="lede"><div><h2>Pre-token protocols, ranked by what their token would be worth.</h2>' +
      '<p>Every protocol below records no token. The radar prices each one from the market itself: ' +
      'across the protocols that already trade, market cap grows as TVL to the power ' +
      D.validation.slope.toFixed(2) + ', so a dollar of TVL is worth less in a big protocol than ' +
      'in a small one &mdash; each protocol is priced on that fitted curve, adjusted for seven-day ' +
      'growth and for how long it has run with no token. <b>Protocols whose token already trades are ' +
      'kept apart</b>, in the Live view below, at the market&rsquo;s own price &mdash; never a model&rsquo;s guess. ' +
      'Click any row for its farm plan and its risks.</p></div>' +
      '<div class="facts">' +
      '<div class="fact"><span>Top implied value</span><b>' + money(D.rows[0].implied_value_usd) + '</b></div>' +
      '<div class="fact"><span>Watchlist floor</span><b>' + money(D.floor_usd) + '</b></div>' +
      '<div class="fact"><span>Early finds below the floor</span><b>' + D.early_size + '</b></div>' +
      '<div class="fact"><span>Live tokens set aside</span><b>' + D.live_size + '</b></div>' +
      '</div></div>';
  }

  function controlsHtml() {
    var opts = '<option value="all">All categories</option>' + categories.map(function (c) {
      return '<option value="' + esc(c) + '"' + (state.cat === c ? ' selected' : '') + '>' + esc(c) + '</option>';
    }).join('');
    var sorts = [['rank', 'Rank'], ['implied', 'Implied value'], ['tvl', 'TVL'], ['change', '7-day change'], ['age', 'Age']];
    var sortOpts = sorts.map(function (s) {
      return '<option value="' + s[0] + '"' + (state.sort === s[0] ? ' selected' : '') + '>' + s[1] + '</option>';
    }).join('');
    return '<div class="controls">' +
      '<div class="field"><label for="q">Search</label><input id="q" type="search" placeholder="Name, slug, chain…" value="' + esc(state.q) + '"></div>' +
      '<div class="field"><label for="cat">Category</label><select id="cat">' + opts + '</select></div>' +
      '<div class="field"><label for="sort">Sort by</label><select id="sort">' + sortOpts + '</select></div>' +
      '<div class="tabs" role="group" aria-label="Scope">' +
      '<button type="button" data-scope="all" aria-pressed="' + (state.scope === 'all') + '">All ' + D.rows.length + '</button>' +
      '<button type="button" data-scope="watchlist" aria-pressed="' + (state.scope === 'watchlist') + '">Watchlist</button>' +
      '<button type="button" data-scope="early" aria-pressed="' + (state.scope === 'early') + '">Early finds</button>' +
      '</div><span class="count" id="count"></span></div>';
  }

  function tableHtml(rows) {
    if (!rows.length) {
      return '<div class="panel"><div class="empty"><h2>Nothing matches that filter.</h2>' +
        '<p>Clear the search or pick another category.</p>' +
        '<button class="button primary" type="button" id="clear">Clear filters</button></div></div>';
    }
    var head = '<tr><th><button type="button" data-sort="rank">Rank</button></th>' +
      '<th>Protocol</th><th><button type="button" data-sort="tvl">TVL</button></th>' +
      '<th><button type="button" data-sort="change">7d</button></th>' +
      '<th>Effective multiple</th><th><button type="button" data-sort="implied">Implied value</button></th>' +
      '<th>Scope</th></tr>';
    var body = rows.map(function (r) {
      var chg = r.change_7d == null ? '<span class="num">—</span>' :
        '<span class="num ' + (r.change_7d >= 0 ? 'pos' : 'neg') + '">' + pct(r.change_7d) + '</span>';
      var w = Math.max(2, Math.round((r.implied_value_usd / maxImplied) * 100));
      return '<tr data-slug="' + esc(r.slug) + '" data-selected="' + (state.selected === r.slug) + '" tabindex="0">' +
        '<td class="num">' + r.rank + '</td>' +
        '<td><span class="name"><b>' + esc(r.name) + '</b><span class="sub">' + esc(r.slug) + ' · ' + esc(catLabel(r.category)) + '</span></span></td>' +
        '<td class="num">' + money(r.tvl_usd) + '</td>' +
        '<td>' + chg + '</td>' +
        '<td class="num">' + r.effective_multiple.toFixed(3) + '×</td>' +
        '<td><span class="implied" style="display:flex;align-items:center;gap:8px"><span class="bar" aria-hidden="true"><i style="width:' + w + '%"></i></span><span class="num"><b>' + money(r.implied_value_usd) + '</b></span></span></td>' +
        '<td><span class="tag ' + (r.watchlist ? 'watch' : 'early') + '">' + (r.watchlist ? 'Watchlist' : 'Early') + '</span></td></tr>';
    }).join('');
    return '<div class="panel"><div class="table-wrap"><table><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div></div>';
  }

  function modelHtml() {
    var m = D.model;
    var v = D.validation;
    return '<section class="card"><h2>How the price is set</h2>' +
      '<p class="formula">implied value = 10<sup>' + v.intercept.toFixed(2) + '</sup> × TVL<sup>' + v.slope.toFixed(2) + '</sup> × growth × maturity<br>' +
      'growth = 1 + clamp(7-day change, ' + m.growth_floor + '%, ' + m.growth_cap + '%) × ' + m.growth_weight + '<br>' +
      'maturity = ' + m.maturity_floor + ' + min(age, ' + m.maturity_days + ' days) / ' + m.maturity_days + ' × ' + m.maturity_range + '</p>' +
      '<p>The curve is fitted from this snapshot, not assumed: across the ' + v.sample + ' protocols ' +
      'that already trade, market cap grows as TVL to the power ' + v.slope.toFixed(2) + ' &mdash; a ' +
      'dollar of TVL is worth less in a big protocol than in a small one. A flat multiple would ' +
      'price the biggest protocols far too high and the small ones too low, so the board prices ' +
      'every protocol on the fitted curve instead. Pricing by category was tested the same way and ' +
      'did not survive: split in half, a category&rsquo;s median barely agrees with itself.</p>' +
      '<p class="note">Checked, not just claimed: hide one of the ' + v.sample + ' trading protocols, ' +
      'fit the curve on the rest, and predict the hidden market cap. The median prediction is off ' +
      'by a factor of ' + v.median_factor_error.toFixed(1) + '×, ' + (v.within_2x * 100).toFixed(1) + '% land ' +
      'within 2× of the true market cap, and predicted and actual market caps correlate at ' +
      v.spearman.toFixed(2) + '. The old category-median multiple scored 5.3× and 20% the same way. ' +
      'Growth and age were tested as predictors on the same protocols and did not survive: their ' +
      'fitted coefficients are near zero and adding them fitted worsens the check, so the curve ' +
      'carries the price and the two adjustments are small fixed weights the brief names, capped ' +
      'so they never dominate a price. ' +
      'No protocol name is ever special-cased: the same function prices every row, from this ' +
      'snapshot&rsquo;s own figures alone. A protocol on the watchlist records no token in ' +
      'DefiLlama &mdash; that is the record, not proof it has none.</p></section>';
  }

  function liveHtml() {
    var rows = D.live.map(function (p) {
      return '<tr><td><span class="name"><b>' + esc(p.name) + '</b><span class="sub">' + esc(p.slug) + ' · ' + esc(catLabel(p.category)) + '</span></span></td>' +
        '<td class="num">' + money(p.tvl_usd) + '</td>' +
        '<td class="num"><b>' + money(p.mcap_usd) + '</b></td>' +
        '<td>' + (p.change_7d == null ? '<span class="num">—</span>' : '<span class="num ' + (p.change_7d >= 0 ? 'pos' : 'neg') + '">' + pct(p.change_7d) + '</span>') + '</td></tr>';
    }).join('');
    return '<section class="card"><h2>Already trading &mdash; the market&rsquo;s own price</h2>' +
      '<p>These protocols already have a token, so they are not ranked and never enter the board. ' +
      'Their market caps are the peers the model calibrates against.</p>' +
      '<div class="table-wrap"><table><thead><tr><th>Protocol</th><th>TVL</th><th>Market cap</th><th>7d</th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table></div></section>';
  }

  function detailHtml(r) {
    var base = r.tvl_usd * r.effective_multiple;
    var steps = r.farm_steps.map(function (s) {
      var p = splitStep(s);
      return '<li><b>' + esc(p.text) + '</b><span class="cost">Cost: ' + esc(p.cost) + ' · Time: ' + esc(p.time) + '</span></li>';
    }).join('');
    return '<aside class="detail" id="detail" aria-label="Protocol detail">' +
      '<div class="detail-head"><div><span class="tag ' + (r.watchlist ? 'watch' : 'early') + '">' + (r.watchlist ? 'Watchlist' : 'Early find') + ' · Rank #' + r.rank + '</span>' +
      '<h2>' + esc(r.name) + '</h2><p class="sub">' + esc(r.slug) + ' · ' + esc(catLabel(r.category)) + '</p></div>' +
      '<button class="close" type="button" id="close-detail" aria-label="Close detail">✕</button></div>' +
      '<div class="chips">' + r.chains.slice(0, 6).map(function (c) { return '<span class="chip">' + esc(c) + '</span>'; }).join('') +
      (r.chains.length > 6 ? '<span class="chip">+' + (r.chains.length - 6) + ' more</span>' : '') +
      '<span class="chip">Listed ' + esc(r.listed_at || 'unknown') + '</span><span class="chip">Age ' + ageLabel(r.age_days) + '</span></div>' +
      '<div class="detail-section"><h3>Implied value</h3><div class="equation">' +
      '<div><span>TVL</span><b>' + moneyFull(r.tvl_usd) + '</b></div>' +
      '<div><span>Effective multiple (power law, TVL<sup>' + D.validation.slope.toFixed(2) + '</sup>)</span><b>' + r.effective_multiple.toFixed(3) + '×</b></div>' +
      '<div><span>Base value</span><b>' + moneyFull(Math.round(base)) + '</b></div>' +
      '<div><span>Growth × ' + r.growth_multiplier.toFixed(2) + '</span><b>' + pct(r.change_7d) + ' over 7 days</b></div>' +
      '<div><span>Maturity × ' + r.maturity_multiplier.toFixed(2) + '</span><b>' + ageLabel(r.age_days) + ' with no token</b></div>' +
      '<div class="total"><span>Implied value</span><b>' + moneyFull(r.implied_value_usd) + '</b></div>' +
      '</div><p style="margin-top:8px">The entry&rsquo;s own claim, from this snapshot&rsquo;s figures alone.</p></div>' +
      '<div class="detail-section"><h3>How to farm it</h3><ol class="steps">' + steps + '</ol></div>' +
      '</aside>';
  }

  function render() {
    var rows = filtered();
    root.innerHTML = '<div class="shell">' + headerHtml() + controlsHtml() + tableHtml(rows) +
      '<div class="sections">' + modelHtml() + liveHtml() + '</div></div>' +
      (state.selected && bySlug(state.selected) ? detailHtml(bySlug(state.selected)) : '');
    var count = document.getElementById('count');
    if (count) count.textContent = rows.length + ' of ' + D.rows.length + ' shown';
    bind();
  }

  function bind() {
    var q = document.getElementById('q');
    if (q) q.addEventListener('input', function () { state.q = q.value; state.selected = null; writeHash(); render(); if (document.getElementById('q')) { var nq = document.getElementById('q'); nq.focus(); nq.setSelectionRange(nq.value.length, nq.value.length); } });
    var cat = document.getElementById('cat');
    if (cat) cat.addEventListener('change', function () { state.cat = cat.value; writeHash(); render(); });
    var sort = document.getElementById('sort');
    if (sort) sort.addEventListener('change', function () { state.sort = sort.value; state.dir = 1; writeHash(); render(); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-scope]'), function (b) {
      b.addEventListener('click', function () { state.scope = b.getAttribute('data-scope'); writeHash(); render(); });
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-sort]'), function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-sort');
        if (state.sort === k && k !== 'rank') state.dir = -state.dir; else { state.sort = k; state.dir = 1; }
        writeHash(); render();
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll('tbody tr[data-slug]'), function (tr) {
      tr.addEventListener('click', function () { state.selected = tr.getAttribute('data-slug'); writeHash(); render(); });
      tr.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); state.selected = tr.getAttribute('data-slug'); writeHash(); render(); } });
    });
    var close = document.getElementById('close-detail');
    if (close) close.addEventListener('click', function () { state.selected = null; writeHash(); render(); });
    var clear = document.getElementById('clear');
    if (clear) clear.addEventListener('click', function () { state.q = ''; state.cat = 'all'; state.scope = 'all'; writeHash(); render(); });
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && state.selected) { state.selected = null; writeHash(); render(); }
  });
  window.addEventListener('hashchange', function () { readHash(); render(); });

  readHash();
  render();
})();

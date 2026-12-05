/* =====================================================================
   Match Tagih — aturan pencocokan (dipakai match_tagih.html + pusat_issue.html)
   Data dari RPC match_tagih_data (sql/match_tagih.sql).
   Ubah aturan di sini saja, kedua halaman ikut.
   ===================================================================== */
(function (root) {
  'use strict';
  var TOL = 300;          // selisih nilai yang dianggap sama
  var TUNGGU_LUNAS = 2;   // hari sesudah tgl tagih: belum dilunasi masih wajar
  var TUNGGU_UANG = 1;    // hari sesudah tgl transfer / JT giro: uang belum muncul masih wajar

  var dnum = function (s) { var t = Date.parse(String(s || '').slice(0, 10) + 'T00:00:00Z'); return isNaN(t) ? NaN : Math.round(t / 86400000); };
  var todayWIT = function () { return new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10); };
  var num = function (v) { return parseFloat(v) || 0; };
  var bkey = function (c) { return c.t + ':' + c.id; };

  var CATS = {
    NOUANG:   { label: 'Uang tidak ada di rekening', level: 'red' },
    NILAI:    { label: 'Nilai pelunasan beda dengan tagih', level: 'yellow' },
    BLMLUNAS: { label: 'Belum dilunasi di NexDist', level: 'yellow' },
    TANPA:    { label: 'Pelunasan TF/Giro tanpa hasil tagih', level: 'yellow' }
  };

  function analyze(data, today) {
    today = today || todayWIT();
    var t0 = dnum(today);
    var grp = (data && data.grp) || [];
    var rows = grp.map(function (g) {
      var pel = g.pel || [];
      var invOwn = {};
      (g.items || []).forEach(function (i) { invOwn[i.inv] = 1; });
      var pelSum = pel.reduce(function (a, p) { return a + num(p.nilai); }, 0);
      var linked = pel.filter(function (p) { return p.link && p.link.length; });
      var r = {
        gid: g.gid, br: g.br, metode: g.metode, d: g.d, tgl_tagih: g.tgl_tagih, nilai: num(g.nilai),
        customer: g.customer || '', kolektor: g.kolektor || '', giro: g.giro || '', posted: !!g.posted,
        items: g.items || [], pel: pel, pelSum: pelSum, cands: [], pick: null,
        done: pel.length > 0 && linked.length === pel.length, part: linked.length > 0 && linked.length < pel.length,
        s: { p: 'ok', t: 'ok', r: 'ok' }, codes: [], notes: {}
      };
      // kandidat rekening: yang belum dipakai pelunasan invoice lain
      r.cands = (g.cands || []).filter(function (c) {
        if (!c.used) return true;
        return String(c.used).split(',').every(function (x) { return invOwn[String(x).trim().toUpperCase()]; });
      });
      // pelunasan
      if (!pel.length) {
        var umur = t0 - dnum(g.tgl_tagih);
        if (umur > TUNGGU_LUNAS) { r.s.p = 'bd'; r.codes.push('BLMLUNAS'); r.notes.BLMLUNAS = umur + ' hari'; }
        else r.s.p = 'wait';
      } else if (Math.abs(pelSum - r.nilai) > TOL) {
        r.s.p = 'wr'; r.codes.push('NILAI'); r.notes.NILAI = 'selisih ' + Math.round(pelSum - r.nilai).toLocaleString('id-ID');
      }
      return r;
    });

    // rekening: 1 baris bank = 1 grup. Yang kandidatnya paling sedikit dipilih dulu.
    var taken = {};
    rows.forEach(function (r) {
      if (!r.done) return;
      r.pel.forEach(function (p) { (p.link || []).forEach(function (l) { taken[l.t + ':' + l.id] = 1; }); });
    });
    rows.filter(function (r) { return !r.done; })
      .sort(function (a, b) { return a.cands.length - b.cands.length || a.gid - b.gid; })
      .forEach(function (r) {
        var c = r.cands.filter(function (x) { return !taken[bkey(x)]; })[0];
        if (c) { r.pick = c; taken[bkey(c)] = 1; }
      });
    rows.forEach(function (r) {
      if (r.done) { r.s.r = 'ok'; return; }
      if (r.pick) return;
      var telat = t0 - dnum(r.d);
      if (telat > TUNGGU_UANG) { r.s.r = 'bd'; r.codes.unshift('NOUANG'); r.notes.NOUANG = telat + ' hari'; }
      else r.s.r = 'wait';
    });
    rows.forEach(function (r) {
      var s = [r.s.p, r.s.r];
      r.status = r.done ? 'done' : s.indexOf('bd') >= 0 ? 'bd' : s.indexOf('wr') >= 0 ? 'wr' : s.indexOf('wait') >= 0 ? 'wait' : 'ok';
      r.canMatch = !r.done && r.pel.length > 0 && !!r.pick;
    });

    // pelunasan tanpa hasil tagih: 1 baris per dokumen pelunasan
    var tz = {};
    ((data && data.tanpa) || []).forEach(function (p) {
      var k = p.br + '|' + p.doc;
      var o = tz[k] || (tz[k] = { br: p.br, doc: p.doc, tgl: p.tgl, metode: p.metode, nilai: 0, invs: [], linked: true });
      o.nilai += num(p.nilai); o.invs.push(p.inv); o.linked = o.linked && !!p.linked;
    });
    var tanpa = Object.keys(tz).map(function (k) {
      var o = tz[k];
      o.codes = o.linked ? [] : ['TANPA'];
      o.umur = t0 - dnum(o.tgl);
      return o;
    });
    return { rows: rows, tanpa: tanpa, today: today };
  }

  root.MatchTagih = { analyze: analyze, CATS: CATS, TOL: TOL, todayWIT: todayWIT };
})(window);

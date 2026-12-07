/**
 * Spam screening for the public forms (flight, pack, booking, standby, waiver, etransfer).
 *
 * Every form page runs src/scripts/form-guard.ts, which adds `ft`: whole seconds from the page
 * loading to the form being sent. Bots that post straight to this script send no `ft`; bots that
 * load the page and fill it instantly send a tiny one. Free-text fields are also checked for links,
 * non-Latin script and common spam phrases.
 *
 * Anything caught is not acted on (no emails, no bookings): it gets the same "success" answer a
 * real visitor would, so the bot learns nothing, and is written to the "Held as spam" tab so a
 * real request caught by mistake can be followed up by hand.
 */

var HELD_TAB = 'Held as spam';
var HELD_HEADERS = ['Received', 'Form', 'Reason', 'Name', 'Email', 'Details'];
var SPAM = {
  MIN_SECONDS: 3,           // nobody fills in a form this fast
  PACK_PER_EMAIL_HOURS: 6,  // one welcome pack per address in this window
  PACK_PER_DAY: 40,         // most welcome-pack emails sent to visitors in a day
  TEXT_FIELDS: ['name', 'participant', 'message', 'dates', 'gift_message', 'recipient', 'guardian', 'emergency_name', 'address', 'place'],
  LINK: /https?:\/\/|www\.|\[url|<a\s|\.(?:ru|cn|xyz|top|click|shop|online|site)\b/i,
  SCRIPT: /[Ѐ-ӿ֐-ۿ฀-๿぀-ヿ㐀-鿿가-힯]/,
  WORDS: /\b(?:seo|backlinks?|crypto(?:currency)?|bitcoin|forex|casino|viagra|cialis|loans?|guest posts?|link building|web ?design services|digital marketing|increase (?:your )?(?:traffic|sales)|rank(?:ing)? (?:your|on google)|first page of google|lead generation|whatsapp me|telegram)\b/i
};

/**
 * Why a submission looks like spam, or '' if it looks real. Pure: no Google services.
 * `p` is the posted parameters.
 */
function spamReason(p) {
  if (p.website) return 'hidden field filled';
  if (p.ft === undefined || p.ft === '') return 'sent without the page';
  var secs = Number(p.ft);
  if (!(secs >= SPAM.MIN_SECONDS)) return 'sent ' + (isFinite(secs) ? secs : '?') + 's after the page opened';
  for (var i = 0; i < SPAM.TEXT_FIELDS.length; i++) {
    var v = String(p[SPAM.TEXT_FIELDS[i]] || '');
    if (!v) continue;
    if (SPAM.LINK.test(v)) return 'link in ' + SPAM.TEXT_FIELDS[i];
    if (SPAM.SCRIPT.test(v)) return 'non-Latin text in ' + SPAM.TEXT_FIELDS[i];
    var w = v.match(SPAM.WORDS);
    if (w) return '"' + w[0] + '" in ' + SPAM.TEXT_FIELDS[i];
  }
  if (p.name && p.email && String(p.name).trim().toLowerCase() === String(p.email).trim().toLowerCase()) return 'name is the email address';
  return '';
}

/** Welcome-pack sends are limited per address and per day, since each one emails a stranger. */
function packLimited(email) {
  var cache = CacheService.getScriptCache();
  var key = 'pack:' + String(email).trim().toLowerCase();
  if (cache.get(key)) return 'pack already sent to this address recently';
  var day = 'packs:' + Utilities.formatDate(new Date(), 'America/Regina', 'yyyy-MM-dd');
  var count = Number(cache.get(day) || 0);
  if (count >= SPAM.PACK_PER_DAY) return 'daily welcome-pack limit reached';
  cache.put(key, '1', SPAM.PACK_PER_EMAIL_HOURS * 3600);
  cache.put(day, String(count + 1), 86400);
  return '';
}

/** Keep a caught submission where the club can see it. Never throws: a failure here must not show. */
function holdSpam(p, reason) {
  try {
    var details = {};
    Object.keys(p).forEach(function (k) {
      if (/^(website|ft|format|next|sig|guardian_sig)$/.test(k)) return;
      details[k] = String(p[k]).slice(0, 300);
    });
    var lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      var sh = sheet(HELD_TAB, HELD_HEADERS);
      if (sh.getLastRow() > 5000) sh.deleteRows(2, 1000); // keep the tab from growing without end
      sh.appendRow([new Date(), clean(p.form), reason, clean(p.name || p.participant), clean(p.email), clean(JSON.stringify(details))]);
    } finally {
      lock.releaseLock();
    }
  } catch (e) {
    console.warn('holdSpam: ' + e);
  }
}

/** The answer a real visitor would get, so a bot cannot tell it was caught. */
function fakeOk(p, next) {
  if (p.form === 'booking') return json({ ok: true, kind: 'Held' });
  if (p.form === 'standby') return json({ ok: true, kind: 'Standby' });
  if (p.form === 'waiver') return json({ ok: true, signed: 0, people: 0 });
  if (p.form === 'etransfer') return json({ ok: false, error: 'Something went wrong.' });
  return redirect(next);
}

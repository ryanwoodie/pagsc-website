// Typed access to content/club-facts.yaml, the single source of truth for every fact.
// Every object is strict: a missing, extra or misspelled key fails the build.
import { z } from 'astro/zod';
import { parse } from 'yaml';
import raw from '../../content/club-facts.yaml?raw';

const url = z.url();
const price = z.number().nonnegative();

const membership = z.strictObject({ price: price, per: z.string(), who: z.string() });

const schema = z
  .strictObject({
    club: z.strictObject({
      name: z.string(),
      short_name: z.string(),
      founded: z.number().int(),
      status: z.string(),
      legal_name: z.string(),
      incorporation: z.string(),
      registry_entity_number: z.string().regex(/^\d+$/),
      registered_office: z.string(),
      mission: z.string(),
      fees_fund: z.array(z.string()).min(1),
      governance: z.string(),
      affiliations: z.array(z.string()).min(1),
    }),
    location: z.strictObject({
      airfield: z.string(),
      town: z.string(),
      highway: z.string(),
      entrance: z.string().regex(/^-?\d+\.\d+,-?\d+\.\d+$/),
      drive_times: z.strictObject({ prince_albert: z.string(), saskatoon: z.string() }),
      distance_note: z.string(),
      carpool_from: z.array(z.string()).min(1),
    }),
    contact: z.strictObject({
      email: z.email(),
      phone: z.string().regex(/^\(\d{3}\) \d{3}-\d{4}$/),
      facebook: url,
      instagram: url,
      whatsapp_group: z.url().regex(/^https:\/\/chat\.whatsapp\.com\//),
    }),
    links: z.strictObject({
      airfield_entrance: url,
      flying_schedule: url,
      membership_form: url,
      google_review: url,
      discovery_flight_payment: url,
      discovery_flight_group_payment: url,
      soar_manual_pdf: url,
      ground_school: url,
      winch_launch_videos: url,
      glider_flying_handbook: url,
      sac: url,
      category_4_medical_form: url,
      weglide: url,
      sac_youth_bursary: url,
      birch_hills_weather: url,
      cypa_forecast: url,
    }),
    discovery_flight: z.strictObject({
      price: price,
      group_price_each: price,
      group_minimum: z.number().int().positive(),
      duration_minutes: z.string(),
      launch: z.string(),
      launch_height_feet: z.number().int().positive(),
      max_weight_lbs: z.number().int().positive(),
      membership_required: z.boolean(),
      experience_required: z.boolean(),
      when: z.string(),
      weekdays: z.string(),
      season: z.string(),
      weather_cancellation: z.string(),
      prepaid_expiry: z.literal('none'),
      refund: z.string(),
      bring: z.array(z.string()).min(1),
      day: z.array(z.string()).min(1),
    }),
    booking: z.strictObject({
      first_start: z.string().regex(/^\d{2}:\d{2}$/),
      last_start: z.string().regex(/^\d{2}:\d{2}$/),
      minutes_per_person: z.number().int().positive(),
      max_group: z.number().int().positive(),
      days_ahead: z.number().int().positive(),
      early_window_minutes: z.number().int().positive(),
      season_open: z.boolean(),
      season_reopens: z.string(),
    }),
    waiver: z.strictObject({
      guardian_under: z.number().int().positive(),
    }),
    fees: z.strictObject({
      membership: z.strictObject({ regular: membership, junior: membership, youth_air_cadet: membership }),
      membership_notes: z.array(z.string()),
      winch_launch: price,
      glider_rental_per_hour: price,
      glider_rental_per_minute: price,
      instruction: price,
      typical_lesson_flight: z.strictObject({ minutes: z.number().positive(), cost: price, breakdown: z.string() }),
      payment: z.string(),
      guest_payment: z.string(),
    }),
    training: z.strictObject({
      start_age: z.union([z.literal('none'), z.number()]),
      solo_age: z.number().int(),
      licence_age: z.number().int(),
      flights_to_solo: z.string(),
      flights_to_solo_experienced: z.string(),
      who_can_learn: z.array(z.string()),
      steps: z.array(z.strictObject({ title: z.string(), text: z.string() })).length(5),
      flights_per_visit: z.string(),
      visit_hours: z.string(),
      licence_cost: z.string(),
      licence_cost_powered_hours: z.string(),
      first_visits: z.array(z.strictObject({ title: z.string(), text: z.string() })).length(3),
      after_first_visits: z.string(),
      come_regularly: z.string(),
    }),
    youth: z.strictObject({
      membership_price: price,
      bursary_sac: price,
      bursary_club_match: price,
      bursary_total: price,
      bursary_covers: z.string(),
      bursary_who: z.string(),
      bursaries_per_club: z.number().int().positive(),
      cadets: z.string(),
    }),
    power_pilots: z.strictObject({
      summary: z.string(),
      table: z.array(z.strictObject({ requirement: z.string(), from_scratch: z.string(), with_ppl: z.string() })),
      credit_back: z.strictObject({
        ppl_hours: z.number(),
        cpl_hours: z.number(),
        cpl_total_requirement_hours: z.number(),
      }),
    }),
    achievements: z.strictObject({
      longest_cross_country_km: z.number(),
      long_flight_hours: z.number(),
      world_distance_record_km: z.number(),
    }),
    badges: z.array(z.strictObject({ name: z.string(), detail: z.string() })).length(3),
    fleet: z
      .array(
        z.strictObject({
          name: z.string(),
          role: z.string(),
          description: z.string(),
          seats: z.number().int(),
          wingspan_m: z.number(),
          best_glide: z.string().regex(/^\d+:1$/),
          min_sink_ms: z.number(),
          empty_weight_kg: z.number(),
          introduced: z.number().int(),
        }),
      )
      .length(3),
  })
  // Figures that are stated twice in the file must agree.
  .refine((f) => f.youth.bursary_total === f.youth.bursary_sac + f.youth.bursary_club_match, {
    message: 'youth.bursary_total must equal bursary_sac + bursary_club_match',
  })
  .refine((f) => f.youth.membership_price === f.fees.membership.youth_air_cadet.price, {
    message: 'youth.membership_price must equal fees.membership.youth_air_cadet.price',
  })
  .refine((f) => Math.abs(f.fees.glider_rental_per_hour / 60 - f.fees.glider_rental_per_minute) < 0.001, {
    message: 'glider_rental_per_minute must be glider_rental_per_hour / 60',
  })
  .refine(
    (f) =>
      f.fees.typical_lesson_flight.cost ===
      f.fees.winch_launch + f.fees.typical_lesson_flight.minutes * f.fees.glider_rental_per_minute,
    { message: 'typical_lesson_flight.cost must equal one launch plus its minutes of glider time' },
  );

const result = schema.safeParse(parse(raw));
if (!result.success) {
  throw new Error(`content/club-facts.yaml is invalid:\n${z.prettifyError(result.error)}`);
}

export const facts = result.data;
export type Facts = typeof facts;

// ---- Formatting helpers. Pages format figures through these, never by hand. ----

/** $50, $0.50, $1,000 */
export function money(n: number): string {
  const whole = Number.isInteger(n);
  return '$' + n.toLocaleString('en-CA', { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 });
}

/** 2,000 */
export function num(n: number): string {
  return n.toLocaleString('en-CA');
}

/** "Weekends and holidays" -> "weekends and holidays" */
export function lcfirst(s: string): string {
  if (/^[A-Z]{2}/.test(s)) return s; // leave acronyms such as SAC alone
  return s.charAt(0).toLowerCase() + s.slice(1);
}

/** Discovery Flight facts */
export const df = facts.discovery_flight;
export const fees = facts.fees;

/** Glider time for the typical lesson flight, in dollars */
export const lessonGliderCost = fees.typical_lesson_flight.minutes * fees.glider_rental_per_minute;

/** "a $5 launch plus $5 of glider time" */
export const lessonBreakdown = `a ${money(fees.winch_launch)} launch plus ${money(lessonGliderCost)} of glider time`;

/** "25 minutes" -> "25 min" for tiles */
export function shortDuration(s: string): string {
  return s.replace(/\bminutes?\b/, 'min');
}

/** "Most students go solo after around 40 instructional flights; …" */
export const soloLine = `Most students go solo after ${facts.training.flights_to_solo} instructional flights. With previous aviation experience or a pilot licence, it can be as few as ${facts.training.flights_to_solo_experienced}.`;

/** "A Glider Pilot Licence typically costs $500 to $1,000 in launches and glider time…" */
export const licenceCostLine = `A Glider Pilot Licence typically costs ${facts.training.licence_cost} in launches and glider time, plus membership: about what ${facts.training.licence_cost_powered_hours} hours of powered flight training costs.`;

/** "1,500 feet" */
export const launchHeight = `${num(df.launch_height_feet)} feet`;

/** tel: link for the club phone */
export const telHref = 'tel:+1' + facts.contact.phone.replace(/\D/g, '');

/** Facebook page handle for display, e.g. PAGSC.Saskatchewan */
export const facebookHandle = new URL(facts.contact.facebook).pathname.replace(/\//g, '');

/** Instagram handle for display, e.g. pa.gliding */
export const instagramHandle = new URL(facts.contact.instagram).pathname.replace(/\//g, '');

/** "A, B and C" */
export function listJoin(items: string[]): string {
  if (items.length < 2) return items.join('');
  return items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];
}

// Every map points at the airfield entrance, not Google's general pin for the airport, which leads somewhere odd.

/** Google Maps link to the airfield entrance */
export const mapHref = facts.links.airfield_entrance;

/** Google Maps directions from a town to the airfield entrance */
export function directionsHref(from: string): string {
  return (
    'https://www.google.com/maps/dir/?api=1&origin=' +
    encodeURIComponent(`${from}, Saskatchewan`) +
    '&destination=' +
    encodeURIComponent(facts.location.entrance)
  );
}

/** Embeddable map centred on the airfield entrance (loaded only when the visitor asks for it) */
export const mapEmbedSrc =
  'https://www.google.com/maps?output=embed&z=15&q=' + encodeURIComponent(facts.location.entrance);

/** Between seasons (booking.season_open false) the pages lead with the standby list. */
export const seasonOpen = facts.booking.season_open;
/** Said between seasons, on the site and in the purchase email (OFF_SEASON_LINE in apps-script/Vouchers.gs). */
export const OFF_SEASON = `The flying season is over until ${facts.booking.season_reopens}, though the club opens a day now and then when the weather allows.`;

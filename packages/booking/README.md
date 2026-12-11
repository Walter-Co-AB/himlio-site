# @himlio/booking

Booking for a [Himlio](../site/README.md) site: visitors book a time, in the site's language,
without a separate booking service. It fits salons, tattoo studios, therapists and the like. A
feature package: only sites that need booking have it.

## Setting up

1. `npm install @himlio/booking` (its major version follows `@himlio/site`'s: it needs
   `@himlio/site` 2.x).
2. In `astro.config.mjs`, add it as an extension:

   ```js
   import { defineHimlioConfig } from '@himlio/site';
   import booking from '@himlio/booking';

   export default defineHimlioConfig({ himlio: { extensions: [booking()] } });
   ```

   That adds the booking plugin (Booking in the admin, the Booking block for rich text, its
   routes and MCP tools), the page at `/_booking` behind the links in its emails, and its
   maintenance on the platform's minute.

3. For a Booking section on pages (a site made from the starter), copy from
   `node_modules/@himlio/booking/site/`:
   - `BookingSection.astro` to `src/components/blocks/`, registered in `MarketingBlocks.astro`
     as `marketing_booking: BookingSection` (and exported from `blocks/index.ts`);
   - `booking_section.json` to `src/model-migrations/` as the next number
     (`NNNN_booking_section.json`): the block type, allowed on pages;
   - `booking.css` into `src/styles/forms.css`.

   Then adapt the section to the site's design.

4. Add booking to the site's privacy policy (see "Personal data" below).

Data lives in EmDash's plugin storage under the plugin id `himlio-booking`, so it survives
moving between versions, and moving from `@himlio/site` 1.x, which had booking built in.

## What it does

- **Language**: everything visitors read (the form, its messages, the emails to them and the
  link pages) is in the site's language, `locale` in `himlio.json`: Swedish for `sv`, English
  otherwise (`src/strings.ts`, also `@himlio/booking/text`). Code, admin and the
  business's notifications are English.

- **Services**: name, length, buffer after each booking, price (fixed or "from"), up to 5
  questions in the form (e.g. placement and size for a tattoo), a cancellation deadline in
  hours, and a mode: **instant** (booked at once) or **request** (the business approves or
  declines each one; the time is held up to 72 hours, then the request lapses and the visitor is
  told).
- **Staff and resources**: people, chairs or rooms. Each can have its own working hours (or the
  site's opening hours), time off, services, own lengths per service, its own calendar in and
  its own feed out. Visitors pick one or "anyone" (whoever is free). A site without
  resources books the business as a whole; bookings made before resources were added block
  everyone.
- **Opening hours**: per weekday, dates with other hours or closed (they apply to everyone),
  step between start times, minimum notice and how far ahead people can book. Times are
  Europe/Stockholm, across daylight saving changes; lengths, buffers and times on whole 5 minutes.
- **Admin**: Bookings (a week of bookings and blocked time, filter by person, requests to answer
  with approve/decline, details with answers, cancel with or without emailing the visitor,
  block time for everyone or one person) and Booking settings (services, staff and resources,
  opening hours, notifications, calendars and feeds).
- **On a page**: a Booking section (`marketing_booking`, see "Setting up" below; the section's
  service by name, or empty to let the visitor choose), a Booking block in rich text (service
  and person optional), or in code `import { Booking } from '@himlio/booking/components'` and
  `<Booking service="Haircut" resource="Anna" />` (both optional, by name or id). The contact
  fields use the Forms classes (`.ec-form-*`), so a site's form styles apply; the picker uses
  `.hb-booking-*`, and the picked date and time take `--hb-booking-selected` /
  `--hb-booking-on-selected`. Needs JavaScript.
- **One step or two**: with Cloudflare Turnstile (`himlio.json` `turnstile.site_key` and the
  Worker secret `TURNSTILE_SECRET`, both set by the platform), the form has a bot check and the
  booking counts at once. Without it, or if the check fails, the visitor confirms by a link in
  an email within 30 minutes (or later, if the time is still free). Tokens must be for the
  request's hostname; Cloudflare's test keys work only on localhost.
- **After booking**: the visitor gets a confirmation with an .ics file and links to cancel and
  to move the booking (a page at `/_booking` lists free times with the same person), until the
  service's deadline; the customer gets a notification with an .ics file, and notices when a
  visitor cancels or moves. Reminders go out a day before (not for bookings made or moved less
  than 36 hours ahead). A booking can be moved at most 3 times this way.
- **No double bookings**: every 5 minutes a booking keeps busy (length and buffer) is stored
  once per resource, create-if-absent, so of two overlapping bookings only one is made.
- **Calendars**: secret iCal feeds of the bookings (all, and per person) to subscribe to in any
  calendar app, and calendars in: the business's (blocks everyone) and each person's (blocks
  that person), read every 5 minutes; only busy times are kept, never what the events are;
  recurring events included, events marked free ignored.
- **Notifications** go to the addresses set in the booking settings, or else `himlio.json`
  `forms.notify`, with Reply-To set to the visitor. Emails to visitors have Reply-To
  `himlio.json` `email.reply_to` when it is set (none otherwise). Emails are sent through the
  platform's `EMAIL` binding with the .ics attached; without `email.from` in `himlio.json` they
  are written to the log.
- **Abuse protection**: Turnstile when on, a honeypot, at most 5 bookings per IP address an
  hour, 5 per email address a day, 3 upcoming per email address, 30 unconfirmed per site an
  hour. The first email to an unproven address contains nothing the visitor typed.
- **Retention**: bookings are deleted 12 months after the appointment; unconfirmed,
  declined and lapsed ones after 30 days. Blocked time is deleted a year after it ends.
- Maintenance (expiring holds and requests, reminders, deletion, reading calendars) runs on the
  platform's minute cron, every 5 minutes.
- Not yet: SMS reminders, payments and deposits.

## Personal data

For the site's privacy policy. What booking stores: the visitor's name, email address, phone
number if given, what they booked and their answers to the service's questions. It is used to
manage the booking (confirmation, reminders, changes, reaching the visitor); the legal basis is
the agreement made when booking. Bookings are deleted 365 days after the appointment, and
requests or bookings that were never confirmed after 30 days. With Turnstile, the booking form
uses Cloudflare Turnstile against spam (see the platform's
[docs/personal-data.md](../site/docs/personal-data.md)).

In Swedish, as a starting point:

> ### När du bokar
>
> När du bokar en tid får vi ditt namn, din e-postadress, ditt telefonnummer om du anger det, vad
> du bokade och det du skriver till oss. Vi använder det för att hantera bokningen: bekräfta den,
> skicka påminnelser och ändringar och kunna nå dig. Den rättsliga grunden är avtalet du ingår
> med oss när du bokar.
>
> Vi raderar en bokning 365 dagar efter besöket, och en förfrågan eller bokning som aldrig
> bekräftades efter 30 dagar.

## AI connectors (MCP)

Scope `mcp:tools:himlio-booking` or `mcp:tools` (the platform keeps them turned on):
`himlio-booking__list_services`, `__save_service`, `__delete_service`, `__list_resources`,
`__save_resource`, `__delete_resource`, `__get_schedule`, `__update_schedule`,
`__list_blocked_time`, `__block_time`, `__unblock_time` (writes: admins), `__list_bookings`,
`__get_booking` (editors and up), `__approve_booking`, `__decline_booking` and
`__cancel_booking` (admins). The notification addresses, calendar addresses and feed
addresses can't be read or set by connectors.

## Entry points

A site imports `@himlio/booking` (the extension, in `astro.config.mjs`), `@himlio/booking/components`
(`<Booking />`) and `@himlio/booking/text` (the visitor texts); they follow semver. The rest
(`/plugin`, `/astro`, `/admin`, `/client`, `/middleware`, `/minute`) is for the platform and
EmDash to load: internal.

## Licence

MIT.

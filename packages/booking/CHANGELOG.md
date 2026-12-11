# Changelog

## 1.0.0

Booking moved out of `@himlio/site` (where it was built in until 1.21.0) into its own package,
for the sites that need it. Same plugin id (`himlio-booking`) and data; nothing else changed.

### Sites

- A site that uses booking: `npm install @himlio/booking`, add `booking()` to
  `himlio.extensions` in `astro.config.mjs`, and change imports from `@himlio/site/booking` to
  `@himlio/booking/components` and from `@himlio/site/booking/text` to `@himlio/booking/text`.

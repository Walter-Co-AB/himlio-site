# Personal data on a Himlio site

What the platform (`@himlio/site`) does with visitors' personal data, for whoever writes a
site's privacy policy. The platform doesn't write or show a policy: each site has its own page
(the starter links to `/integritetspolicy` or `/privacy-policy` in the footer once that page is
published), and the company is responsible for what it says. Feature packages document their
own part (booking: the `@himlio/booking` README).

## What the platform does

| Feature                           | Personal data                                                                                                                      | Kept                                                                                              | Notes                                                                                                                                   |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Forms (when the site has a form)  | What the visitor writes: usually name, contact details and a message. Emailed to the form's recipients.                            | Each form's retention in the admin (Forms → the form → Settings); the platform caps it at a year. | No autoresponder: the platform never emails the visitor.                                                                                |
| Spam protection (`turnstile` set) | Cloudflare Turnstile checks the visitor's browser and connection, on forms set to use it.                                          | Not kept by the site.                                                                             | No advertising cookies, no tracking across sites. Legal basis: legitimate interest (protecting the site).                               |
| Statistics (`analytics` set)      | Cloudflare Web Analytics counts visits.                                                                                            | In Cloudflare, aggregated.                                                                        | No cookies, no IP address stored, no tracking across sites.                                                                             |
| Cookies                           | Only what the site needs to work: the admin's sign-in session (editors only) and choices a visitor makes on the page (e.g. theme). | The admin session: 30 days.                                                                       | None for tracking or advertising, so no cookie banner is needed. A site that adds third-party embeds, fonts or trackers must ask first. |
| Hosting and email                 | Everything above passes through Cloudflare, which hosts the site and sends its email.                                              |                                                                                                   | Cloudflare is the processor (data processing agreement); it may process data outside the EU/EEA under the EU–US Data Privacy Framework. |

## A starting point, in Swedish

The text the platform generated until 2.0.0, for a site with a form, Turnstile on forms and
statistics. Adapt it to what the site actually uses (leave out what it doesn't) and to anything
else the company does, and let the company read it before publishing. Sites that had the
generated policy got it as ordinary text on their page when they upgraded to 2.0.0.

> ### Vem som ansvarar
>
> &lt;Företaget&gt; (organisationsnummer &lt;org.nr&gt;) är personuppgiftsansvarig för de
> personuppgifter som hanteras på den här webbplatsen. Du når oss på &lt;e-post&gt;.
>
> ### När du kontaktar oss
>
> När du skickar ett meddelande via ett formulär på webbplatsen får vi det du skriver, oftast
> ditt namn, dina kontaktuppgifter och ditt meddelande. Vi använder det för att svara dig och
> följa upp ditt ärende, med stöd av vårt berättigade intresse av att kunna svara den som
> kontaktar oss.
>
> Vi sparar meddelandet så länge vi behöver det för att hantera ditt ärende. Det raderas
> automatiskt ungefär 365 dagar efter att det kom in.
>
> ### Skydd mot skräppost
>
> För att stoppa automatisk skräppost använder våra formulär Cloudflare Turnstile, som
> kontrollerar uppgifter om din webbläsare och anslutning för att skilja människor från robotar.
> Den använder inga kakor för reklam och följer dig inte mellan webbplatser. Den rättsliga
> grunden är vårt berättigade intresse av att skydda webbplatsen mot missbruk.
>
> ### Besöksstatistik
>
> Vi räknar besök med Cloudflare Web Analytics för att se hur webbplatsen används. Den använder
> inga kakor, sparar inte din IP-adress och följer dig inte mellan webbplatser, så vi kan inte
> se vem du är i statistiken.
>
> ### Kakor (cookies)
>
> Webbplatsen använder bara kakor som behövs för att den ska fungera, till exempel för att hålla
> de som redigerar webbplatsen inloggade eller för att komma ihåg ett val du gjort på sidan. De
> används inte för att spåra dig eller för reklam.
>
> ### Vilka som hjälper oss
>
> Webbplatsen drivs på Cloudflare, som också skickar våra e-postmeddelanden. Cloudflare
> behandlar uppgifter för vår räkning enligt ett personuppgiftsbiträdesavtal och kan behandla dem
> utanför EU/EES med stöd av EU:s och USA:s ramverk för dataskydd (Data Privacy Framework). Vi
> säljer inte personuppgifter och lämnar inte ut dem till någon för deras egna syften.
>
> ### Dina rättigheter
>
> Du har rätt att få veta vilka personuppgifter vi har om dig och få en kopia av dem, att få
> felaktiga uppgifter rättade, att få uppgifter raderade och att invända mot eller begränsa hur vi
> använder dem. Kontakta oss för att använda dina rättigheter.
>
> Om du tycker att vi hanterar dina personuppgifter fel kan du klaga hos
> Integritetsskyddsmyndigheten (IMY), imy.se.

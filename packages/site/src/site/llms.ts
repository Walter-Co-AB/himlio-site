// llms.txt (https://llmstxt.org): a short Markdown summary of the site for AI assistants that
// answer questions about the business: what it is, how to reach it, its pages and latest news.
// Built from what the admin holds; nothing for the site to write. Pure; served by the platform
// middleware (../runtime/llms.ts).
import type { ContactDetails } from '../runtime/contact.js';

export interface LlmsInput {
  name: string;
  description?: string;
  origin: string;
  lang: 'en' | 'sv';
  contact: ContactDetails;
  pages: { title: string; path: string }[];
  posts: { title: string; path: string; excerpt?: string }[];
  feedPath: string;
}

const TEXT = {
  en: {
    contact: 'Contact',
    pages: 'Pages',
    news: 'News',
    feed: 'All news as a feed',
    phone: 'Phone',
    email: 'Email',
    address: 'Address',
    org: 'Company registration number',
    hours: 'Opening hours',
  },
  sv: {
    contact: 'Kontakt',
    pages: 'Sidor',
    news: 'Nyheter',
    feed: 'Alla nyheter som flöde',
    phone: 'Telefon',
    email: 'E-post',
    address: 'Adress',
    org: 'Organisationsnummer',
    hours: 'Öppettider',
  },
};

/** One line: Markdown link text can't hold brackets or line breaks. */
const line = (s: string) => s.replace(/\s+/g, ' ').replace(/[[\]]/g, '').trim();

export function llmsTxt(input: LlmsInput): string {
  const t = TEXT[input.lang];
  const url = (path: string) => `${input.origin}${path}`;
  const out = [`# ${line(input.name)}`, ''];
  if (input.description) out.push(`> ${line(input.description)}`, '');
  const c = input.contact;
  const contact = [
    c.phone && `- ${t.phone}: ${line(c.phone)}`,
    c.email && `- ${t.email}: ${line(c.email)}`,
    c.address && `- ${t.address}: ${line(c.address.replace(/\n/g, ', '))}`,
    c.opening_hours && `- ${t.hours}: ${line(c.opening_hours.replace(/\n/g, '; '))}`,
    c.org_number && `- ${t.org}: ${line(c.org_number)}`,
  ].filter(Boolean) as string[];
  if (contact.length) out.push(`## ${t.contact}`, '', ...contact, '');
  if (input.pages.length)
    out.push(
      `## ${t.pages}`,
      '',
      ...input.pages.map((p) => `- [${line(p.title)}](${url(p.path)})`),
      ''
    );
  if (input.posts.length)
    out.push(
      `## ${t.news}`,
      '',
      ...input.posts.map(
        (p) => `- [${line(p.title)}](${url(p.path)})${p.excerpt ? `: ${line(p.excerpt)}` : ''}`
      ),
      `- [${t.feed}](${url(input.feedPath)})`,
      ''
    );
  return out.join('\n');
}

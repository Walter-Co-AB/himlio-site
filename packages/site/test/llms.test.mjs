import assert from 'node:assert/strict';
import { test } from 'node:test';
import { llmsTxt } from '../dist/site/llms.js';

const input = {
  name: 'Peter Rylander',
  description: 'Mingel-DJ, konferencier\noch underhållare',
  origin: 'https://peterrylander.se',
  lang: 'sv',
  contact: { email: 'bokning@peterrylander.se', address: 'Gatan 1\n123 45 Stad' },
  pages: [
    { title: 'Hem', path: '/' },
    { title: 'Bröllop [fest]', path: '/brollop' },
  ],
  posts: [{ title: 'Nytt program', path: '/nyheter/nytt', excerpt: 'Våren 2027' }],
  feedPath: '/nyheter/rss.xml',
};

test('llms.txt: name, description, contact, pages and news, in the site language', () => {
  const text = llmsTxt(input);
  assert.match(text, /^# Peter Rylander\n\n> Mingel-DJ, konferencier och underhållare\n/);
  assert.match(
    text,
    /## Kontakt\n\n- E-post: bokning@peterrylander.se\n- Adress: Gatan 1, 123 45 Stad\n/
  );
  assert.match(text, /- \[Hem\]\(https:\/\/peterrylander.se\/\)/);
  assert.match(text, /- \[Bröllop fest\]\(https:\/\/peterrylander.se\/brollop\)/);
  assert.match(text, /- \[Nytt program\]\(https:\/\/peterrylander.se\/nyheter\/nytt\): Våren 2027/);
  assert.match(text, /\[Alla nyheter som flöde\]\(https:\/\/peterrylander.se\/nyheter\/rss.xml\)/);
});

test('empty sections are left out', () => {
  const text = llmsTxt({ ...input, lang: 'en', contact: {}, posts: [], description: undefined });
  assert.doesNotMatch(text, /Contact|News|>/);
  assert.match(text, /## Pages/);
});

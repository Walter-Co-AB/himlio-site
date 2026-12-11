// The head tags for the web app manifest and home-screen icon (../app.ts), on every public page
// when the site has the app option. Pure: runs in the Worker.
export function appHead(themeColor: string): string {
  return [
    '<link rel="manifest" href="/manifest.webmanifest">',
    '<link rel="apple-touch-icon" href="/apple-touch-icon.png">',
    `<meta name="theme-color" content="${themeColor}">`,
  ].join('\n');
}

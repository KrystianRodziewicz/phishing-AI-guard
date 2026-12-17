import { defineConfig } from 'wxt';

// See https://wxt.dev/api/reference/wxt/interfaces/inlineconfig.html
export default defineConfig({
  manifest: {
    name: 'Phishing AI Guard',
    description: 'Checks web pages for signs of phishing, right in your browser.',
    // activeTab: access to the current tab's URL only after the user clicks
    // the extension icon. No access to history or other tabs.
    // scripting: lets us run a small read-only function on that tab
    // (forms, hidden text) only when the user opens the popup.
    // storage: keeps the list of recent checks in this browser only
    // (cleaned address, risk level and time). Never sent anywhere.
    permissions: ['activeTab', 'scripting', 'storage'],
  },
});

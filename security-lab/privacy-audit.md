# Privacy audit of the extension

State from 2026-12-12, `main` after PR #15, #17 and #19.
We checked `wxt.config.ts`, the built `manifest.json`, the code in `extension/`
and `security-lab/`, and the built code in `.output/chrome-mv3`.

## Short version

The extension does not read passwords or anything you type into forms.
It does not send anything and it does not save anything.
One thing needs fixing: a script on Google pages that we don't need.

## What we checked

| Question | Answer | Where |
|---|---|---|
| Which permissions? | only `activeTab` and `scripting` | `wxt.config.ts` |
| Access to all pages (`host_permissions`, `<all_urls>`)? | no | manifest |
| Does it read passwords or form values? | no | see the next table |
| Does it send anything? | no | no `fetch`, `XMLHttpRequest`, `sendBeacon` or `WebSocket` in our code |
| Does it save anything? | no | no `storage`, `localStorage`, cookies or history |
| Can text from a page put HTML into the popup? | no | page text goes through `textContent`, `innerHTML` is used only for a fixed template |
| Does it run on a page without a click? | no, except point 1 below | `activeTab` works only after you open the extension |

There is one `fetch` in the built code. It is added by Vite (modulepreload)
and it only loads files of the extension itself.

## What it reads after you click "Check this page"

| What | Code |
|---|---|
| the address of the tab | `extension/lib/active-tab.ts` |
| the page title and the name the page gives itself | `extension/lib/page-info.ts` |
| form structure: is there a password field, `action` and `method` | `collectFormsInPage` |
| text hidden from people and HTML comments, up to 50 texts with 300 characters each | `collectHiddenTextsInPage` |

Login data, the query (`?`) and the fragment (`#`) are removed from the address
before the popup shows it, because tokens can be there.
Form warnings also keep only the host and the path.

Warnings about hidden text are different. They keep up to 120 characters
of that text exactly as it is on the page. It stays inside the popup
and the popup does not show it, but remember this before adding history.

## To fix

1. **Script on Google pages.** `extension/entrypoints/content.ts` is left over
   from the WXT template. Because of it the manifest has `content_scripts`
   for `*://*.google.com/*`. The script only prints "Hello content.",
   but it runs without a click and Chrome can show a warning about access
   to google.com. Deleting the file is enough. `components/counter.ts`
   and `assets/typescript.svg` are also from the template.
2. **Company name given by the page.** The popup shows "Company name: ..."
   from `og:site_name`. A phishing page can write "DemoBank" there.
   Better: if the name has a brand from our list and the host is not
   its domain, show a `brand_mismatch` warning.
3. **Long titles.** The title and the name have no length limit.
   We could cut them to about 100 characters.

## Already fixed

- The address field showed the full address with tokens after `?` and `#`.
  Since PR #15 it shows the cleaned address.

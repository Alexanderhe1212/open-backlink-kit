# SEO & GEO Auditor 3.4

## Short description

Review SEO, GEO and answer evidence on public pages. Compare static HTML and DOM, save a baseline locally and export a plan.

## Listing copy

Open a public page and select the extension. The review shows how the source HTML compares with rendered content. Open a signal to see the element involved, limits of the test, a possible change, how to verify it and how to undo it. Use the Chinese or English interface.

The 13 checks cover public access, metadata, headings, canonical links, useful source text, answer structure, JSON-LD, citations, images, crawler policy and the mobile viewport. When a response is blocked or incomplete, the extension flags missing evidence. The scores are independent diagnostics. Use your own analytics and URL inspection data to assess actual outcomes.

Save a comparison on this device if you want to repeat the checks after an update. Review changes, undo a replacement or clear the saved baseline. You can export a review card, proposed changes and a plan. A site scan checks a sample of public pages on the same origin.

## Privacy and permissions

- `activeTab` lets the popup inspect the active page following the user's action.
- `scripting` runs packaged code to count rendered elements and compare them with an anonymous document response. There is no remotely loaded executable code.
- The audit requests public documents and crawler policy from the selected origin. A site sample can also request sitemaps and pages there. Requests omit credentials and the referrer. A destination server can observe requests. Use public pages without sensitive parameters.
- The popup stores interface preferences and optional device-local comparisons. A comparison uses a page digest, date, score and rule results. A digest is a lookup key. Treat the local device as private.
- There is no extension account or external AI submission. The optional goal stays in the popup until included in a user-requested local export. Review exports and copied text before sharing. Following a documentation or BuyerNova link opens an external website.
- Opening a restricted page, account or login screen may prevent inspection. Leave the site's access controls intact.

## Distribution checklist for maintainers

1. Check package, MCP and manifest versions. Run `npm test`. Load the unpacked ZIP contents into a clean Chromium test profile. Verify the two permissions and verify imports in a restricted response.
2. The Chromium archive contains the manifest, popup HTML/CSS, seven JavaScript modules and three PNG icons at its root. Use the alternate manifest for Firefox. Keep local state, sample leads, repository settings, tests and other manifests outside store archives.
3. A push to main runs CI. A published GitHub release or manual dispatch can submit both configured store packages. Verify rights, store records and the exact release scope before either action.
4. The existing workflow reads Chrome OAuth settings and optionally `CHROME_PUBLISHER_ID` for API v2. A failed v2 call stops that submission. There is no automatic retry through another API. Review the [Chrome migration guide](https://developer.chrome.com/docs/webstore/api/migration) for legacy accounts. Use the [upload](https://developer.chrome.com/docs/webstore/api/reference/rest/v2/media/upload), [status](https://developer.chrome.com/docs/webstore/api/reference/rest/v2/publishers.items/fetchStatus) and [publication](https://developer.chrome.com/docs/webstore/api/reference/rest/v2/publishers.items/publish) references when configuring a publisher.
5. For Edge, follow the [official submission API reference](https://learn.microsoft.com/en-us/microsoft-edge/extensions/update/api/addons-api-reference). Package upload and submission creation have different operation IDs. A missing receipt or timeout requires inspection before retrying.
6. Read the outcome for each store. A skipped store has no submission. A pending review is a receipt. Confirm the live version independently on the public listing before announcing availability.

### Toolbar sizing and upgrade checks

Use a clean Chrome for Testing profile and unpack the candidate archive. Open a public test page and invoke the toolbar action on the active tab. Check the popup itself. A regular tab with a preselected viewport misses Chrome's initial sizing pass.

- At normal zoom with enough screen space, the initial popup should be 504 CSS pixels wide. Check that all five views are accessible without horizontal scrolling. Test 320, 360 and 430 pixel panels separately.
- Use synthetic old history and goal entries for upgrade testing. The new comparison starts empty. Save, replace and undo a comparison, then ensure a concurrent change is preserved.
- Verify all four exports with non-sensitive data. A blocked response must show unknown results, disable the score image and leave the previous comparison intact.

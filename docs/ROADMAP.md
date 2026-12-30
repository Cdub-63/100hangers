# Roadmap and board

The live board is the GitHub Project for this repo. Issues are defined in code in [`.github/backlog.json`](../.github/backlog.json) and created with `scripts/sync-backlog.sh OWNER/REPO`. Add new work there or straight in GitHub; both are fine.

Ideas that aren't planned yet live on the [wish board](WISHLIST.md).

Board columns: **Backlog → Next → Doing → Done.** Keep one card in Doing at a time.

## Phase 1: Inventory (now)

Done when every hanger is in and the counter matches the real closet. Each step is about an evening.

| # | Step | Area |
| --- | --- | --- |
| 1 | Create the Supabase project and push the schema | backend, infra |
| 2 | Turn on email sign-in and create your account | backend |
| 3 | Prove the cap with a database test | backend, infra |
| 4 | Run the app locally against your Supabase project | app |
| 5 | Deploy to GitHub Pages and add it to your iPhone home screen | infra |
| 6 | Sign in from the app | app |
| 7 | Closet grid with the live counter | app |
| 8 | Capture: snap a photo and save a new hanger | app |
| 9 | Rapid capture: 10 photos in a row | app |
| 10 | Item detail: view and edit | app |
| 11 | Remove an item and log how it left | app |
| 12 | Cap nag and the "closet is full" block | app |
| 13 | Capture every hanger you own | data |
| 14 | Enrich the details over a few sittings | data |

Already done in the starter: the Phase 1 schema (photo-only add, Strict/Flex +10 cap, exit logging, tag size plus US size, RLS, private photo bucket), the PWA shell, CI, and the Pages deploy workflow.

## Later phases (epics, broken up when their turn comes)

2. **Categories:** a category tree, assign every item, filter the grid.
3. **Shopping check and outfits:** "do I already own this?" in a store, then an outfit creator, then upgrade suggestions: the next piece that unlocks the most new outfits, checked against the cap.
4. **Condition, replacements and exit paths:** wear tracking, replacements, donate, resell, give away.
5. **Marketplace:** a separate product. Last, if ever.
6. **Final form: avatar and smart outfits.** A 3D avatar of you that you dress from your real closet, to see how outfits fit together. Outfit picks based on weather and your calendar. Pack for a trip: outfits per day from trip length, plans and the destination forecast, plus a packing checklist. A personal stylist: rate an outfit, what goes with this, what am I missing. Wear history: past outfits, most and least worn pieces.

**Wardrobe beyond hangers (future):** shoes, socks (crew, quarter, no-show, colors), accessories, undershirts and tanks, workout clothes and underwear are part of the wardrobe and feed outfits and the avatar, but don't count toward the cap. In your words: "100 hangers is like about closet space," so only things you hang count. No shoe size needed.

Right now the focus stays on inventory. Phase 6 is the north star, so earlier choices shouldn't block it.

## Beyond the phases: if it gets traction

These are stages, not dates. Each one starts only when the one before it gives a reason to.

- **Before others can upload: photo checks.** Screen every photo before it's saved, so only appropriate clothing photos get in. In your words: "I wouldn't want anything like say sexual or inappropriate to be uploaded on this app." Photos also don't need perfect light, because the avatar wears a generic version of each item (a white tee, slim or loose fit) read from the photo.
- **Ship to stores:** App Store and Google Play, plus the web app. The PWA covers the web, and a native or cross-platform client covers the stores, all on the same backend.
- **Scale the infrastructure:** only when real users strain the simple setup. Paid Supabase first, then AWS or your own k3s cluster. See [ADR 0004](adr/0004-personal-first-scale-on-traction.md).
- **Monetize, maybe:** decide once there are users. Paid features would sit on top of what already works for you.

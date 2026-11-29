NEO ILMA V3.5.5 — HOME EXPLORATION & STABILITY CHECKPOINT
==========================================================

Baseline: V3.5.4 (user verified 12/12).
This is a frontend-only release. Google Sheet and Apps Script are unchanged.

WHAT CHANGED
------------
1. Prominent Pencarian Bebas shortcut on the DASHBOARD MAIN PAGE.
   - Positioned between Kelas Anak Saya and Subject Home / Resource View.
   - Dark violet exploration identity + yellow action, distinct from blue
     everyday learning navigation.
   - Compact variant avoids overpowering the daily learning journey.
   - Visible without selecting a subject; works when the parent already
     has an active class.

2. First-time / no-active-class users can EXPLORE WITHOUT CLASS.
   - V3.3 class-selection dialog is still the normal daily journey gate.
   - A separate, clearly labeled Pencarian Bebas link is now inside the
     dialog, so curious visitors do not need to create a class profile.
   - Opens ?mode=free in a NEW TAB; original class dialog remains untouched.
   - Dialog scrolls within the viewport on mobile.

3. Existing Pencarian Bebas shortcut BELOW the resource list remains.
   - Both placements reuse FreeSearchShortcut with unique DOM IDs.
   - href is built by buildFreeSearchUrl()
   - target=_blank and rel=noopener noreferrer everywhere.

4. Resource-view pagination text standardized into Indonesian.

PRESERVED FEATURES
------------------
- V3.5.1: historical-class subject catalog, empty subjects, semester scope.
- V3.5.2: historical offer on last page or empty subject, new tab filters.
- V3.5.3: return to Subject Home and scroll/focus behavior.
- V3.5.4: global free search page, multi-keyword AND, all classes/years,
  shared grade, filters, sorting, URL, pagination, saved class isolation.
- DataFreshnessBar remains above the learning flow; DashboardStats at bottom.
- No API / GAS / database migration.

TESTS
-----
From the root project with dependencies installed:
  npm install
  npm test
  npm run lint
  npm run build

MANUAL ACCEPTANCE
-----------------
1. With active 5 Inter on main page, see Pencarian Bebas card below
   Kelas Anak Saya and before Subject Home / Resource View.
2. Click that top card: new tab opens ?mode=free, defaults to All.
3. Original tab remains on 5 Inter and chosen subject (if any).
4. Scroll to bottom of resource page; old free-search CTA remains.
5. Clear the family class key; reload: class dialog opens. Pencarian
   Bebas link visible without selecting class; opens new tab correctly.
6. Mobile: dialog content can scroll and controls are reachable.
7. Free tab search, filters, sorting, pagination, historical offers,
   returning to Subject Home, and family class switches still work.
8. Build and browser Console clean.

KNOWN FOLLOW-UP ITEMS (NOT CHANGED IN THIS RILIS)
-------------------------------------------------
- Network payload still downloads the full MASTER dataset; V3.6 will
  introduce contextual backend fetch/cache.
- DataFreshnessBar timestamp represents successful sync, not true
  content creation time.

DO NOT SHARE local .env.local FILES. No such file was present in the
baseline ZIP, and no credentials were created.

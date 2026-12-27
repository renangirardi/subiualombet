## Proposal: Cleanup that moves focus tells a closing from a page being left

**Guild**: UX/Frontend
**Context**: the announcement of `pick-announcement` gave the focus back in the effect cleanup that
ran as its dialog was removed. Leaving the page with it open ran the same cleanup, which moved the
focus to the heading of the next page.
**Proposed rule**: code that moves focus as a component goes away does it only while the page it
belongs to is still there, for example while an element of that page that outlives the component is
still in the document. Leaving a page with the component open is checked too.
**Evidence**: subiualombet, `pick-announcement` review, 2026-12-26.
**Generalization test**: any app with client-side navigation removes components both when they
close and when their page is left, and frameworks run the same cleanup for both.
**Status**: open

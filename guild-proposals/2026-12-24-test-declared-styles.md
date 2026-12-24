## Proposal: Test visual rules by reading the stylesheet; check layout by hand

**Guild**: Testing/QA
**Context**: The test DOM applies no CSS Modules and no layout, so color pairs, focus rings and
image cropping cannot be seen by a rendering test.
**Proposed rule**: A visual criterion the test DOM cannot render gets a test of what the stylesheet
declares (color pairs used, outlines, undefined variables), plus a recorded by-hand check in a real
browser. Such a test is never reported as proof of the rendered result.
**Evidence**: subiualombet, `/quest-forge visual-theme`, 2026-12-24. In review, a `font`
shorthand, `outline-color` and `border-top` passed tests that read one property name: read every
shorthand and longhand, in every rule. Again in `/quest-forge welcome-illustration`: a placement
test read one of the two stylesheets styling one element, so `position` or `opacity` in the other
passed: read every stylesheet that styles the element.
**Generalization test**: Any Quest with a styled UI and a test DOM without a rendering engine meets
this.
**Status**: open

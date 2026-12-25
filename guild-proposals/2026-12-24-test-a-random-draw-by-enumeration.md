## Proposal: Test a random draw by enumeration

**Guild**: Testing/QA
**Context**: The Brief of `draft-order` needed a checkable criterion for "a random order". Running
the draw many times and counting gives a test that is slow, or fails now and then, and still misses
a small bias. No Guild says how to test randomness.
**Proposed rule**: A function that draws at random takes its source of random whole numbers as a
parameter. When the possible answers are few, a test runs all of them and checks that every result
comes out equally often. A second test checks which source the app passes: a cryptographic one when
the result matters to its users. No test depends on chance.
**Evidence**: subiualombet, `/quest-forge draft-order`, 2026-12-24
**Generalization test**: Any Quest that shuffles, draws a winner, samples or assigns at random meets
the same choice between an unreliable test and none.
**Status**: open

// A test page (TestPage.jsx) registers a "save my current answers" function
// here while a test is in progress, and clears it when the test finishes or
// unmounts. Anything that can trigger an automatic logout (idle-timeout,
// manual logout) reads this before tearing down the session, so answers for
// already-attended questions are submitted instead of being discarded.
const activeTestSession = { current: null };

export default activeTestSession;

#!/bin/sh
# Production build, unit and browser tests. Run under the factory lock.
npm run lint && npm run types && npm test && npm run build && npx playwright test

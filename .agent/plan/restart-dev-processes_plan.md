# Restart development processes automatically

1. Add explicit Web, H5, and backend port variables plus a shared Make function that terminates the process listening on a given port.
   - Verify: `make -n web`, `make -n h5`, and `make -n server` show the matching port cleanup before each start command.
2. Invoke the cleanup function from the existing `web`, `h5`, and `server` targets without changing their start commands.
   - Verify: Makefile syntax parses successfully and dry-run output preserves the existing frontend/backend commands.

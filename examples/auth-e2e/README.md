# End-to-end authentication examples

The backends behind the "End-to-end implementation" lessons in the Authentication topic: TypeScript with Better Auth, and Python with FastAPI.

The code lives in each lesson's `code/` folder, so the page and the tests always show the same thing. `check.sh` copies it here, installs the pinned dependencies, runs the tests in `node/test` and `python/tests`, and records the result next to the listing.

```sh
sh examples/auth-e2e/check.sh          # every set in sets.txt
sh examples/auth-e2e/check.sh server   # one set
```

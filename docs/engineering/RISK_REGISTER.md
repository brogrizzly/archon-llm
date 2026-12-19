# Risk & blocker register

| ID | Risk / blocker | Evidence and affected scope | Likelihood / impact (or unknown) | Owner | Mitigation / next check | Status | Commit / issue |
| --- | --- | --- | --- | --- | --- | --- | --- |
| R-001 | Deployment privacy and host retention not verified | Source inspection is not a live network audit | unknown | Maintainer | Inspect served routes, logs, requests and consent with synthetic inputs | Open | Baseline audit |
| R-002 | GitHub / Replit divergence unknown | Replit read-only audit timed out; local Git TLS verification failed | unknown | Maintainer | Inspect both heads and working tree before merging; no destructive sync | Blocked | Baseline audit |
| R-003 | Physical accessibility and energy unmeasured | No physical-device run in this audit | unknown | Maintainer | Record actual device measurements and assistive-technology checks | Open | Baseline audit |

For temporary fixes, identify the debt, refactor trigger and owner. Close only with evidence.

# How Raahat makes a decision

## Architecture

```mermaid
flowchart LR
    B[Coordinator and volunteer browsers] -->|HTTP| A[API Gateway HTTP API]
    A --> L[Python Lambda]
    L -->|Serve built React UI| B
    L --> P[NetworkX minimum-cost flow]
    L -->|Boto3 GetItem and TransactWriteItems| D[(DynamoDB)]
    L -->|Powertools structured logs| C[CloudWatch Logs]
```

This is the deployment design. Locally, a threaded HTTP server calls the same Python service with DynamoDB Local. The browser polls while visible and refreshes on focus. A shared board reference travels in the URL fragment and POST body. Logs record a shortened hash of the board ID.

## Why the numbers add up

**Demand** counts outstanding needs until confirmed delivery. **Allocated** includes open pickups, reservations and cargo already on the road. **Uncovered** is demand minus allocated. Approving a plan sets stock aside once. Claiming a pickup changes its owner, without subtracting stock a second time. Completing a delivery decreases both the outstanding need and the active allocation.

At startup, 180 are needed and 32 are moving. Of the 148 uncovered, 60 are critical. With 120 available, any fully used plan leaves 28 uncovered. The simulator intentionally includes older requests at lower-priority shelters. The FIFO baseline fills requests in their original timestamp order after honoring all existing allocations. In this scenario, changing the order moves 28 blankets toward critical demand. Lower-priority shelters bear the shortage. This is a trade-off in a synthetic example, with no claim of real-world effectiveness.

## Optimization

The directed graph connects a source to hubs, hubs to shelters and shelters to a sink. Each integer unit represents one blanket. Source capacities are available inventory and sink capacities are uncovered demand. NetworkX maximizes flow and then minimizes total weighted cost. The hub-to-shelter cost is approximate distance in tenths of a kilometre plus a priority penalty.

| Tier | Illustrative rule | Penalty |
| --- | --- | --- |
| Critical | At most 3°C or at least 12 vulnerable residents | 0 |
| High | Otherwise at most 5°C or at least 6 vulnerable residents | 1,000 |
| Moderate | Remaining shelters | 2,000 |

The penalty is larger than every distance difference on this map. Each allocation is split into pickups of at most 30 units. This solves allocation, not vehicle scheduling. A volunteer can start another run when all parts of their current run are complete. The weights are policy assumptions for a demo. A field system would need community review and protections against starvation.

## What if the request changes?

The coordinator previews the change without writing it. The update first returns any excess open or reserved units to hub stock. Extra cargo already on a truck is split among shelters with unmet needs by urgency and distance from the original destination. It stays assigned to its existing driver. A shortage of alternate destinations blocks the change until a human can arrange a return. The server recalculates on approval and rejects a stale revision.

## What if two volunteers claim one bundle?

1. Both browsers submit the same trip ID and board revision, each with a distinct request ID. The API uses strongly consistent reads.
2. The first write replaces the board only if its revision still matches, and creates a unique receipt in the same DynamoDB transaction.
3. The other write fails the condition. The API rereads the state, finds the claimed trip and returns HTTP 409. The browser offers another pickup if available.
4. A retry with the first request ID returns the current board without repeating the change. Receipts are temporary and the caller must reuse its token. This protects the fetch retry, not an unrelated new click.
5. A reservation expires after 15 minutes. On the next request the service reopens it before accepting another transition. TTL is for eventual demo cleanup, not precise scheduling.

## What would change at larger scale?

One small board per shift makes a whole plan revision easy to validate. It also serializes writes within the board, so even unrelated edits can conflict. The demo caps trips at 150 and retains the last 40 activity entries. A larger deployment would use separate hub, request and assignment records with conditional version checks on only the affected items, a durable audit stream and authenticated roles. An authenticated shelter contact would receive a private, rate-limited verification code. A real logistics pilot would need verified requests, road travel times, returns, and explicit consent before any location tracking.

# Contract Events

The `soroban-merkle-airdrop` contract emits Soroban diagnostic events that
off-chain applications can read with the Stellar RPC `getEvents` endpoint.

Each event has a **topic** (an array of `ScVal` entries — the first always being
the event name as a `ScvSymbol`) and a **data** payload.

---

## Event Reference

| Topic symbol | Emitted when                                      |
| ------------ | ------------------------------------------------- |
| `init`       | The contract is initialised with a Merkle root    |
| `claimed`    | A claimant successfully receives tokens           |
| `reclaimed`  | The admin withdraws unclaimed tokens              |
| `paused`     | The contract is paused or unpaused                |

---

## TypeScript Event Filtering

The SDK exports an `AirdropEvent` union type and the individual event interfaces
(`InitEvent`, `ClaimedEvent`, `ReclaimedEvent`, `PausedEvent`).  Use them to
get full type-safety when processing RPC event results.

### Installation

```ts
import type {
  AirdropEvent,
  ClaimedEvent,
  InitEvent,
  ReclaimedEvent,
  PausedEvent,
} from "@soroban-merkle-airdrop/sdk";
import { rpc, xdr, scValToNative } from "@stellar/stellar-sdk";
```

---

### Fetching events from the RPC

```ts
const server = new rpc.Server("https://soroban-testnet.stellar.org");

const response = await server.getEvents({
  startLedger: 1000000,
  filters: [
    {
      type: "contract",
      contractIds: ["CCONTRACT_ID_HERE"],
    },
  ],
});
```

---

### Decoding a `claimed` event

A `claimed` event has two topics — the symbol `"claimed"` and the claimant
address — and a single `i128` data value holding the amount.

```ts
function decodeClaimedEvent(
  event: rpc.Api.EventResponse
): ClaimedEvent | null {
  const topics = event.topic;
  if (topics.length < 2) return null;

  const symbol = scValToNative(topics[0]);
  if (symbol !== "claimed") return null;

  // topic[1] is the claimant address as an ScvAddress
  const addressRaw = scValToNative(topics[1]);
  const address = String(addressRaw);

  // data is the token amount as i128
  const amount = BigInt(scValToNative(event.value) as number | bigint);

  return { kind: "claimed", address, amount };
}
```

**Example output:**

```json
{ "kind": "claimed", "address": "GABC...", "amount": 1000 }
```

---

### Decoding an `init` event

An `init` event carries the Merkle root and total deposited amount.  The root
is stored as a `BytesN<32>` and the total as `i128`.

```ts
function decodeInitEvent(event: rpc.Api.EventResponse): InitEvent | null {
  const topics = event.topic;
  if (topics.length < 1) return null;

  const symbol = scValToNative(topics[0]);
  if (symbol !== "init") return null;

  // data is a map: { root: bytes, total_deposited: i128 }
  const data = scValToNative(event.value) as {
    root: Uint8Array;
    total_deposited: bigint;
  };

  const root = Buffer.from(data.root).toString("hex");
  const totalDeposited = BigInt(data.total_deposited);

  return { kind: "init", root, totalDeposited };
}
```

**Example output:**

```json
{
  "kind": "init",
  "root": "a1b2c3d4...",
  "totalDeposited": 500000
}
```

---

### Decoding a `reclaimed` event

A `reclaimed` event carries the admin address (topic[1]) and the returned
amount (data as `i128`).

```ts
function decodeReclaimedEvent(
  event: rpc.Api.EventResponse
): ReclaimedEvent | null {
  const topics = event.topic;
  if (topics.length < 2) return null;

  const symbol = scValToNative(topics[0]);
  if (symbol !== "reclaimed") return null;

  const admin = String(scValToNative(topics[1]));
  const amount = BigInt(scValToNative(event.value) as number | bigint);

  return { kind: "reclaimed", admin, amount };
}
```

**Example output:**

```json
{ "kind": "reclaimed", "admin": "GADMIN...", "amount": 250000 }
```

---

### Decoding a `paused` event

A `paused` event has a single boolean data value.

```ts
function decodePausedEvent(event: rpc.Api.EventResponse): PausedEvent | null {
  const topics = event.topic;
  if (topics.length < 1) return null;

  const symbol = scValToNative(topics[0]);
  if (symbol !== "paused") return null;

  const paused = Boolean(scValToNative(event.value));

  return { kind: "paused", paused };
}
```

**Example output:**

```json
{ "kind": "paused", "paused": true }
```

---

### Routing all events through the union type

Combine the per-event decoders into a single dispatcher that returns a
typed `AirdropEvent`:

```ts
function decodeAirdropEvent(
  event: rpc.Api.EventResponse
): AirdropEvent | null {
  if (event.topic.length === 0) return null;
  const symbol = scValToNative(event.topic[0]);

  switch (symbol) {
    case "init":      return decodeInitEvent(event);
    case "claimed":   return decodeClaimedEvent(event);
    case "reclaimed": return decodeReclaimedEvent(event);
    case "paused":    return decodePausedEvent(event);
    default:          return null;
  }
}

// Usage
for (const raw of response.events) {
  const event = decodeAirdropEvent(raw);
  if (!event) continue;

  switch (event.kind) {
    case "init":
      console.log("Contract initialised, root:", event.root);
      break;
    case "claimed":
      console.log(`${event.address} claimed ${event.amount} tokens`);
      break;
    case "reclaimed":
      console.log(`Admin ${event.admin} reclaimed ${event.amount} tokens`);
      break;
    case "paused":
      console.log("Contract paused:", event.paused);
      break;
  }
}
```

---

## Future events

The following events are planned and will be added to `sdk/src/types.ts`
once the contract implements them:

| Topic symbol | Description                                        |
| ------------ | -------------------------------------------------- |
| `root_upd`   | Emitted when the Merkle root is updated            |
| `adm_xfer`   | Emitted when admin ownership is transferred        |
| `upgrade`    | Emitted when the contract WASM is upgraded         |

Decoder functions for these events will follow the same pattern shown above.

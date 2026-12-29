# novant-js

Server-side JavaScript/TypeScript library for the [Novant](https://novant.io) API.

Full documentation at [docs.novant.io/sdk/js](https://docs.novant.io/sdk/js).

> **Server-side only.** Novant API keys are secrets. Use this library from
> Node.js, Bun, Deno, or serverless functions — never ship an API key to
> a browser.

## Installation

```bash
npm install @novant/sdk
```

Requires Node.js 18 or later. Ships ESM and CommonJS builds with
TypeScript types included. No runtime dependencies.

## Quick Start

```js
import { NovantClient } from "@novant/sdk";

const client = new NovantClient({ apiKey: "ak_xxx" });

// Get project info
const proj = await client.project();
console.log(proj.city);         // "Richmond, VA"
console.log(proj.tz);           // "New_York"

// List assets
const { assets } = await client.assets();
for (const asset of assets) {
  console.log(asset.name, asset.type);
}

// Read current values
const { values } = await client.values({ source_id: "s.2" });
for (const v of values) {
  console.log(v.id, v.val, v.status);
}

// Get trend data
const { trends } = await client.trends({
  point_ids: ["s.2.4", "s.2.5"],
  date: "2026-03-09",
});
for (const row of trends) {
  console.log(row.ts, row["s.2.4"], row["s.2.5"]);
}
```

CommonJS works too:

```js
const { NovantClient } = require("@novant/sdk");
```

## Conventions

Responses are returned as plain JSON objects, exactly as documented in the
[API reference](https://docs.novant.io/api). Request options and response
fields use the same `snake_case` names as the API, so the API docs apply
directly:

```js
const res = await client.points({ space_id: "sp.1", point_types: ["zone_temp"] });
res.proj_id;            // 4821
res.points[0].enum_states;
```

The one exception is point props. The API returns props such as `schedule`
or `phase` as top-level keys on each point; the SDK moves them into a nested
`props` object, so new props are available without an SDK update:

```js
const { points } = await client.points({ source_id: "s.2" });
points[0].props;        // { schedule: "occupied", mode: "cooling" }
```

Lists are passed as arrays and sent as comma separated values. To find an
item by id, use standard array methods:

```js
const ahu = assets.find((a) => a.id === "a.1");
```

## Organization Keys

Project keys (`ak_xxx`) are bound to a single project. Organization keys
(`ak_org_xxx`) can access any project in the organization, and must specify
which project to act on with `proj_id`:

```js
const client = new NovantClient({ apiKey: "ak_org_xxx" });

// List all projects in the organization
const { projects } = await client.orgProjects();
for (const p of projects) {
  console.log(p.proj_id, p.proj_name);
}

// Pass proj_id per call
const zones = await client.zones({ proj_id: 4821 });

// Or set a default project for all calls
const proj = new NovantClient({ apiKey: "ak_org_xxx", projId: 4821 });
await proj.zones();
```

All responses from project endpoints include the `proj_id` they were
served from.

## Type Registry

The typedef methods list the types and props Novant defines for zones,
spaces, systems, assets, and points. They are the same for every project, so they
take no `proj_id`. Types change rarely, so fetch them once and cache them:

```js
const { types } = await client.typedefAssets();
const names = new Map(types.map((t) => [t.id, t.name]));

const { assets } = await client.assets();
for (const a of assets) {
  console.log(a.name, names.get(a.type) ?? a.type);
}
```

## Systems

A system is a group of assets that work together, such as a hot water plant
or an AHU and its VAVs. `systems()` returns each system with the full record
of its assets, plus the assets in no system under `unassigned_assets`, so
one call loads the whole building:

```js
const { systems, unassigned_assets } = await client.systems();
for (const s of systems) {
  console.log(s.name, s.type, s.assets.map((a) => a.name));
}
```

An asset in two systems is listed in full under both, so key assets by id
when counting or caching them. Pass `system_ids` to load a few systems at a
time; `unassigned_assets` is then left out.

Assets list their systems in `parent_system_ids`. What feeds an asset or
space is split across two fields: `fed_by_asset_ids` for single pieces of
equipment, and `fed_by_system_ids` for a system as a whole. Once a project
has systems set up, a VAV lists its AHU in `fed_by_asset_ids` and the hot
water plant in `fed_by_system_ids`, not each pump, so read both.

Import systems before the assets and spaces that refer to them:

```js
await client.importSystems(
  "name,id,type,air_stream,fluid_loop\n" +
  "Hot Water,@hw,water,,hot_water\n" +
  "L-AC-1,@ac,air,,\n"
);
```

## Writes

Writing to points requires a Control API key:

```js
await client.write("s.1.3", 72.0, { level: 8, expires: "1hr" });
await client.write("s.1.3", null);    // clear the priority hold

await client.writeBatch([
  { point_id: "s.1.3", value: 72.0 },
  { point_id: "s.1.4", value: 1, expires: "30min" },
]);
```

## Schedules

`scheduleActive` evaluates whether a schedule is active (occupied) at a
given time. Pass the project timezone to evaluate in project local time:

```js
import { scheduleActive } from "@novant/sdk";

const { tz } = await client.project();
const { schedules } = await client.schedules();
for (const s of schedules) {
  console.log(s.name, scheduleActive(s, { tz }));
}
```

## Findings

Findings are issues reported by inspectors, one per rule per month. List
them by month or month range (at most 12 months per request), or report
them with a CSV import (requires an Edit API key):

```js
const { currency, findings } = await client.findings({ month: "2026-11" });
for (const f of findings) {
  console.log(f.inspector, f.title, f.avoidable_cost, currency);  // cost in cents for USD
}

await client.importFindings(
  'inspector,inspector_rule,month,title,asset_ids\n' +
  'skyspark,heat_cool,2026-11,Reheat open while cooling,"a.12,a.13"\n',
);
```

## Errors

API errors throw a `NovantError` with the HTTP `status` and the API's
error message:

```js
import { NovantError } from "@novant/sdk";

try {
  await client.write("s.1.3", 72.0);
} catch (err) {
  if (err instanceof NovantError) {
    console.log(err.status, err.message);   // 403 "API key does not have required permissions."
  }
}
```

## Options

```js
new NovantClient({
  apiKey: "ak_xxx",     // required
  projId: 4821,         // default proj_id for org keys
  timeout: 30000,       // request timeout in ms (default 30000)
  userAgent: "acme-app/1.2",  // sent as "acme-app/1.2 novant-js/<version>"
});
```

## Development

```bash
git clone https://github.com/novant-io/novant-js.git
cd novant-js
npm install
npm run build       # build dist/ (ESM + CJS + types)
npm run typecheck
```

## Testing

```bash
npm run test:unit
```

Integration tests run read-only against the live Novant API. Place a test
project's API key at `secret/test.key` (or set `NOVANT_TEST_KEY`), then:

```bash
npm test
```

Organization key tests additionally require an org key at
`secret/test.org_key` (or `NOVANT_TEST_ORG_KEY`), for an organization that
contains the test project. Tests are skipped if the keys are missing.

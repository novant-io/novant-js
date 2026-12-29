# Changelog

## Version 0.9 (working)

## Version 0.8 (29-Dec-2026)
* Add `systems` to list systems, each with the full record of its assets,
  plus `unassigned_assets` for assets in no system
* Add `importSystems` to add or update systems from CSV (requires an Edit
  API key)
* Add `typedefSystems` for system types and props
* Add `parent_system_ids` and `fed_by_system_ids` to `Asset`, and
  `fed_by_system_ids` to `Space`. Once a project has systems set up, an
  asset or space fed by a system lists it in `fed_by_system_ids` in place
  of its assets, so clients that read only `fed_by_asset_ids` should read
  both

## Version 0.7 (27-Dec-2026)
* Add `locale_temp_unit` to `Project`

## Version 0.6 (21-Dec-2026)
* Add `enum_states` to `SourceMapPoint`, resolved from the map type so the
  values match every bound source

## Version 0.5 (20-Dec-2026)
* Add `userAgent` client option to identify your app; it is sent in front
  of the SDK's own `novant-js/<version>` in the User-Agent header

## Version 0.4 (18-Dec-2026)
* Add `currency` to `Project`
* Add `weekends` (Sat-Sun) and `everyday` day keywords to `parseSchedule`
  and `scheduleActive`
* Fix `parseSchedule` to accept `24:00` as an end time (end of day), i.e.
  `everyday 0:00-24:00`, and to reject ranges whose end is not after start

## Version 0.3 (working)
* Add `findings` to list findings by month or month range, with
  `inspector`, `inspector_rule`, and zone/space/asset/source id filters
* Add `importFindings` to add or update findings from CSV (requires an
  Edit API key)
* Add `max_finding_years` to `Project`

## Version 0.2 (27-Nov-2026)
* Add `typedefZones`, `typedefSpaces`, `typedefAssets`, and `typedefPoints`
  for the `/v1/typedef` type registry
* Add `dbo` to `Ontology`
* **Breaking:** point props (`schedule`, `mode`, `limit`, `modifier`, ...) are
  moved from top-level keys into a nested `props` object on `Point` and
  `SourceMapPoint`, i.e. `point.schedule` is now `point.props.schedule`
* Add `phase`, `direction`, `simulation`, and `stage` to `PointProps`

## Version 0.1 (26-Nov-2026)
* Initial release, with parity to novant-python 0.7 plus:
  * Add `sourceMaps()` for `/v1/source-maps`
  * Add `access` to project and org project responses
  * Add `influx-scan` explorer op

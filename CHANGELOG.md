# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

Both packages (`@alikh/dwarflab-sdk` and `@alikh/dwarflab-ble`) are versioned
together.

## [Unreleased]

### Added

- `registerCodec(cmd, request?, response?)` and `unregisterCodec(cmd)` to add or
  remove request/response protobuf codecs for command IDs outside the built-in
  map, plus the exported `ProtoType` type. `encodePayload`, `decodeResponse`,
  `getRequestType` and `getResponseType` now accept any numeric command ID.
- Decoders and typed notification events for the tracking results:
  `sentryModeTrackResult` (15232), `multiTrackResult` (15238),
  `wideMultiTrackResult` (15251) and `wideTrackResult` (15252). The existing
  `trackResult` (15225) event is now decoded too. Single-target events decode to
  `{ x, y, w, h, id }`, multi-object events to `{ results: [...] }`.
- `client.onConnectionChange((up, info) => ...)`, returning an unsubscribe
  function: reports the WebSocket link coming up and going down, with the close
  `{ code, reason }` (the transport's connect/disconnect handlers were never
  wired to anything). Close code 4409 (`CLOSE_CODE_DEVICE_OCCUPIED`) means the
  device is in use by another client. Pending requests that fail because the
  socket closed now say the close code. `connect()` rejects if the socket closes
  before it opens.
- Opt-in keep-alive, `keepAliveIntervalMs` (off by default, so nothing changes
  unless set): a WebSocket ping frame (Node `ws`) and the text `"ping"` every
  interval, and if no message at all arrives for 3 x the interval the socket is
  closed and reported (close code 1006, reason `keep-alive timeout ...`), as
  the community Python client does with 5 s.

### Changed

- **Breaking:** `tracking.startTrack(x, y)` is now
  `startTrack(x, y, w, h, camId)` and sends the full `ReqStartTrack` request
  (bounding box and camera id) instead of dropping `w`, `h` and `cam_id`.

### Fixed

- **Breaking:** `tracking.trackOne(x, y)` and `tracking.wideTrackOne(x, y)` are
  now `trackOne(id)` / `wideTrackOne(id)`. The device expects a multi-object
  tracking object id (`ReqMOTTrackOne`), not coordinates; the old calls sent an
  empty payload. `MOT_TRACK_ONE` and `MOT_WIDE_TRACK_ONE` now have registered
  request codecs.
- `tracking.setUfoHandAutoMode(mode)` sent an empty payload (there was no codec
  for `UFO_HAND_AUTO_MODE`), so the mode never reached the device. The replies
  to `startUfoTrack`, `stopUfoTrack` and `setUfoHandAutoMode` came back as raw
  bytes, so device errors such as `UFOTRACK_MODE_FAILED` were not reported.
  Codecs are now registered for 14806, 14807 and 14810.

## [0.1.1] - 2026-05-31

First release published through the automated, tokenless CI pipeline
(npm Trusted Publishing / OIDC), with provenance attestation.

### Changed

- Build tooling: the monorepo now builds `@alikh/dwarflab-sdk` before
  `@alikh/dwarflab-ble` explicitly, so a clean checkout builds, typechecks, and
  tests without a pre-existing `dist/`. CI runs lint → build → typecheck → test.
- Expanded the maintainer release checklist in `CONTRIBUTING.md`.

No runtime/API changes — source of both packages is identical to `0.1.0`.

## [0.1.0] - 2026-05-31

Initial public release.

### Added

- `@alikh/dwarflab-sdk` — core SDK for DWARFLAB DWARF telescopes:
  - WebSocket transport (port 9900) with automatic reconnection and
    request/response correlation.
  - HTTP REST API wrappers (`device`, `album`, `firmware`).
  - 12 high-level control modules (camera tele/wide, astro, system, power,
    motor, tracking, focus, panorama, schedule, task center, params) — 190+
    ergonomic methods over 310+ protocol commands.
  - Typed protobuf codec with request/response encoding and decoding.
  - 38 typed notification events and a `NOTIFICATION_CMD_TO_EVENT` map.
  - `DeviceStateTracker` for reactive device state (battery, temperature,
    SD card, …).
  - Burst support with the shooting-technique precondition and firmware
    self-stop semantics; live-stacking, calibration, GoTo, and EQ-solving APIs.
  - Dual ESM + CJS output with TypeScript declarations.
- `@alikh/dwarflab-ble` — BLE Wi-Fi setup and device discovery (Node.js only),
  including chunked packet framing with CRC-16/MODBUS.
- Documentation under `docs/` and per-package READMEs.

### Notes

- Verified against DWARF 3 hardware (firmware v1.5.x). DWARF 2, DWARF 3 Plus,
  and DWARF Mini are protocol-compatible but **untested** — reports welcome.
- This is an **unofficial** project and is not affiliated with DWARFLAB.

[Unreleased]: https://github.com/alikh31/dwarflab-sdk/compare/v0.1.1...HEAD
[0.1.1]: https://github.com/alikh31/dwarflab-sdk/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/alikh31/dwarflab-sdk/releases/tag/v0.1.0

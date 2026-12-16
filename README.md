# zigbee2mqtt-control4

A drop-in replacement for the stock `koenkk/zigbee2mqtt` Docker image with
**native support for Control4 Zigbee dimmers and keypads** (C4-APD120,
C4-KD120, C4-KC120277).

```
docker pull ghcr.io/bharat/zigbee2mqtt-control4:latest
```

## What it does

Control4 in-wall devices carry LED control, button events and device
identification over a proprietary ASCII protocol on custom Zigbee profile
`0xC25C`, which stock zigbee-herdsman drops. This image rebuilds two
libraries from forks and swaps them into the stock image:

| Fork | Branch | Adds |
| --- | --- | --- |
| [bharat/zigbee-herdsman](https://github.com/bharat/zigbee-herdsman) | `control4-prod-11.3.0` | Profiles `0xC25C` and `0xC25D` whitelisted, `Endpoint.sendRaw` (bare-APS transmit), an interview quirk so C4 devices pair with a clean interview |
| [bharat/zigbee-herdsman-converters](https://github.com/bharat/zigbee-herdsman-converters) | `control4-26.139.0` | `src/devices/control4.ts`: the full device definition (light, 48-value action enum incl. paddles, LED color control, runtime device-type detection with self-heal) |

With this image, C4 devices show **native support** in the Z2M frontend,
pair with a **successful interview**, and need no external converter. The
entrypoint disables any legacy `control4.mjs` left in the data directory
(reversibly, by renaming it to `.disabled`).

The Home Assistant side lives in
[bharat/homeassistant-control4-zigbee](https://github.com/bharat/homeassistant-control4-zigbee)
(HACS integration: Lovelace chassis editor, button event entities, LED
config services).

## Pairing tip

When pairing a C4 device, scope Z2M's permit-join to a strong Zigbee router
**physically near the device** (a mains smart plug works well). Both
unscoped permit-join and joins scoped to a distant router reliably fail:
the device attempts association, flashes its orange retry pattern, and
gives up. Factory reset is top-tap x4 (or the full 13-4-13 sequence).

## Build guarantees

The build fails loudly rather than shipping a broken image:

- **Pinned base**: the Zigbee2MQTT base image is pinned by tag and digest,
  so a new upstream release never reaches the image on its own. Moving to a
  new release means rebasing both forks and updating the pin together.
- **Version-skew assertion**: the fork versions must exactly match the
  herdsman/converters versions in the base image, so a pin that moves
  without the forks fails the build instead of shipping.
- **Content verification**: the whitelist (both EZSP adapters), `sendRaw`,
  the interview quirk, the control4 definition, and its models-index entry
  are all grepped/loaded post-swap.

## Upgrade notes

### Builds on Zigbee2MQTT 2.14.4: SR260 remote, button holds

- The image is based on Zigbee2MQTT 2.14.4 (zigbee-herdsman 11.3.0,
  zigbee-herdsman-converters 26.139.0), with upstream's own fixes and new
  devices since 2.14.3.
- The Control4 C4-SR260 system remote is recognised as its own device, with
  upstream's definition: an `action` for each key's press, hold and release,
  plus `battery`. It no longer falls into the dimmer/keypad definition.
- Holding a button on a dimmer or keypad is now reported: `<button>_hold`
  repeats about once a second while it is held, and `<button>_hold_release`
  follows when it is let go. This only adds action values; the existing
  ones do not change. Nothing in `database.db` changes.

### Builds from 2026-11-28 onward: ambient light readings

Control4 dimmers, keypad dimmers and switches now publish their light sensor
reading as `ambient_light`, a raw value from 0 to 255 (not lux). It appears in
the device state after a `c4.dmx.amb 00` read through `c4_query`, or whenever
the switch pushes a reading, if push mode is on. The image never turns push
mode on by itself, and it sends nothing new to devices. There is no
Zigbee2MQTT expose for it, so Home Assistant's MQTT discovery doesn't add a
second sensor. Nothing in `database.db` changes.

### Builds from 2026-11-26 onward: the C4-SW120277 is an on/off light

The C4-SW120277 is an on/off switch, so its light no longer offers a
brightness slider that did nothing. Existing light entities keep their name
and entity ID and lose only the slider. Automations that set brightness on
these switches have no effect and can drop it. Nothing in `database.db`
changes, and an older image brings the slider back.

### Builds from 2026-11-16 onward: hardened against malformed and forged frames

The Control4 converter now rejects malformed or forged input instead of acting
on it: unknown button wire ids, oversized or out-of-range values, command text
smuggled into LED commands, and replies that come from a different device than
the one asked. It also fixes a crash: removing a Control4 device while it was
still being detected could stop Zigbee2MQTT. Nothing in `database.db` changes,
and normal devices behave exactly as before.

### Builds from 2026-11-15 (later): the C4-FPD120 is recognized

A C4-FPD120 (forward phase dimmer) now reports its real model and is typed as
a dimmer. Like the other models, its stored modelID in `database.db` is
rewritten from `C4-Zigbee` to `C4-FPD120` the first time it reports, one way:
back up the data directory before pulling, and an older image will not
recognize the device after the rewrite. Zigbee2MQTT shows the new model
after its next restart.

### Builds from 2026-11-15 onward: device type comes from the model

Control4 devices are now typed from the model they report instead of being
guessed from their dimming phase, which often guessed wrong. A C4-KD120 is
always a keypad dimmer, a C4-APD120 always a dimmer and a C4-KC120277 always
a keypad. Devices stored with the wrong type are corrected within about a
minute of starting, without re-pairing (the log shows
`dimmer -> keypaddim (reported model C4-KD120)` and similar).

In Home Assistant, a corrected device gets the button layout of its real
model, so automations that used button events from a mistyped device may
need their button numbers updated. Other models (the C4-SW120277 relay, the
C4-V-ROSW120 outlet and older dimmers) are typed as before.

### Builds from 2026-11-10 onward: real model names (one-way database change)

Control4 devices now report their real model and firmware version
(C4-APD120, C4-KD120, C4-KC120277, C4-SW120277) instead of the generic
`C4-Zigbee`. The first time each device reports its identity, Zigbee2MQTT
**rewrites that device's stored `modelID` and firmware version in
`database.db`**, and records an extra endpoint (2) that carries the identity
reports. Home Assistant then shows the real model names.

This is one-way. An older image does not recognize the new model IDs, so
rolling back the image alone leaves C4-SW120277 relays (and possibly other
devices) unsupported until they are re-paired. Before pulling:

1. Note the digest you're running now:
   `docker inspect --format '{{index .RepoDigests 0}}' <your z2m container>`
2. Stop Zigbee2MQTT and back up `database.db` from its data directory
   (copying the whole data directory is simplest).
3. Pull and start the new image.

To roll back, stop Zigbee2MQTT, restore the backed-up `database.db`, and
start the image by the digest you noted.

### Builds from 2026-11-09: outlet support, fewer select entities

- The C4-V-ROSW120 outlet is supported (on/off relay plus its button).
- The `select.*_effect` and `select.*_power_on_behavior` entities are no
  longer created for Control4 devices; Home Assistant may list the old ones
  as unavailable until you remove them.

## Tags

| Tag | Meaning |
| --- | --- |
| `latest` | Tracks `main`; rebuilt on each merge, against the pinned Zigbee2MQTT base (see the `FROM` line in the Dockerfile) |
| `c4forks` | Transition alias of `latest` (kept while deployments still pin it) |
| `<sha>` | Immutable build anchors, use for rollback |
| `next` | Test build of a change that has not reached `latest` yet; only ever built by hand |
| `next-<n>` | Immutable anchor for each test build |

`latest` only ever contains code from the production fork branches. A change
that is risky or permanent (like a database rewrite) is first built as `next`
from its own branch: run the workflow by hand with that branch as an input.
To try it, switch the container to `:next` by hand (tools that auto-update
from `:latest` will not touch it), then switch back to `:latest` once the
change is merged.

## History

This image succeeds an earlier approach that patched the compiled herdsman
JS with `sed` and injected an external converter at container start (see
homeassistant-control4-zigbee issue
[#104](https://github.com/bharat/homeassistant-control4-zigbee/issues/104)
for the full journey). The fork-build approach replaced it once the
converter was ported in-tree and the interview quirk landed.

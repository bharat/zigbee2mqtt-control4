# Control4 external converter (testing)

`dist/control4-zigbee.mjs` gives stock Zigbee2MQTT the same Control4 wall-device support as the
`zigbee2mqtt-control4` image, as a single external converter file. It is generated from the
Control4 code in [bharat/zigbee-herdsman-converters](https://github.com/bharat/zigbee-herdsman-converters)
(branch `control4-26.139.0`) by `build.mjs`, and it publishes the same entities and MQTT names as
the image, so the Home Assistant integration works with either.

Built and checked against `koenkk/zigbee2mqtt:2.14.4`. Not yet tested on real devices; use the
image if you need something proven.

## Install

1. Copy `control4-zigbee.mjs` into the `external_converters` folder in your Zigbee2MQTT data directory
   (for the Home Assistant app: `/config/zigbee2mqtt/external_converters/`).
2. Restart Zigbee2MQTT and look for `Loaded external converter 'control4-zigbee.mjs'` in the log.
3. To remove it, delete the file and restart.

The SR260 remote and Control4 Vibrant bulbs keep using the definitions built into Zigbee2MQTT.

## Build

    node build.mjs --zhc <path to a zigbee-herdsman-converters checkout>

`esbuild` is taken from the checkout's own `node_modules`.

Use the file name `control4-zigbee.mjs`. The `zigbee2mqtt-control4` image disables a file named
`control4.mjs` at startup (that was the old external converter), so don't use that name.

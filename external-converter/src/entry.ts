/**
 * Entry point for the Control4 external converter bundle.
 *
 * Exports the Control4 definitions from the converters fork, minus the ones
 * the installed zigbee-herdsman-converters already ships (the Vibrant lamps,
 * and the SR260 remote from 26.139.0 on), so a newer stock definition is
 * never shadowed by an old copy in this file.
 *
 * External definitions are checked before built-in ones, so the C4-Zigbee
 * dimmer/keypad fingerprint is narrowed to routers. Without that, its
 * manufacturerID-only fingerprint would also match the SR260 remote (an end
 * device with the same modelID and manufacturer) and take it from the stock
 * SR260 definition. Wall devices are always routers.
 */

import {definitions as forkDefinitions} from "@c4fork/devices/control4";
import type {DefinitionWithExtend} from "@c4fork/lib/types";

const CATCH_ALL_MODEL = "C4-Zigbee";

async function stockModels(): Promise<Set<string>> {
    try {
        // @ts-ignore resolved at runtime against the installed converters
        const stock = await import("zigbee-herdsman-converters/devices/control4");
        const defs: DefinitionWithExtend[] = stock.definitions ?? stock.default?.definitions ?? [];
        return new Set(defs.map((d) => d.model));
    } catch {
        return new Set();
    }
}

const stock = await stockModels();

const definitions: DefinitionWithExtend[] = forkDefinitions
    // Always ship the catch-all and the outlet: stock has neither (and ours must win if it ever does).
    .filter((d) => d.model === CATCH_ALL_MODEL || d.model === "C4-V-ROSW120" || !stock.has(d.model))
    .map((d) => {
        if (d.model !== CATCH_ALL_MODEL || !d.fingerprint) return d;
        return {...d, fingerprint: d.fingerprint.map((f) => (f.type ? f : {...f, type: "Router" as const}))};
    });

export default definitions;

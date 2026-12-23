// Test-only entry: the same bundled Control4 code, exposing the library and the
// unmodified definitions under the names the fork's tests import, so those tests
// can run against the bundle (see verify/vitest.bundle.config.mts).
export * from "@c4fork/lib/control4";
export {definitions} from "@c4fork/devices/control4";

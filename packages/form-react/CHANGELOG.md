# @lucas-barake/effect-form-react

## 1.2.0

### Minor Changes

- [#123](https://github.com/lucas-barake/effect-form/pull/123) [`7bb8681`](https://github.com/lucas-barake/effect-form/commit/7bb86815dda3078e3c21ec98593dd4a30a0a4dba) Thanks [@lucas-barake](https://github.com/lucas-barake)! - Schema errors inside a field's value now show after submit and validate. An error such as `coordinates.lat` in a struct-valued field, a nested struct, a `Schema.Class` value or an array held by a non-array field shows on that field, an error below an array item's property shows on the item field, and a primitive item's error or an item-level refinement shows on the array field. Before, these errors blocked submit without being shown anywhere. Each error shows on the closest field that displays errors, in `field.error`, `fieldErrors` and `getFieldAtoms`. A refinement aimed at a path that is not a field shows as the form-level error. `errorsAtom` in core still stores errors under their full schema path. An array field's error now follows edits like other fields, and in a form with `refineEffect`, a field's own check error now clears once the value is fixed.

  Breaking: `onSubmit`'s first parameter can no longer be a type a function can be passed as, because `useAtomSet` and `useAtom` call a function argument as an updater instead of submitting it, so `onSubmit` received `undefined`. These now fail to compile:

  - A function type, or a union with one such as `((name: string) => void) | undefined`. Code that passed a function through `useAtomSet(form.submit, { mode: "promise" })`, `useAtom` in promise mode or `registry.set` worked before and must now wrap it in an object: `onSubmit: ({ handleSave }: { readonly handleSave: (name: string) => void }, ctx) => ...` and `submit({ handleSave })`.
  - `unknown`, `object` and `{}`. Use the specific type, or wrap the value in an object.
  - A generic type parameter, such as `onSubmit: (args: T, ctx) => ...` inside `function makeForm<T extends { readonly id: string }>()`, since `T` could be a function. Pass `{ value: T }` instead.

### Patch Changes

- Updated dependencies [[`7bb8681`](https://github.com/lucas-barake/effect-form/commit/7bb86815dda3078e3c21ec98593dd4a30a0a4dba)]:
  - @lucas-barake/effect-form@1.2.0

## 1.1.0

### Minor Changes

- [#114](https://github.com/lucas-barake/effect-form/pull/114) [`e64bea9`](https://github.com/lucas-barake/effect-form/commit/e64bea9b7b222e4a17f421abe58fe33b693e42a8) Thanks [@lucas-barake](https://github.com/lucas-barake)! - `onSubmit` may now return a Promise. It is awaited and its resolved value becomes the submit result. A rejected Promise fails the submit as a defect and does not record `lastSubmittedValues`. Previously the Promise itself was treated as a successful result. When `onSubmit` returns a plain value or a Promise, the submit error type is now `SchemaError` instead of `unknown`, since a throw or rejection is a defect.

  `Initialize` now initializes through the new core `initializeAtom`, which writes the initial state and clears errors and per-field validation results. This fixes a stale schema error that could appear after a form remounted in a long-lived registry. Submit and validate results are left as they are. Auto-submit no longer submits the default values when a form remounts in the same registry. A submit or `validate` still in flight when `Initialize` runs again no longer writes its errors, counts, or last submitted values into the newly initialized form.

- [#116](https://github.com/lucas-barake/effect-form/pull/116) [`2d1d83f`](https://github.com/lucas-barake/effect-form/commit/2d1d83fb0674545fe018435aaf66b54d344cebd4) Thanks [@lucas-barake](https://github.com/lucas-barake)! - Add `submitErrors`, which maps a typed failure of `onSubmit` to field and form-level errors. Paths are typed by the new `Field.FieldPath`, so misspelled or nested paths do not compile. A field shows its submit error only while it holds the rejected value, and submit errors survive `validate` until the next submit, `reset` or re-initialization. `revertToLastSubmit` and `setValues` clear the form-level one. Forms also expose a read-only `fieldErrors` atom (`fieldErrorsAtom` in core) listing every displayed field error, array item paths included.

### Patch Changes

- Updated dependencies [[`37e8813`](https://github.com/lucas-barake/effect-form/commit/37e88137fef4b23b7a9ce9bc77b1ee17bdd9dd27), [`e64bea9`](https://github.com/lucas-barake/effect-form/commit/e64bea9b7b222e4a17f421abe58fe33b693e42a8), [`2d1d83f`](https://github.com/lucas-barake/effect-form/commit/2d1d83fb0674545fe018435aaf66b54d344cebd4)]:
  - @lucas-barake/effect-form@1.1.0

## 1.0.0

### Major Changes

- [#113](https://github.com/lucas-barake/effect-form/pull/113) [`d9618d9`](https://github.com/lucas-barake/effect-form/commit/d9618d94ff5890a64bebcc6d8f707f25cdf24842) Thanks [@lucas-barake](https://github.com/lucas-barake)! - First stable release, 1.0.0

  - Targets Effect v4 stable. The peer range is `effect ^4.0.0`, with `@effect/atom-react ^4.0.0` for the React adapter and `@effect/atom-solid ^4.0.0` for the Solid adapter.
  - Effect v3 is no longer supported. The last releases for Effect v3 are `@lucas-barake/effect-form@0.25.0` and `@lucas-barake/effect-form-react@0.26.0`. They stay on npm and receive no further updates.
  - Install without the `beta` tag. The `0.25.0-beta.*` and `0.26.0-beta.*` prereleases are superseded by this release.

### Minor Changes

- [#110](https://github.com/lucas-barake/effect-form/pull/110) [`c10a53e`](https://github.com/lucas-barake/effect-form/commit/c10a53e041c9b0b338b26b2af66be5eb24f07d47) Thanks [@lucas-barake](https://github.com/lucas-barake)! - Require Effect 4.0.0 stable

  - Raise the `effect` peer range to `^4.0.0`, and the `@effect/atom-react` and `@effect/atom-solid` peer ranges to `^4.0.0`. Effect 4.0.0 moved `effect/unstable/reactivity/*` to `effect/reactivity/*`, so beta and rc releases of Effect can no longer satisfy these packages.
  - Import `Atom`, `AtomRegistry`, and `AsyncResult` from `effect/reactivity/*` instead of `effect/unstable/reactivity/*`.
  - Raise the Solid adapter's `solid-js` peer floor to `1.9.14`, matching `@effect/atom-solid` 4.0.0.

- [`495dbc7`](https://github.com/lucas-barake/effect-form/commit/495dbc789522a431ed8e33e42c7dacf1c3acc278) Thanks [@lucas-barake](https://github.com/lucas-barake)! - Migrate to Effect v4 beta

  - Update all Schema APIs: `Schema.Schema.Any` → `Schema.Top`, `Schema.Schema.Encoded` → `Schema.Codec.Encoded`, `Schema.Schema.Context` → `Schema.Codec.DecodingServices`
  - Update SchemaAST tag names: `StringKeyword` → `String`, `NumberKeyword` → `Number`, `BooleanKeyword` → `Boolean`, `NeverKeyword` → `Never`, `TypeLiteral` → `Objects`, `TupleType` → `Arrays`, `Enums` → `Enum`
  - Replace `ParseResult.ParseError` with `Schema.SchemaError` throughout
  - Replace `Schema.decodeUnknown` with `Schema.decodeUnknownEffect`
  - Replace `Cause.failureOption` with `Cause.findErrorOption`
  - Replace `Schema.filter`/`Schema.filterEffect` with `Schema.check(Schema.makeFilter(...))` and `Schema.decode({ decode: SchemaGetter.checkEffect(...), encode: SchemaGetter.passthrough() })`
  - Rewrite `Validation.ts` issue tree walker for v4 issue types (`Filter`, `Encoding`, `AnyOf`, `InvalidType`, etc.)
  - Update formatter to `SchemaIssue.makeFormatterStandardSchemaV1()`
  - Remove `Utils.structuralRegion` (structural equality is default in v4)
  - Update atom imports from `@effect-atom/atom` to `effect/unstable/reactivity/Atom`
  - Update atom-react imports from `@effect-atom/atom-react` to `@effect/atom-react`
  - Drop React 18 support (v4 atom-react requires React 19)

- [#81](https://github.com/lucas-barake/effect-form/pull/81) [`cb68e9e`](https://github.com/lucas-barake/effect-form/commit/cb68e9ed1f9270a1b9d68beacdbb7825119c3d74) Thanks [@lucas-barake](https://github.com/lucas-barake)! - Expose `path` property in `FieldState` for use in field `name` and `id` attributes.

### Patch Changes

- [#83](https://github.com/lucas-barake/effect-form/pull/83) [`6cc58b2`](https://github.com/lucas-barake/effect-form/commit/6cc58b27d16fe802f6e6ca488aa7cb04e847b06a) Thanks [@lucas-barake](https://github.com/lucas-barake)! - update effect to beta.18

- [#98](https://github.com/lucas-barake/effect-form/pull/98) [`4e76a88`](https://github.com/lucas-barake/effect-form/commit/4e76a88ce14ee175b544ee5b9f1614a8b8f37c90) Thanks [@lucas-barake](https://github.com/lucas-barake)! - descriptive errors when form atoms are used before initialization

- [#89](https://github.com/lucas-barake/effect-form/pull/89) [`cc64852`](https://github.com/lucas-barake/effect-form/commit/cc648525467a09b1908c7903428cb5a6ef349271) Thanks [@tim-smart](https://github.com/tim-smart)! - update effect

- [#97](https://github.com/lucas-barake/effect-form/pull/97) [`4bf0d88`](https://github.com/lucas-barake/effect-form/commit/4bf0d88a7e0de6d38bdd8b08af931b91918fcc98) Thanks [@lucas-barake](https://github.com/lucas-barake)! - declare `rootError` on `BuiltForm` in the react and solid bindings

- [#81](https://github.com/lucas-barake/effect-form/pull/81) [`cb68e9e`](https://github.com/lucas-barake/effect-form/commit/cb68e9ed1f9270a1b9d68beacdbb7825119c3d74) Thanks [@lucas-barake](https://github.com/lucas-barake)! - Update effect peer dependency to v4 beta.14.

- [#85](https://github.com/lucas-barake/effect-form/pull/85) [`ef7cc0d`](https://github.com/lucas-barake/effect-form/commit/ef7cc0dbf2b3d1ea78107ddcc46d3c8f093bbab5) Thanks [@lucas-barake](https://github.com/lucas-barake)! - update effect to v4 beta.27

- Updated dependencies [[`e69326e`](https://github.com/lucas-barake/effect-form/commit/e69326ea5af521c254ae24d9d557c34359224c30), [`953fdf9`](https://github.com/lucas-barake/effect-form/commit/953fdf9cf0dca708248c823d876d32f1aac97af2), [`5e30412`](https://github.com/lucas-barake/effect-form/commit/5e30412536a11a61a2c39cfac6226ac12f89e2c6), [`e1239e8`](https://github.com/lucas-barake/effect-form/commit/e1239e8a64d3bc420184d713389191357f1adaa9), [`1f9b932`](https://github.com/lucas-barake/effect-form/commit/1f9b932e3f0a40fbecb26e54bbe7cf2d47aaa9c7), [`6cc58b2`](https://github.com/lucas-barake/effect-form/commit/6cc58b27d16fe802f6e6ca488aa7cb04e847b06a), [`4e76a88`](https://github.com/lucas-barake/effect-form/commit/4e76a88ce14ee175b544ee5b9f1614a8b8f37c90), [`c10a53e`](https://github.com/lucas-barake/effect-form/commit/c10a53e041c9b0b338b26b2af66be5eb24f07d47), [`495dbc7`](https://github.com/lucas-barake/effect-form/commit/495dbc789522a431ed8e33e42c7dacf1c3acc278), [`cb68e9e`](https://github.com/lucas-barake/effect-form/commit/cb68e9ed1f9270a1b9d68beacdbb7825119c3d74), [`4bb950c`](https://github.com/lucas-barake/effect-form/commit/4bb950c1626284f7053b58d2e6e0a6705a8f1a15), [`4b1a8b1`](https://github.com/lucas-barake/effect-form/commit/4b1a8b154286e7149cb7318d029de7d2deb0e713), [`cc64852`](https://github.com/lucas-barake/effect-form/commit/cc648525467a09b1908c7903428cb5a6ef349271), [`860cd81`](https://github.com/lucas-barake/effect-form/commit/860cd8134dbef0ce3410570325104114c80bcb40), [`243a2b6`](https://github.com/lucas-barake/effect-form/commit/243a2b6e299c11375cdeb4dc0d45158c437e9999), [`cb68e9e`](https://github.com/lucas-barake/effect-form/commit/cb68e9ed1f9270a1b9d68beacdbb7825119c3d74), [`ef7cc0d`](https://github.com/lucas-barake/effect-form/commit/ef7cc0dbf2b3d1ea78107ddcc46d3c8f093bbab5), [`d9618d9`](https://github.com/lucas-barake/effect-form/commit/d9618d94ff5890a64bebcc6d8f707f25cdf24842)]:
  - @lucas-barake/effect-form@1.0.0

## 0.26.0-beta.5

### Patch Changes

- [#98](https://github.com/lucas-barake/effect-form/pull/98) [`4e76a88`](https://github.com/lucas-barake/effect-form/commit/4e76a88ce14ee175b544ee5b9f1614a8b8f37c90) Thanks [@lucas-barake](https://github.com/lucas-barake)! - descriptive errors when form atoms are used before initialization

- [#97](https://github.com/lucas-barake/effect-form/pull/97) [`4bf0d88`](https://github.com/lucas-barake/effect-form/commit/4bf0d88a7e0de6d38bdd8b08af931b91918fcc98) Thanks [@lucas-barake](https://github.com/lucas-barake)! - declare `rootError` on `BuiltForm` in the react and solid bindings

- Updated dependencies [[`e69326e`](https://github.com/lucas-barake/effect-form/commit/e69326ea5af521c254ae24d9d557c34359224c30), [`953fdf9`](https://github.com/lucas-barake/effect-form/commit/953fdf9cf0dca708248c823d876d32f1aac97af2), [`5e30412`](https://github.com/lucas-barake/effect-form/commit/5e30412536a11a61a2c39cfac6226ac12f89e2c6), [`e1239e8`](https://github.com/lucas-barake/effect-form/commit/e1239e8a64d3bc420184d713389191357f1adaa9), [`1f9b932`](https://github.com/lucas-barake/effect-form/commit/1f9b932e3f0a40fbecb26e54bbe7cf2d47aaa9c7), [`4e76a88`](https://github.com/lucas-barake/effect-form/commit/4e76a88ce14ee175b544ee5b9f1614a8b8f37c90), [`4bb950c`](https://github.com/lucas-barake/effect-form/commit/4bb950c1626284f7053b58d2e6e0a6705a8f1a15), [`860cd81`](https://github.com/lucas-barake/effect-form/commit/860cd8134dbef0ce3410570325104114c80bcb40), [`243a2b6`](https://github.com/lucas-barake/effect-form/commit/243a2b6e299c11375cdeb4dc0d45158c437e9999)]:
  - @lucas-barake/effect-form@0.25.0-beta.6

## 0.26.0-beta.4

### Patch Changes

- [#89](https://github.com/lucas-barake/effect-form/pull/89) [`cc64852`](https://github.com/lucas-barake/effect-form/commit/cc648525467a09b1908c7903428cb5a6ef349271) Thanks [@tim-smart](https://github.com/tim-smart)! - update effect

- Updated dependencies [[`cc64852`](https://github.com/lucas-barake/effect-form/commit/cc648525467a09b1908c7903428cb5a6ef349271)]:
  - @lucas-barake/effect-form@0.25.0-beta.5

## 0.26.0-beta.3

### Patch Changes

- [#85](https://github.com/lucas-barake/effect-form/pull/85) [`ef7cc0d`](https://github.com/lucas-barake/effect-form/commit/ef7cc0dbf2b3d1ea78107ddcc46d3c8f093bbab5) Thanks [@lucas-barake](https://github.com/lucas-barake)! - update effect to v4 beta.52

- Updated dependencies [[`ef7cc0d`](https://github.com/lucas-barake/effect-form/commit/ef7cc0dbf2b3d1ea78107ddcc46d3c8f093bbab5)]:
  - @lucas-barake/effect-form@0.25.0-beta.4

## 0.26.0-beta.2

### Patch Changes

- [#83](https://github.com/lucas-barake/effect-form/pull/83) [`6cc58b2`](https://github.com/lucas-barake/effect-form/commit/6cc58b27d16fe802f6e6ca488aa7cb04e847b06a) Thanks [@lucas-barake](https://github.com/lucas-barake)! - update effect to beta.18

- Updated dependencies [[`6cc58b2`](https://github.com/lucas-barake/effect-form/commit/6cc58b27d16fe802f6e6ca488aa7cb04e847b06a)]:
  - @lucas-barake/effect-form@0.25.0-beta.3

## 0.26.0-beta.1

### Minor Changes

- [#81](https://github.com/lucas-barake/effect-form/pull/81) [`cb68e9e`](https://github.com/lucas-barake/effect-form/commit/cb68e9ed1f9270a1b9d68beacdbb7825119c3d74) Thanks [@lucas-barake](https://github.com/lucas-barake)! - Expose `path` property in `FieldState` for use in field `name` and `id` attributes.

### Patch Changes

- [#81](https://github.com/lucas-barake/effect-form/pull/81) [`cb68e9e`](https://github.com/lucas-barake/effect-form/commit/cb68e9ed1f9270a1b9d68beacdbb7825119c3d74) Thanks [@lucas-barake](https://github.com/lucas-barake)! - Update effect peer dependency to v4 beta.14.

- Updated dependencies [[`cb68e9e`](https://github.com/lucas-barake/effect-form/commit/cb68e9ed1f9270a1b9d68beacdbb7825119c3d74), [`cb68e9e`](https://github.com/lucas-barake/effect-form/commit/cb68e9ed1f9270a1b9d68beacdbb7825119c3d74)]:
  - @lucas-barake/effect-form@0.25.0-beta.2

## 0.26.0-beta.0

### Minor Changes

- [#76](https://github.com/lucas-barake/effect-form/pull/76) [`495dbc7`](https://github.com/lucas-barake/effect-form/commit/495dbc789522a431ed8e33e42c7dacf1c3acc278) Thanks [@github-actions](https://github.com/apps/github-actions)! - Migrate to Effect v4 beta

  - Update all Schema APIs: `Schema.Schema.Any` → `Schema.Top`, `Schema.Schema.Encoded` → `Schema.Codec.Encoded`, `Schema.Schema.Context` → `Schema.Codec.DecodingServices`
  - Update SchemaAST tag names: `StringKeyword` → `String`, `NumberKeyword` → `Number`, `BooleanKeyword` → `Boolean`, `NeverKeyword` → `Never`, `TypeLiteral` → `Objects`, `TupleType` → `Arrays`, `Enums` → `Enum`
  - Replace `ParseResult.ParseError` with `Schema.SchemaError` throughout
  - Replace `Schema.decodeUnknown` with `Schema.decodeUnknownEffect`
  - Replace `Cause.failureOption` with `Cause.findErrorOption`
  - Replace `Schema.filter`/`Schema.filterEffect` with `Schema.check(Schema.makeFilter(...))` and `Schema.decode({ decode: SchemaGetter.checkEffect(...), encode: SchemaGetter.passthrough() })`
  - Rewrite `Validation.ts` issue tree walker for v4 issue types (`Filter`, `Encoding`, `AnyOf`, `InvalidType`, etc.)
  - Update formatter to `SchemaIssue.makeFormatterStandardSchemaV1()`
  - Remove `Utils.structuralRegion` (structural equality is default in v4)
  - Update atom imports from `@effect-atom/atom` to `effect/unstable/reactivity/Atom`
  - Update atom-react imports from `@effect-atom/atom-react` to `@effect/atom-react`
  - Drop React 18 support (v4 atom-react requires React 19)

### Patch Changes

- Updated dependencies [[`495dbc7`](https://github.com/lucas-barake/effect-form/commit/495dbc789522a431ed8e33e42c7dacf1c3acc278)]:
  - @lucas-barake/effect-form@0.25.0-beta.0

## 0.25.0

### Minor Changes

- [#73](https://github.com/lucas-barake/effect-form/pull/73) [`80f9f29`](https://github.com/lucas-barake/effect-form/commit/80f9f29dd6449a718ab2f8021cc30f81faa3a987) Thanks [@lucas-barake](https://github.com/lucas-barake)! - add per-field validate to PublicFieldAtoms

### Patch Changes

- Updated dependencies [[`80f9f29`](https://github.com/lucas-barake/effect-form/commit/80f9f29dd6449a718ab2f8021cc30f81faa3a987)]:
  - @lucas-barake/effect-form@0.24.0

## 0.24.0

### Minor Changes

- [#71](https://github.com/lucas-barake/effect-form/pull/71) [`e13e3c7`](https://github.com/lucas-barake/effect-form/commit/e13e3c7699747313123d59df495c5bc6cd3a07eb) Thanks [@lucas-barake](https://github.com/lucas-barake)! - add `validate` atom and `validateOnInit` prop for triggering schema validation without submitting

### Patch Changes

- Updated dependencies [[`e13e3c7`](https://github.com/lucas-barake/effect-form/commit/e13e3c7699747313123d59df495c5bc6cd3a07eb)]:
  - @lucas-barake/effect-form@0.23.0

## 0.23.0

### Minor Changes

- [#67](https://github.com/lucas-barake/effect-form/pull/67) [`eca7665`](https://github.com/lucas-barake/effect-form/commit/eca7665e3fac4a690143419c1ba7d1c6f274efc0) Thanks [@lucas-barake](https://github.com/lucas-barake)! - use `Atom.Writable` for `setValues` instead of manual updater function handling — updater callbacks are supported out of the box via `registry.update`

### Patch Changes

- Updated dependencies [[`eca7665`](https://github.com/lucas-barake/effect-form/commit/eca7665e3fac4a690143419c1ba7d1c6f274efc0)]:
  - @lucas-barake/effect-form@0.22.0

## 0.22.0

### Minor Changes

- [#65](https://github.com/lucas-barake/effect-form/pull/65) [`da3db87`](https://github.com/lucas-barake/effect-form/commit/da3db87a3b3092b2a0b5a648addbbf0a2b9b2d32) Thanks [@lucas-barake](https://github.com/lucas-barake)! - support updater function for `setValues`

### Patch Changes

- Updated dependencies [[`da3db87`](https://github.com/lucas-barake/effect-form/commit/da3db87a3b3092b2a0b5a648addbbf0a2b9b2d32)]:
  - @lucas-barake/effect-form@0.21.0

## 0.21.0

### Minor Changes

- [#61](https://github.com/lucas-barake/effect-form/pull/61) [`3ef2f2c`](https://github.com/lucas-barake/effect-form/commit/3ef2f2c4ac73a247a7a75d24f255b3d9d941b7fa) Thanks [@lucas-barake](https://github.com/lucas-barake)! - Move validation, error display, and auto-submit logic into the core package so bindings are leaner. Refactor the mode configuration shape to `{ validation, debounce, autoSubmit }`. Support `Schema.filterEffect` in field definitions and array item schemas. Replace `setValue`, `getFieldValue`, and `getFieldIsDirty` with a single `getFieldAtoms(fieldRef)` accessor that returns a bundle of safe per-field atoms: `value`, `error`, `isDirty`, `isTouched`, `isValidating`, `setValue`, and `setTouched`.

### Patch Changes

- Updated dependencies [[`3ef2f2c`](https://github.com/lucas-barake/effect-form/commit/3ef2f2c4ac73a247a7a75d24f255b3d9d941b7fa)]:
  - @lucas-barake/effect-form@0.20.0

## 0.20.0

### Minor Changes

- [#58](https://github.com/lucas-barake/effect-form/pull/58) [`c36e40d`](https://github.com/lucas-barake/effect-form/commit/c36e40d464995c82536dc42f5d5d67b756d773b5) Thanks [@lucas-barake](https://github.com/lucas-barake)! - add `reactivityKeys` option to invalidate reactive queries after successful form submission

### Patch Changes

- Updated dependencies [[`c36e40d`](https://github.com/lucas-barake/effect-form/commit/c36e40d464995c82536dc42f5d5d67b756d773b5)]:
  - @lucas-barake/effect-form@0.19.0

## 0.19.0

### Minor Changes

- [#56](https://github.com/lucas-barake/effect-form/pull/56) [`8a2b13f`](https://github.com/lucas-barake/effect-form/commit/8a2b13f5a9cb10b0629f464d2efff290eaa2cfee) Thanks [@lucas-barake](https://github.com/lucas-barake)! - fix Initialize rendering children with stale state on key-change remount

## 0.18.0

### Minor Changes

- [#52](https://github.com/lucas-barake/effect-form/pull/52) [`f1c4e93`](https://github.com/lucas-barake/effect-form/commit/f1c4e934c8a7edcedc7680d48c2da75d105b4941) Thanks [@lucas-barake](https://github.com/lucas-barake)! - update @effect-atom peer dependency to ^0.5.0

### Patch Changes

- Updated dependencies [[`f1c4e93`](https://github.com/lucas-barake/effect-form/commit/f1c4e934c8a7edcedc7680d48c2da75d105b4941)]:
  - @lucas-barake/effect-form@0.18.0

## 0.17.0

### Minor Changes

- [#48](https://github.com/lucas-barake/effect-form/pull/48) [`dbfe27d`](https://github.com/lucas-barake/effect-form/commit/dbfe27d85310d6bf52256c2ffead05dedbef9b7f) Thanks [@lucas-barake](https://github.com/lucas-barake)! - rename getFieldAtom to getFieldValue

### Patch Changes

- Updated dependencies [[`dbfe27d`](https://github.com/lucas-barake/effect-form/commit/dbfe27d85310d6bf52256c2ffead05dedbef9b7f)]:
  - @lucas-barake/effect-form@0.17.0

## 0.16.0

### Minor Changes

- [#45](https://github.com/lucas-barake/effect-form/pull/45) [`2fc45d4`](https://github.com/lucas-barake/effect-form/commit/2fc45d483d512a61238cc694ed7a4eb62a032ec1) Thanks [@lucas-barake](https://github.com/lucas-barake)! - add getFieldIsDirty for per-field dirty subscriptions

### Patch Changes

- Updated dependencies [[`2fc45d4`](https://github.com/lucas-barake/effect-form/commit/2fc45d483d512a61238cc694ed7a4eb62a032ec1)]:
  - @lucas-barake/effect-form@0.16.0

## 0.15.0

### Minor Changes

- [#43](https://github.com/lucas-barake/effect-form/pull/43) [`25d0da1`](https://github.com/lucas-barake/effect-form/commit/25d0da132f6cedbace49a284e1995e42ff6a43b6) Thanks [@lucas-barake](https://github.com/lucas-barake)! - expose per-field isDirtyAtom on FieldAtoms

### Patch Changes

- Updated dependencies [[`25d0da1`](https://github.com/lucas-barake/effect-form/commit/25d0da132f6cedbace49a284e1995e42ff6a43b6)]:
  - @lucas-barake/effect-form@0.15.0

## 0.14.0

### Minor Changes

- [#40](https://github.com/lucas-barake/effect-form/pull/40) [`a69a9ec`](https://github.com/lucas-barake/effect-form/commit/a69a9ec02b828aa4b40e8d8ad973169758e17ffd) Thanks [@lucas-barake](https://github.com/lucas-barake)! - Add `FieldValue<T>` and `FieldComponent<T, P>` helper types for defining field components. Components can now use either value types (`FieldComponent<string>`) or Schema types (`FieldComponent<typeof Schema.NumberFromString>`). Remove unused `forField`, `makeField`, and `FieldBundle` APIs. Remove redundant JSDoc comments.

### Patch Changes

- Updated dependencies [[`a69a9ec`](https://github.com/lucas-barake/effect-form/commit/a69a9ec02b828aa4b40e8d8ad973169758e17ffd)]:
  - @lucas-barake/effect-form@0.14.0

## 0.13.1

### Patch Changes

- Updated dependencies [[`7fb5c96`](https://github.com/lucas-barake/effect-form/commit/7fb5c96823916c95d04c8763bfe1baf7ed77c3a7)]:
  - @lucas-barake/effect-form@0.13.0

## 0.13.0

### Minor Changes

- [#36](https://github.com/lucas-barake/effect-form/pull/36) [`dbe8735`](https://github.com/lucas-barake/effect-form/commit/dbe87355012421584a79f09c3fc2eaf3f7b21a48) Thanks [@lucas-barake](https://github.com/lucas-barake)! - Distinguish per-field errors from cross-field refinement errors

  - Per-field schema errors (minLength, pattern, etc.) now clear immediately when the user types a valid value
  - Cross-field refinement errors (password !== confirm) persist until re-submit
  - Added `rootErrorAtom` for displaying root-level form errors (exposed as `form.rootError` in React)
  - Renamed `crossFieldErrorsAtom` to `errorsAtom` with new `ErrorEntry` type containing `source: 'field' | 'refinement'`
  - Renamed `FieldAtoms.crossFieldErrorAtom` to `errorAtom`

  Add KeepAlive for persisting form state across unmounts

  - Added `form.KeepAlive` component to preserve state when `Initialize` unmounts (for wizards, tabs, conditional fields)
  - Added `form.mount` atom for hook-based mounting via `useAtomMount(form.mount)`
  - Initialize now checks if KeepAlive is active before deciding whether to re-initialize

- [#35](https://github.com/lucas-barake/effect-form/pull/35) [`350fcc8`](https://github.com/lucas-barake/effect-form/commit/350fcc86d3e5720f8da25a33c8b2afe9281c0bb4) Thanks [@lucas-barake](https://github.com/lucas-barake)! - Make `runtime` optional in `FormReact.make()` for forms without service requirements

  When `R = never` (no services needed), runtime can be omitted and defaults to `Atom.runtime(Layer.empty)`.
  Forms with service requirements (via `refineEffect` or `Schema.filterEffect`) still require an explicit runtime.

- [#33](https://github.com/lucas-barake/effect-form/pull/33) [`c070551`](https://github.com/lucas-barake/effect-form/commit/c070551863b45a2ad5e01c40135de1bcba855794) Thanks [@lucas-barake](https://github.com/lucas-barake)! - Rename `FormReact.build` to `FormReact.make` to follow Effect naming conventions

### Patch Changes

- Updated dependencies [[`dbe8735`](https://github.com/lucas-barake/effect-form/commit/dbe87355012421584a79f09c3fc2eaf3f7b21a48)]:
  - @lucas-barake/effect-form@0.12.0

## 0.12.0

### Minor Changes

- [#31](https://github.com/lucas-barake/effect-form/pull/31) [`2a2b94e`](https://github.com/lucas-barake/effect-form/commit/2a2b94e7adee7b93c739f1e09419ff75bae6e127) Thanks [@lucas-barake](https://github.com/lucas-barake)! - **BREAKING:** Changed `makeField` to use a curried API for better type inference.

  Previously, users had to explicitly type `FieldComponentProps` including the schema type:

  ```tsx
  const NameInput = FormReact.makeField({
    key: "name",
    schema: Schema.String,
    component: ({ field, props }: FormReact.FieldComponentProps<typeof Schema.String, { disabled: boolean }>) => ...
  })
  ```

  Now, `makeField` is curried - the schema type is captured first, so you only need to specify extra props:

  ```tsx
  // No extra props
  const NameInput = FormReact.makeField({
    key: "name",
    schema: Schema.String,
  })(({ field }) => ...)

  // With extra props - only specify the props type
  const NameInput = FormReact.makeField({
    key: "name",
    schema: Schema.String,
  })<{ disabled: boolean }>(({ field, props }) => ...)
  ```

  Migration: Move `component` from inside the config object to a second function call.

  Additionally, `makeField` now automatically sets the component's `displayName` based on the key (e.g., `"name"` → `"NameField"`), improving React DevTools debugging experience.

- [#28](https://github.com/lucas-barake/effect-form/pull/28) [`96339b8`](https://github.com/lucas-barake/effect-form/commit/96339b828ea886f0e61084d99b283b50a5e77843) Thanks [@lucas-barake](https://github.com/lucas-barake)! - Add `FormReact.makeField` for bundled field + component definitions

  **New Feature:**

  `FormReact.makeField` bundles a field definition with its component in one place, reducing boilerplate for form-heavy applications:

  ```tsx
  const NameInput = FormReact.makeField({
    key: "name",
    schema: Schema.String.pipe(Schema.nonEmptyString()),
    component: ({ field }) => (
      <input value={field.value} onChange={(e) => field.onChange(e.target.value)} />
    ),
  })

  // Use .field for form builder
  const form = FormBuilder.empty.addField(NameInput.field)

  // Use the bundle directly in build()
  FormReact.build(form, {
    runtime,
    fields: { name: NameInput },
    onSubmit: ...,
  })
  ```

  **Breaking Change:**

  Removed the `FieldRef` overload from `forField` since it was architecturally impossible to use (`form.fields.x` doesn't exist until after `build()` returns, but components must be passed into `build()`). Use `forField` with `FieldDef` (from `Field.makeField`) instead.

- [#30](https://github.com/lucas-barake/effect-form/pull/30) [`8b45cec`](https://github.com/lucas-barake/effect-form/commit/8b45cece1fbcac05e9139e4134ab73646f222081) Thanks [@lucas-barake](https://github.com/lucas-barake)! - Make `getFieldAtom` return `Option.Option<S>` instead of throwing when accessed before initialization

  **Breaking Change:**

  `getFieldAtom` now returns `Atom<Option.Option<S>>` instead of `Atom<S>`. This prevents crashes when subscribing before `<form.Initialize>` mounts.

  ```tsx
  // Before (would crash if used outside Initialize)
  const email = useAtomValue(form.getFieldAtom(form.fields.email));

  // After (safe to use anywhere)
  const emailOption = useAtomValue(form.getFieldAtom(form.fields.email));
  return Option.match(emailOption, {
    onNone: () => <span>Loading...</span>,
    onSome: (email) => <span>{email}</span>,
  });
  ```

  Internal field components are unaffected - they still use the efficient direct access since they're guaranteed to run inside `<Initialize>`.

### Patch Changes

- Updated dependencies [[`8b45cec`](https://github.com/lucas-barake/effect-form/commit/8b45cece1fbcac05e9139e4134ab73646f222081)]:
  - @lucas-barake/effect-form@0.11.0

## 0.11.0

### Minor Changes

- [#25](https://github.com/lucas-barake/effect-form/pull/25) [`40d8018`](https://github.com/lucas-barake/effect-form/commit/40d80183313333c7615993ff5d84bf995c218b89) Thanks [@lucas-barake](https://github.com/lucas-barake)! - Add inline `addField` shorthand and per-field subscriptions via `getFieldAtom`

  **New Features:**

  1. **Inline `addField` syntax** - Define fields without `Field.makeField` for one-off fields:
     ```ts
     FormBuilder.empty
       .addField("email", Schema.String)
       .addField("age", Schema.Number);
     ```
     Use `Field.makeField` when you need to share fields across multiple forms.
  2. **Per-field subscriptions** - Subscribe to individual field values without re-rendering when other fields change:
     ```ts
     const emailAtom = form.getFieldAtom(form.fields.email);
     const email = useAtomValue(emailAtom); // Only re-renders when email changes
     ```

### Patch Changes

- [#27](https://github.com/lucas-barake/effect-form/pull/27) [`581dc29`](https://github.com/lucas-barake/effect-form/commit/581dc295965c93feb1eb5f7c1a9bbda9d20cb72f) Thanks [@lucas-barake](https://github.com/lucas-barake)! - `forField` now accepts both `FieldRef` (from `form.fields.x`) and `FieldDef` (from `Field.makeField`)

  ```tsx
  // Now works with FieldRef - no need for Field.makeField
  const TextInput = FormReact.forField(form.fields.email)(({ field }) => (
    <input
      value={field.value}
      onChange={(e) => field.onChange(e.target.value)}
    />
  ));
  ```

- Updated dependencies [[`40d8018`](https://github.com/lucas-barake/effect-form/commit/40d80183313333c7615993ff5d84bf995c218b89)]:
  - @lucas-barake/effect-form@0.10.0

## 0.10.0

### Minor Changes

- [#21](https://github.com/lucas-barake/effect-form/pull/21) [`ab80237`](https://github.com/lucas-barake/effect-form/commit/ab80237b5c7a338bf3e300ef539421cbef2438ce) Thanks [@lucas-barake](https://github.com/lucas-barake)! - Expose Path module as public API

  The Path utilities (`schemaPathToFieldPath`, `isPathUnderRoot`, `isPathOrParentDirty`, `getNestedValue`, `setNestedValue`) are now exported as a public module via `@lucas-barake/effect-form/Path`.

  This fixes an issue where `form-react` was importing from an unexported internal path, causing bundler errors in consuming applications.

### Patch Changes

- Updated dependencies [[`ab80237`](https://github.com/lucas-barake/effect-form/commit/ab80237b5c7a338bf3e300ef539421cbef2438ce)]:
  - @lucas-barake/effect-form@0.9.0

## 0.9.0

### Minor Changes

- [#19](https://github.com/lucas-barake/effect-form/pull/19) [`9affd2b`](https://github.com/lucas-barake/effect-form/commit/9affd2bf87c1f0c910ca419d82c16e873cbf56ab) Thanks [@lucas-barake](https://github.com/lucas-barake)! - feat: add custom submit arguments support
  - Add `SubmitArgs` type parameter to `onSubmit` (defaults to `void` for backwards compatibility)
  - New signature: `onSubmit: (args, { decoded, encoded, get }) => ...`
  - Auto-submit is restricted at the type level when `SubmitArgs` is not `void`

### Patch Changes

- Updated dependencies [[`9affd2b`](https://github.com/lucas-barake/effect-form/commit/9affd2bf87c1f0c910ca419d82c16e873cbf56ab)]:
  - @lucas-barake/effect-form@0.8.0

## 0.8.0

### Minor Changes

- [#17](https://github.com/lucas-barake/effect-form/pull/17) [`d0ec0d8`](https://github.com/lucas-barake/effect-form/commit/d0ec0d825e1a208d23e929f9e106031f452719a2) Thanks [@lucas-barake](https://github.com/lucas-barake)! - feat: expose `values` atom on built form

  - Added `form.values` atom returning `Option<EncodedValues>` - `None` before initialization, `Some(values)` after
  - Allows parent components to safely subscribe to form values without throwing

  feat: auto-provide AtomRegistry in refineEffect

  - `AtomRegistry` is now excluded from the `R` type in `refineEffect` since it's auto-provided by the runtime
  - Users can access `yield* Registry.AtomRegistry` in async refinements without providing it manually

### Patch Changes

- Updated dependencies [[`d0ec0d8`](https://github.com/lucas-barake/effect-form/commit/d0ec0d825e1a208d23e929f9e106031f452719a2)]:
  - @lucas-barake/effect-form@0.7.0

## 0.7.0

### Minor Changes

- [#12](https://github.com/lucas-barake/effect-form/pull/12) [`09d48cc`](https://github.com/lucas-barake/effect-form/commit/09d48cc36728324f0a63baebb12d00a5c7f1a579) Thanks [@lucas-barake](https://github.com/lucas-barake)! - Store both encoded and decoded values in lastSubmittedValues
  - Changed `lastSubmittedValues` to store `{ encoded, decoded }` instead of just encoded values
  - Only set `lastSubmittedValues` on successful validation (not on validation failure)
  - Added performance optimizations to dirty field tracking with early returns for reference equality
  - Simplified auto-submit initialization by removing unnecessary microtask

### Patch Changes

- Updated dependencies [[`09d48cc`](https://github.com/lucas-barake/effect-form/commit/09d48cc36728324f0a63baebb12d00a5c7f1a579)]:
  - @lucas-barake/effect-form@0.6.0

## 0.6.0

### Minor Changes

- [#10](https://github.com/lucas-barake/effect-form/pull/10) [`aa80cc6`](https://github.com/lucas-barake/effect-form/commit/aa80cc66505d230b3ca0cf51419a89afd2dd4255) Thanks [@lucas-barake](https://github.com/lucas-barake)! - Move onSubmit to build options and expose fine-grained atoms

  **Breaking Changes:**

  - `onSubmit` moved from `Initialize` props to `build()` options
  - Removed `useForm` hook and `Subscribe` component in favor of direct atom access

  **New API:**

  - Atoms: `isDirty`, `hasChangedSinceSubmit`, `lastSubmittedValues`, `submitCount`, `submit`
  - Operations: `reset`, `revertToLastSubmit`, `setValue`, `setValues`

  **Improvements:**

  - Fixed auto-submit race condition by freezing onSubmit at build time
  - Added `isPathUnderRoot` utility for consistent path-prefix matching
  - Aligned error clearing behavior between UI onChange and programmatic setValue

### Patch Changes

- Updated dependencies [[`aa80cc6`](https://github.com/lucas-barake/effect-form/commit/aa80cc66505d230b3ca0cf51419a89afd2dd4255)]:
  - @lucas-barake/effect-form@0.5.0

## 0.5.0

### Minor Changes

- [#8](https://github.com/lucas-barake/effect-form/pull/8) [`3033994`](https://github.com/lucas-barake/effect-form/commit/30339948f9b05c13507274569a5f8d4aeeef2392) Thanks [@lucas-barake](https://github.com/lucas-barake)! - **BREAKING CHANGE**: Restructured `FieldComponentProps` to support custom props in field components.

  Field components now receive `{ field, props }` instead of flat props:

  ```tsx
  // Before
  const TextInput: React.FC<
    FormReact.FieldComponentProps<typeof Schema.String>
  > = ({ value, onChange, onBlur, error }) => (
    <input value={value} onChange={(e) => onChange(e.target.value)} />
  );

  // After
  const TextInput: React.FC<
    FormReact.FieldComponentProps<typeof Schema.String>
  > = ({ field }) => (
    <input
      value={field.value}
      onChange={(e) => field.onChange(e.target.value)}
    />
  );
  ```

  Custom props can now be passed at render time:

  ```tsx
  const TextInput: React.FC<
    FormReact.FieldComponentProps<typeof Schema.String, { placeholder?: string }>
  > = ({ field, props }) => (
    <input value={field.value} placeholder={props.placeholder} ... />
  )

  // Usage
  <LoginForm.email placeholder="Enter email" />
  ```

  Added `FormReact.forField()` helper for ergonomic component definition with type inference.

## 0.4.0

### Minor Changes

- [#6](https://github.com/lucas-barake/effect-form/pull/6) [`046ec9f`](https://github.com/lucas-barake/effect-form/commit/046ec9f410161927bc38f767db63c4e1304f7a64) Thanks [@lucas-barake](https://github.com/lucas-barake)! - feat: support non-Effect return values in submit callback

  The `submit` helper now accepts callbacks that return plain values (not just `Effect`). This is checked at runtime using `Effect.isEffect` and wrapped with `Effect.succeed` if needed.

  ```tsx
  // Now works - plain value
  const handleSubmit = MyForm.submit((values) => {
    console.log(values);
    return { success: true };
  });

  // Still works - Effect
  const handleSubmit = MyForm.submit((values) =>
    Effect.log(`Submitted: ${values.email}`)
  );
  ```

  BREAKING CHANGE: Renamed `Form` module to `FormBuilder` to avoid namespace conflicts with user components. Also renamed `Form.Field<S>` to `FormBuilder.FieldRef<S>`.

  Migration:

  - `import { Form } from "@lucas-barake/effect-form"` → `import { FormBuilder } from "@lucas-barake/effect-form"`
  - `Form.empty` → `FormBuilder.empty`
  - `Form.Field<S>` → `FormBuilder.FieldRef<S>`

### Patch Changes

- Updated dependencies [[`046ec9f`](https://github.com/lucas-barake/effect-form/commit/046ec9f410161927bc38f767db63c4e1304f7a64)]:
  - @lucas-barake/effect-form@0.4.0

## 0.3.0

### Minor Changes

- [#4](https://github.com/lucas-barake/effect-form/pull/4) [`12dc7cc`](https://github.com/lucas-barake/effect-form/commit/12dc7cc1050d09e8c5c104f3a86d0d1afcc1ae8e) Thanks [@lucas-barake](https://github.com/lucas-barake)! - Add ability to track changes since last submit

  - `hasChangedSinceSubmit`: boolean indicating values differ from last submit
  - `lastSubmittedValues`: `Option<T>` containing the last submitted values
  - `revertToLastSubmit()`: restores form to last submitted state

  These APIs are available via both `useForm()` hook and `Subscribe` component.

### Patch Changes

- Updated dependencies [[`12dc7cc`](https://github.com/lucas-barake/effect-form/commit/12dc7cc1050d09e8c5c104f3a86d0d1afcc1ae8e)]:
  - @lucas-barake/effect-form@0.3.0

## 0.2.0

### Minor Changes

- [#2](https://github.com/lucas-barake/effect-form/pull/2) [`58c07b5`](https://github.com/lucas-barake/effect-form/commit/58c07b594473c3ca497b29795146ead7521f9cf0) Thanks [@lucas-barake](https://github.com/lucas-barake)! - Extract Field module from Form
  - Add dedicated `Field` module with field definitions, constructors, type helpers, and guards
  - `Field.makeField`, `Field.makeArrayField` for creating field definitions
  - `Field.isFieldDef`, `Field.isArrayFieldDef` type guards
  - `Field.getDefaultEncodedValues`, `Field.createTouchedRecord` helpers
  - Re-export `Field` from `@lucas-barake/effect-form-react` for convenience

### Patch Changes

- Updated dependencies [[`58c07b5`](https://github.com/lucas-barake/effect-form/commit/58c07b594473c3ca497b29795146ead7521f9cf0)]:
  - @lucas-barake/effect-form@0.2.0

## 0.1.0

### Minor Changes

- [`3818818`](https://github.com/lucas-barake/effect-form/commit/381881893ac58a500f69c2379ae556f55c07356c) Thanks [@lucas-barake](https://github.com/lucas-barake)! - Initial release of effect-form

  Features:

  - Type-safe form builder powered by Effect Schema
  - Declarative field definitions with `makeField` and `makeArrayField`
  - Array fields with append, remove, swap, and move operations
  - Cross-field validation with `refine` and async validation with `refineEffect`
  - Multiple validation modes: onSubmit, onBlur, onChange (with optional debounce)
  - Dirty tracking at form and field level
  - React bindings with `FormReact.build`
  - Support for Effect services in validation via runtime

### Patch Changes

- Updated dependencies [[`3818818`](https://github.com/lucas-barake/effect-form/commit/381881893ac58a500f69c2379ae556f55c07356c)]:
  - @lucas-barake/effect-form@0.1.0

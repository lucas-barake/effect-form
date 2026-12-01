import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import * as Option from "effect/Option"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import * as Atom from "effect/reactivity/Atom"
import * as AtomRegistry from "effect/reactivity/AtomRegistry"
import * as Schema from "effect/Schema"
import * as SchemaGetter from "effect/SchemaGetter"
import { describe, expect, it, vi } from "vitest"
import * as Field from "../src/Field.js"
import * as FormAtoms from "../src/FormAtoms.js"
import * as FormBuilder from "../src/FormBuilder.js"

class Point extends Schema.Class<Point>("Point")({
  x: Schema.Finite.check(Schema.isGreaterThan(0, { message: "x must be positive" }))
}) {}

const nonEmpty = (message: string) => Schema.String.check(Schema.isNonEmpty({ message }))

const builder = FormBuilder.empty
  .addField("coordinates", Schema.Struct({ lat: Schema.Finite.check(Schema.isGreaterThan(0)) }))
  .addField("profile", Schema.Struct({ name: Schema.Struct({ first: nonEmpty("First name is required") }) }))
  .addField("labels", Schema.Array(nonEmpty("Label is required")))
  .addField("point", Point)
  .addField(
    "range",
    Schema.Struct({ min: Schema.Number, max: Schema.Number }).check(
      Schema.makeFilter((r) => r.min <= r.max || "min must not exceed max")
    )
  )
  .addField(
    Field.makeArrayField(
      "items",
      Schema.Struct({
        name: nonEmpty("Name is required"),
        address: Schema.Struct({ city: nonEmpty("City is required") })
      })
    )
  )
  .addField(Field.makeArrayField("tags", nonEmpty("Tag is required")))

type Fields = typeof builder extends FormBuilder.FormBuilder<infer F, any> ? F : never

const valid: Field.EncodedFromFields<Fields> = {
  coordinates: { lat: 1 },
  profile: { name: { first: "Ada" } },
  labels: ["a"],
  point: { x: 1 },
  range: { min: 1, max: 2 },
  items: [{ name: "Pen", address: { city: "Lima" } }],
  tags: ["t"]
}

const invalid: Field.EncodedFromFields<Fields> = {
  coordinates: { lat: -1 },
  profile: { name: { first: "" } },
  labels: ["a", ""],
  point: { x: -1 },
  range: { min: 3, max: 2 },
  items: [{ name: "Pen", address: { city: "Lima" } }, { name: "", address: { city: "" } }],
  tags: ["t", ""]
}

const settle = (registry: AtomRegistry.AtomRegistry, atom: Atom.Atom<AsyncResult.AsyncResult<any, any>>) =>
  vi.waitFor(() => {
    const result = registry.get(atom)
    if (AsyncResult.isInitial(result) || result.waiting) throw new Error("still running")
    return result
  })

const makeForm = (formBuilder: FormBuilder.FormBuilder<Fields, never>, defaults: Field.EncodedFromFields<Fields>) => {
  const atoms = FormAtoms.make({ runtime: Atom.runtime(Layer.empty), formBuilder, onSubmit: () => {} })
  const registry = AtomRegistry.make()
  registry.mount(atoms.mountAtom)
  registry.mount(atoms.fieldErrorsAtom)
  registry.set(atoms.initializeAtom, defaults)
  const fieldErrors = () => Object.fromEntries(registry.get(atoms.fieldErrorsAtom))
  return { atoms, registry, fieldErrors }
}

const expectedErrors = {
  coordinates: "Expected a value greater than 0",
  profile: "First name is required",
  labels: "Label is required",
  point: "x must be positive",
  range: "min must not exceed max",
  "items[1].name": "Name is required",
  "items[1].address": "City is required",
  tags: "Tag is required"
}

describe("errors below a field key", () => {
  it("are shown on the nearest field after submit", async () => {
    const form = makeForm(builder, invalid)
    form.registry.set(form.atoms.submitAtom, undefined)
    await settle(form.registry, form.atoms.submitAtom)
    expect(form.fieldErrors()).toEqual(expectedErrors)
  })

  it("are shown on the nearest field after validate", async () => {
    const form = makeForm(builder, invalid)
    form.registry.set(form.atoms.validateAtom, undefined)
    await settle(form.registry, form.atoms.validateAtom)
    expect(form.fieldErrors()).toEqual(expectedErrors)
  })

  it("routes a form-level refinement aimed below a field to that field", async () => {
    const refined = builder.refine((values) =>
      values.coordinates.lat < 90 || { path: ["coordinates", "lat"], issue: "Latitude must be below 90" }
    )
    const form = makeForm(refined, { ...valid, coordinates: { lat: 95 } })
    form.registry.set(form.atoms.submitAtom, undefined)
    await settle(form.registry, form.atoms.submitAtom)
    expect(form.fieldErrors()).toEqual({ coordinates: "Latitude must be below 90" })
  })
})

describe("which field owns an error", () => {
  const submitInvalid = async (formBuilder: FormBuilder.FormBuilder<Fields, never>, defaults = invalid) => {
    const form = makeForm(formBuilder, defaults)
    form.registry.mount(form.atoms.rootErrorAtom)
    form.registry.set(form.atoms.submitAtom, undefined)
    await settle(form.registry, form.atoms.submitAtom)
    return form
  }

  it("shows a struct field's nested error through getFieldAtoms", async () => {
    const form = await submitInvalid(builder)
    const error = form.atoms.getFieldAtoms(form.atoms.fieldRefs.coordinates).error
    form.registry.mount(error)
    expect(form.registry.get(error)).toEqual(Option.some("Expected a value greater than 0"))
  })

  it("never shows an item field's error on the array field", async () => {
    const form = await submitInvalid(builder, { ...valid, items: [{ name: "", address: { city: "Lima" } }] })
    const error = form.atoms.getFieldAtoms(form.atoms.fieldRefs.items).error
    form.registry.mount(error)
    expect(form.registry.get(error)).toEqual(Option.none())
    expect(form.fieldErrors()).toEqual({ "items[0].name": "Name is required" })
  })

  it("shows a refinement aimed at an unknown key as the form-level error", async () => {
    const refined = builder.refine(() => ({ path: ["nope"], issue: "Something is wrong" }))
    const form = await submitInvalid(refined, valid)
    expect(form.registry.get(form.atoms.rootErrorAtom)).toEqual(Option.some("Something is wrong"))
    expect(form.fieldErrors()).toEqual({})
  })
})

describe("an error owned by an array field after its value changes", () => {
  const tagsBuilder = FormBuilder.empty.addField(Field.makeArrayField("tags", nonEmpty("Tag is required")))
  const pairsBuilder = FormBuilder.empty.addField(
    Field.makeArrayField(
      "pairs",
      Schema.Struct({ a: Schema.Number, b: Schema.Number }).check(
        Schema.makeFilter((pair) => pair.a < pair.b || "a must be less than b")
      )
    )
  )

  const submitWith = async <F extends Field.FieldsRecord,>(
    formBuilder: FormBuilder.FormBuilder<F, never>,
    validation: "onSubmit" | "onBlur" | "onChange",
    defaults: Field.EncodedFromFields<F>
  ) => {
    const atoms = FormAtoms.make({
      runtime: Atom.runtime(Layer.empty),
      formBuilder,
      mode: { validation },
      onSubmit: () => {}
    })
    const registry = AtomRegistry.make()
    registry.mount(atoms.mountAtom)
    registry.mount(atoms.fieldErrorsAtom)
    registry.set(atoms.initializeAtom, defaults)
    registry.set(atoms.submitAtom, undefined)
    await settle(registry, atoms.submitAtom)
    return { atoms, registry, fieldErrors: () => Object.fromEntries(registry.get(atoms.fieldErrorsAtom)) }
  }

  it.each(["onSubmit", "onBlur", "onChange"] as const)(
    "stops showing once a primitive item is fixed (%s)",
    async (validation) => {
      const form = await submitWith(tagsBuilder, validation, { tags: ["t", ""] })
      expect(form.fieldErrors()).toEqual({ tags: "Tag is required" })

      form.registry.set(form.atoms.getFieldAtoms(form.atoms.fieldRefs.tags).setValue, ["t", "x"])

      await vi.waitFor(() => expect(form.fieldErrors()).toEqual({}))
    }
  )

  it.each(["onSubmit", "onBlur", "onChange"] as const)(
    "follows the live check of an item-level refinement (%s)",
    async (validation) => {
      const form = await submitWith(pairsBuilder, validation, { pairs: [{ a: 3, b: 2 }] })
      expect(form.fieldErrors()).toEqual({ pairs: "a must be less than b" })

      const setPairs = form.atoms.getFieldAtoms(form.atoms.fieldRefs.pairs).setValue
      form.registry.set(setPairs, [{ a: 3, b: 9 }])
      await vi.waitFor(() => expect(form.fieldErrors()).toEqual({}))

      form.registry.set(setPairs, [{ a: 3, b: 1 }])
      await vi.waitFor(() => expect(form.fieldErrors()).toEqual({ pairs: "a must be less than b" }))
    }
  )

  it.each(["onSubmit", "onBlur", "onChange"] as const)(
    "keeps an item refinement error while an earlier item has a property error (%s)",
    async (validation) => {
      const mixedBuilder = FormBuilder.empty.addField(
        Field.makeArrayField(
          "pairs",
          Schema.Struct({
            name: Schema.String.check(Schema.isMaxLength(3, { message: "Name too long" })),
            a: Schema.Number,
            b: Schema.Number
          }).check(Schema.makeFilter((pair) => pair.a < pair.b || "a must be less than b"))
        )
      )
      const form = await submitWith(mixedBuilder, validation, {
        pairs: [{ name: "long1", a: 1, b: 2 }, { name: "ok", a: 3, b: 2 }]
      })
      const expected = { "pairs[0].name": "Name too long", pairs: "a must be less than b" }
      await vi.waitFor(() => expect(form.fieldErrors()).toEqual(expected))

      form.registry.set(form.atoms.getFieldAtoms(form.atoms.fieldRefs.pairs).setValue, [
        { name: "long2", a: 1, b: 2 },
        { name: "ok", a: 3, b: 2 }
      ])
      await new Promise((resolve) => setTimeout(resolve, 20))

      expect(form.fieldErrors()).toEqual(expected)
    }
  )
})

describe("a struct field's live check", () => {
  it.each(["onSubmit", "onBlur", "onChange"] as const)(
    "shows its own error when a later property's async check dies (%s)",
    async (validation) => {
      const handle = Schema.String.pipe(Schema.decodeTo(Schema.String, {
        decode: SchemaGetter.checkEffect((value: string) =>
          value === "offline" ? Effect.die("network down") : Effect.succeed(undefined)
        ),
        encode: SchemaGetter.passthrough()
      }))
      const accountSchema = Schema.Struct({ name: nonEmpty("Name is required"), handle })
      const atoms = FormAtoms.make({
        runtime: Atom.runtime(Layer.empty),
        formBuilder: FormBuilder.empty.addField("account", accountSchema),
        mode: { validation },
        onSubmit: () => {}
      })
      const registry = AtomRegistry.make()
      registry.mount(atoms.mountAtom)
      registry.mount(atoms.fieldErrorsAtom)
      registry.set(atoms.initializeAtom, { account: { name: "x", handle: "ok" } })
      registry.mount(atoms.getOrCreateFieldAtoms("account", accountSchema).triggerValidationAtom)
      registry.set(atoms.submitAtom, undefined)
      await settle(registry, atoms.submitAtom)

      registry.set(atoms.getFieldAtoms(atoms.fieldRefs.account).setValue, { name: "", handle: "offline" })

      await vi.waitFor(() =>
        expect(Object.fromEntries(registry.get(atoms.fieldErrorsAtom))).toEqual({ account: "Name is required" })
      )
    }
  )
})

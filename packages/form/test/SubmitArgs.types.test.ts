import * as Layer from "effect/Layer"
import * as Atom from "effect/reactivity/Atom"
import * as Schema from "effect/Schema"
import { describe, expectTypeOf, it } from "vitest"
import * as FormAtoms from "../src/FormAtoms.js"
import * as FormBuilder from "../src/FormBuilder.js"

const builder = FormBuilder.empty.addField("name", Schema.String)
const runtime = Atom.runtime(Layer.empty)

type Save = (name: string) => void

describe("submit arguments", () => {
  it("names the fix in the error for function arguments", () => {
    expectTypeOf<keyof FormAtoms.SubmitArgsGuard<Save>["onSubmit"]>().toExtend<`${string}{ handleSave }${string}`>()
  })

  it("rejects argument types a function can be passed as", () => {
    // @ts-expect-error a function argument would be called as an updater
    FormAtoms.make({ runtime, formBuilder: builder, onSubmit: (save: Save) => save("") })
    // @ts-expect-error an optional function argument would be called as an updater
    FormAtoms.make({ runtime, formBuilder: builder, onSubmit: (_: Save | undefined) => {} })
    // @ts-expect-error unknown accepts a function
    FormAtoms.make({ runtime, formBuilder: builder, onSubmit: (_: unknown) => {} })
    // @ts-expect-error object accepts a function
    FormAtoms.make({ runtime, formBuilder: builder, onSubmit: (_: object) => {} })
    // @ts-expect-error {} accepts a function
    FormAtoms.make({ runtime, formBuilder: builder, onSubmit: (_: {}) => {} })
  })

  it("rejects a generic argument, which could be instantiated with a function", () => {
    function makeForm<T extends { readonly id: string },>(save: (args: T) => void) {
      // @ts-expect-error T could be a function with an id property
      return FormAtoms.make({ runtime, formBuilder: builder, onSubmit: (args: T) => save(args) })
    }
    void makeForm
  })

  it("accepts argument types a function cannot be passed as", () => {
    FormAtoms.make({ runtime, formBuilder: builder, onSubmit: (_, { decoded }) => decoded.name })
    FormAtoms.make({ runtime, formBuilder: builder, onSubmit: (_: void) => {} })
    FormAtoms.make({ runtime, formBuilder: builder, onSubmit: (_: any) => {} })
    FormAtoms.make({ runtime, formBuilder: builder, onSubmit: (_: string | undefined) => {} })
    FormAtoms.make({ runtime, formBuilder: builder, onSubmit: (_: { readonly name?: string }) => {} })
    FormAtoms.make({
      runtime,
      formBuilder: builder,
      onSubmit: ({ handleSave }: { readonly handleSave: (name: string) => void }, { decoded }) =>
        handleSave(decoded.name)
    })
    function makeForm<T,>(save: (value: T) => void) {
      return FormAtoms.make({
        runtime,
        formBuilder: builder,
        onSubmit: ({ value }: { readonly value: T }) => save(value)
      })
    }
    void makeForm
  })
})

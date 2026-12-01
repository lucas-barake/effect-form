import { useAtomSet, useAtomValue } from "@effect/atom-solid"
import { Field, FormBuilder, FormSolid } from "@lucas-barake/effect-form-solid"
import { render, screen, waitFor } from "@solidjs/testing-library"
import { userEvent } from "@testing-library/user-event"
import * as Option from "effect/Option"
import * as Schema from "effect/Schema"
import { Index } from "solid-js"
import { describe, expect, it } from "vitest"

const ErrorText: FormSolid.FieldComponent<any> = ({ field }) => (
  <span data-testid={`${field().path}-error`}>{Option.getOrElse(field().error, () => "-")}</span>
)

describe("errors below a field key", () => {
  it("shows a struct-valued field's decode error on the field and in fieldErrors after submit", async () => {
    const user = userEvent.setup()
    let submitted = false
    const form = FormSolid.make(
      FormBuilder.empty.addField(
        "coordinates",
        Schema.Struct({ lat: Schema.Finite.check(Schema.isGreaterThan(0)) })
      ),
      {
        fields: { coordinates: ErrorText },
        onSubmit: () => {
          submitted = true
        }
      }
    )
    const View = () => {
      const submit = useAtomSet(() => form.submit)
      const fieldErrors = useAtomValue(() => form.fieldErrors)
      return (
        <>
          <form.coordinates />
          <button onClick={() => submit()} data-testid="submit">submit</button>
          <pre data-testid="field-errors">{JSON.stringify([...fieldErrors()])}</pre>
        </>
      )
    }
    render(() => (
      <form.Initialize defaultValues={{ coordinates: { lat: -1 } }}>
        <View />
      </form.Initialize>
    ))

    await user.click(screen.getByTestId("submit"))

    expect(await screen.findByText("Expected a value greater than 0")).toBeInTheDocument()
    expect(screen.getByTestId("coordinates-error")).toHaveTextContent("Expected a value greater than 0")
    expect(JSON.parse(screen.getByTestId("field-errors").textContent!)).toEqual([
      ["coordinates", "Expected a value greater than 0"]
    ])
    expect(submitted).toBe(false)
  })

  it("shows an error nested below an array item's property on that item field", async () => {
    const user = userEvent.setup()
    const form = FormSolid.make(
      FormBuilder.empty.addField(
        Field.makeArrayField(
          "items",
          Schema.Struct({
            name: Schema.String,
            address: Schema.Struct({ city: Schema.String.check(Schema.isNonEmpty({ message: "City is required" })) })
          })
        )
      ),
      {
        fields: { items: { name: ErrorText, address: ErrorText } },
        onSubmit: () => {}
      }
    )
    const View = () => {
      const submit = useAtomSet(() => form.submit)
      const fieldErrors = useAtomValue(() => form.fieldErrors)
      return (
        <>
          <form.items>
            {(ops) => (
              <Index each={ops.items}>
                {(_item, index) => (
                  <form.items.Item index={index}>
                    <form.items.name />
                    <form.items.address />
                  </form.items.Item>
                )}
              </Index>
            )}
          </form.items>
          <button onClick={() => submit()} data-testid="submit">submit</button>
          <pre data-testid="field-errors">{JSON.stringify([...fieldErrors()])}</pre>
        </>
      )
    }
    render(() => (
      <form.Initialize
        defaultValues={{ items: [{ name: "a", address: { city: "Paris" } }, { name: "b", address: { city: "" } }] }}
      >
        <View />
      </form.Initialize>
    ))

    await user.click(screen.getByTestId("submit"))

    expect(await screen.findByText("City is required")).toBeInTheDocument()
    expect(screen.getByTestId("items[1].address-error")).toHaveTextContent("City is required")
    expect(screen.getByTestId("items[0].address-error")).toHaveTextContent("-")
    expect(JSON.parse(screen.getByTestId("field-errors").textContent!)).toEqual([
      ["items[1].address", "City is required"]
    ])
  })

  it.each(["onSubmit", "onChange"] as const)(
    "updates an item-level refinement error on the array field as the user edits an item (%s)",
    async (validation) => {
      const user = userEvent.setup()
      const NumberInput: FormSolid.FieldComponent<number> = ({ field }) => (
        <input
          aria-label={field().path}
          value={String(field().value)}
          onInput={(e) => field().onChange(Number(e.currentTarget.value))}
        />
      )
      const form = FormSolid.make(
        FormBuilder.empty.addField(
          Field.makeArrayField(
            "pairs",
            Schema.Struct({ a: Schema.Number, b: Schema.Number }).check(
              Schema.makeFilter((pair) => pair.a < pair.b || "a must be less than b")
            )
          )
        ),
        { fields: { pairs: { a: NumberInput, b: NumberInput } }, mode: { validation }, onSubmit: () => {} }
      )
      const View = () => {
        const submit = useAtomSet(() => form.submit)
        const fieldErrors = useAtomValue(() => form.fieldErrors)
        return (
          <>
            <form.pairs>
              {(ops) => (
                <Index each={ops.items}>
                  {(_item, index) => (
                    <form.pairs.Item index={index}>
                      <form.pairs.a />
                      <form.pairs.b />
                    </form.pairs.Item>
                  )}
                </Index>
              )}
            </form.pairs>
            <button onClick={() => submit()} data-testid="submit">submit</button>
            <pre data-testid="field-errors">{JSON.stringify([...fieldErrors()])}</pre>
          </>
        )
      }
      render(() => (
        <form.Initialize defaultValues={{ pairs: [{ a: 3, b: 2 }] }}>
          <View />
        </form.Initialize>
      ))
      const fieldErrors = () => JSON.parse(screen.getByTestId("field-errors").textContent!)

      await user.click(screen.getByTestId("submit"))
      await waitFor(() => expect(fieldErrors()).toEqual([["pairs", "a must be less than b"]]))

      await user.clear(screen.getByLabelText("pairs[0].b"))
      await user.type(screen.getByLabelText("pairs[0].b"), "9")
      await waitFor(() => expect(fieldErrors()).toEqual([]))

      await user.clear(screen.getByLabelText("pairs[0].b"))
      await user.type(screen.getByLabelText("pairs[0].b"), "1")
      await waitFor(() => expect(fieldErrors()).toEqual([["pairs", "a must be less than b"]]))
    }
  )

  it("clears a primitive item's error on the array field once the bad item is removed", async () => {
    const user = userEvent.setup()
    const form = FormSolid.make(
      FormBuilder.empty.addField(
        Field.makeArrayField("tags", Schema.String.check(Schema.isNonEmpty({ message: "Tag is required" })))
      ),
      { fields: { tags: {} }, onSubmit: () => {} }
    )
    const View = () => {
      const submit = useAtomSet(() => form.submit)
      const fieldErrors = useAtomValue(() => form.fieldErrors)
      return (
        <>
          <form.tags>
            {(ops) => (
              <Index each={ops.items}>
                {(tag, index) => <button onClick={() => ops.remove(index)}>{`remove ${index}: ${tag()}`}</button>}
              </Index>
            )}
          </form.tags>
          <button onClick={() => submit()} data-testid="submit">submit</button>
          <pre data-testid="field-errors">{JSON.stringify([...fieldErrors()])}</pre>
        </>
      )
    }
    render(() => (
      <form.Initialize defaultValues={{ tags: ["t", ""] }}>
        <View />
      </form.Initialize>
    ))
    const fieldErrors = () => JSON.parse(screen.getByTestId("field-errors").textContent!)

    await user.click(screen.getByTestId("submit"))
    await waitFor(() => expect(fieldErrors()).toEqual([["tags", "Tag is required"]]))

    await user.click(screen.getByText("remove 1:"))
    await waitFor(() => expect(fieldErrors()).toEqual([]))
  })
})

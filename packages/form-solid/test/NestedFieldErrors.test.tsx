import { useAtomSet, useAtomValue } from "@effect/atom-solid"
import { Field, FormBuilder, FormSolid } from "@lucas-barake/effect-form-solid"
import { render, screen } from "@solidjs/testing-library"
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
})

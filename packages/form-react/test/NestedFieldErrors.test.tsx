import { RegistryContext, useAtomSet, useAtomValue } from "@effect/atom-react"
import { Field, FormBuilder, FormReact } from "@lucas-barake/effect-form-react"
import { render, screen, waitFor } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import * as Effect from "effect/Effect"
import * as Option from "effect/Option"
import * as AtomRegistry from "effect/reactivity/AtomRegistry"
import * as Schema from "effect/Schema"
import { describe, expect, it } from "vitest"

const Coords: FormReact.FieldComponent<{ readonly lat: number }> = ({ field }) => (
  <div>
    <input
      type="number"
      value={field.value.lat}
      onChange={(e) => field.onChange({ lat: Number(e.target.value) })}
      data-testid="lat"
    />
    <span data-testid="coordinates-error">{Option.getOrElse(field.error, () => "-")}</span>
  </div>
)

const Name: FormReact.FieldComponent<string> = ({ field }) => (
  <span data-testid={`${field.path}-error`}>{Option.getOrElse(field.error, () => "-")}</span>
)

describe("errors below a field key", () => {
  it("shows a struct-valued field's decode error on the field and in fieldErrors after submit", async () => {
    const user = userEvent.setup()
    let submitted = false
    const form = FormReact.make(
      FormBuilder.empty.addField(
        "coordinates",
        Schema.Struct({ lat: Schema.Finite.check(Schema.isGreaterThan(0)) })
      ),
      {
        fields: { coordinates: Coords },
        onSubmit: () => {
          submitted = true
        }
      }
    )
    const View = () => {
      const submit = useAtomSet(form.submit)
      const fieldErrors = useAtomValue(form.fieldErrors)
      return (
        <>
          <form.coordinates />
          <button onClick={() => submit()} data-testid="submit">submit</button>
          <pre data-testid="field-errors">{JSON.stringify([...fieldErrors])}</pre>
        </>
      )
    }
    render(
      <RegistryContext.Provider value={AtomRegistry.make()}>
        <form.Initialize defaultValues={{ coordinates: { lat: -1 } }}>
          <View />
        </form.Initialize>
      </RegistryContext.Provider>
    )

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
    const form = FormReact.make(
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
        fields: {
          items: {
            name: Name,
            address: ({ field }) => (
              <span data-testid={`${field.path}-error`}>{Option.getOrElse(field.error, () => "-")}</span>
            )
          }
        },
        onSubmit: () => {}
      }
    )
    const View = () => {
      const submit = useAtomSet(form.submit)
      const fieldErrors = useAtomValue(form.fieldErrors)
      return (
        <>
          <form.items>
            {({ items }) =>
              items.map((_, index) => (
                <form.items.Item key={index} index={index}>
                  <form.items.name />
                  <form.items.address />
                </form.items.Item>
              ))}
          </form.items>
          <button onClick={() => submit()} data-testid="submit">submit</button>
          <pre data-testid="field-errors">{JSON.stringify([...fieldErrors])}</pre>
        </>
      )
    }
    render(
      <RegistryContext.Provider value={AtomRegistry.make()}>
        <form.Initialize
          defaultValues={{ items: [{ name: "a", address: { city: "Paris" } }, { name: "b", address: { city: "" } }] }}
        >
          <View />
        </form.Initialize>
      </RegistryContext.Provider>
    )

    await user.click(screen.getByTestId("submit"))

    expect(await screen.findByTestId("items[1].address-error")).toHaveTextContent("City is required")
    expect(screen.getByTestId("items[0].address-error")).toHaveTextContent("-")
    expect(JSON.parse(screen.getByTestId("field-errors").textContent!)).toEqual([
      ["items[1].address", "City is required"]
    ])
  })

  it("clears a struct field's own check error once the user fixes it in a form with an async refinement", async () => {
    const user = userEvent.setup()
    const Range: FormReact.FieldComponent<{ readonly min: number; readonly max: number }> = ({ field }) => (
      <div>
        <input
          aria-label="min"
          value={String(field.value.min)}
          onChange={(e) => field.onChange({ ...field.value, min: Number(e.target.value) })}
        />
        <span data-testid="range-error">{Option.getOrElse(field.error, () => "-")}</span>
      </div>
    )
    const form = FormReact.make(
      FormBuilder.empty
        .addField(
          "range",
          Schema.Struct({ min: Schema.Number, max: Schema.Number }).check(
            Schema.makeFilter((range) => range.min <= range.max || "min must not exceed max")
          )
        )
        .refineEffect(() => Effect.succeed(true)),
      { fields: { range: Range }, onSubmit: () => {} }
    )
    const View = () => {
      const submit = useAtomSet(form.submit)
      return (
        <>
          <form.range />
          <button onClick={() => submit()} data-testid="submit">submit</button>
        </>
      )
    }
    render(
      <RegistryContext.Provider value={AtomRegistry.make()}>
        <form.Initialize defaultValues={{ range: { min: 3, max: 2 } }}>
          <View />
        </form.Initialize>
      </RegistryContext.Provider>
    )

    await user.click(screen.getByTestId("submit"))
    expect(await screen.findByText("min must not exceed max")).toBeInTheDocument()

    await user.clear(screen.getByLabelText("min"))
    await user.type(screen.getByLabelText("min"), "1")

    await waitFor(() => expect(screen.getByTestId("range-error")).toHaveTextContent("-"))
  })
})

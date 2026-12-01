import { useAtomSet } from "@effect/atom-solid"
import { FormBuilder, FormSolid } from "@lucas-barake/effect-form-solid"
import { render, screen, waitFor } from "@solidjs/testing-library"
import { userEvent } from "@testing-library/user-event"
import * as Schema from "effect/Schema"
import { describe, expect, it } from "vitest"

type Save = (name: string) => void

const builder = FormBuilder.empty.addField("name", Schema.String)

describe("submit arguments", () => {
  it("rejects a function argument at compile time", () => {
    // @ts-expect-error useAtomSet would call the function as an updater
    FormSolid.make(builder, { fields: { name: () => null }, onSubmit: (save: Save, { decoded }) => save(decoded.name) })
  })

  it("delivers a handler wrapped in an object to onSubmit through useAtomSet", async () => {
    const user = userEvent.setup()
    const saved: Array<string> = []
    const form = FormSolid.make(builder, {
      fields: { name: () => null },
      onSubmit: ({ handleSave }: { readonly handleSave: Save }, { decoded }) => handleSave(decoded.name)
    })
    const View = () => {
      const submit = useAtomSet(() => form.submit)
      return <button onClick={() => submit({ handleSave: (name) => saved.push(name) })}>submit</button>
    }
    render(() => (
      <form.Initialize defaultValues={{ name: "x" }}>
        <View />
      </form.Initialize>
    ))

    await user.click(screen.getByText("submit"))

    await waitFor(() => expect(saved).toEqual(["x"]))
  })
})

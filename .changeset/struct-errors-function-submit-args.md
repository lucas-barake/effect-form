---
"@lucas-barake/effect-form": minor
"@lucas-barake/effect-form-react": minor
"@lucas-barake/effect-form-solid": minor
---

Schema errors inside a field's value now show after submit and validate. An error such as `coordinates.lat` in a struct-valued field, a nested struct, a `Schema.Class` value or an array held by a non-array field shows on that field, an error below an array item's property shows on the item field, and a primitive item's error or an item-level refinement shows on the array field. Before, these errors blocked submit without being shown anywhere. Each error shows on the closest field that displays errors, in `field.error`, `fieldErrors` and `getFieldAtoms`. A refinement aimed at a path that is not a field shows as the form-level error. `errorsAtom` in core still stores errors under their full schema path. An array field's error now follows edits like other fields, and in a form with `refineEffect`, a field's own check error now clears once the value is fixed.

Breaking: `onSubmit`'s first parameter can no longer be a type a function can be passed as, because `useAtomSet` and `useAtom` call a function argument as an updater instead of submitting it, so `onSubmit` received `undefined`. These now fail to compile:

- A function type, or a union with one such as `((name: string) => void) | undefined`. Code that passed a function through `useAtomSet(form.submit, { mode: "promise" })`, `useAtom` in promise mode or `registry.set` worked before and must now wrap it in an object: `onSubmit: ({ handleSave }: { readonly handleSave: (name: string) => void }, ctx) => ...` and `submit({ handleSave })`.
- `unknown`, `object` and `{}`. Use the specific type, or wrap the value in an object.
- A generic type parameter, such as `onSubmit: (args: T, ctx) => ...` inside `function makeForm<T extends { readonly id: string }>()`, since `T` could be a function. Pass `{ value: T }` instead.

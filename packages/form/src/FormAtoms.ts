import * as Duration from "effect/Duration"
import * as Effect from "effect/Effect"
import * as Equal from "effect/Equal"
import { pipe } from "effect/Function"
import * as Option from "effect/Option"
import * as Predicate from "effect/Predicate"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import * as Atom from "effect/reactivity/Atom"
import * as Schema from "effect/Schema"
import * as Field from "./Field.ts"
import * as FormBuilder from "./FormBuilder.ts"
import { recalculateDirtyFieldsForArray, recalculateDirtySubtree } from "./internal/dirty.ts"
import * as Mode from "./Mode.ts"
import { getNestedValue, isPathOrParentDirty, setNestedValue } from "./Path.ts"
import * as Validation from "./Validation.ts"

export interface FieldAtoms {
  readonly valueAtom: Atom.Writable<unknown, unknown>
  readonly initialValueAtom: Atom.Atom<unknown>
  readonly touchedAtom: Atom.Writable<boolean, boolean>
  readonly errorAtom: Atom.Atom<Option.Option<Validation.ErrorEntry>>
  readonly isDirtyAtom: Atom.Atom<boolean>
  readonly validationAtom: Atom.AtomResultFn<unknown, void, Schema.SchemaError>
  readonly displayErrorAtom: Atom.Atom<Option.Option<string>>
  readonly fieldValidationCountAtom: Atom.Writable<number, number>
  readonly shouldValidateAtom: Atom.Atom<boolean>
  readonly triggerValidationAtom: Atom.Atom<void>
}

export interface PublicFieldAtoms<E,> {
  readonly value: Atom.Atom<Option.Option<E>>
  readonly error: Atom.Atom<Option.Option<string>>
  readonly isDirty: Atom.Atom<boolean>
  readonly isTouched: Atom.Atom<boolean>
  readonly isValidating: Atom.Atom<boolean>
  readonly setValue: Atom.Writable<void, E | ((prev: E) => E)>
  readonly setTouched: Atom.Writable<void, boolean>
  readonly validate: Atom.Writable<void, void>
}

export interface FormAtomsConfig<TFields extends Field.FieldsRecord, R, A, E, SubmitArgs = void,> {
  readonly runtime: Atom.AtomRuntime<R, any>
  readonly formBuilder: FormBuilder.FormBuilder<TFields, R>
  readonly mode?: Mode.FormMode
  readonly reactivityKeys?: ReadonlyArray<unknown> | Readonly<Record<string, ReadonlyArray<unknown>>> | undefined
  readonly onSubmit: (
    args: SubmitArgs,
    ctx: {
      readonly decoded: Field.DecodedFromFields<TFields>
      readonly encoded: Field.EncodedFromFields<TFields>
      readonly get: Atom.FnContext
    }
  ) => A | PromiseLike<A> | Effect.Effect<A, E, R>
  /** Declare after `onSubmit`: TypeScript infers `E` left to right. */
  readonly submitErrors?: (error: E) => ReadonlyArray<SubmitError<TFields>>
}

/**
 * Rejects submit arguments that a function can be passed as. `useAtomSet` and
 * `useAtom` call a function argument as an updater instead of passing it to
 * `submit`, so `onSubmit` would never receive it. Wrap it in an object, such as
 * `{ handleSave }`, or `{ value: T }` for a generic argument.
 */
export type SubmitArgsGuard<SubmitArgs,> = 0 extends 1 & SubmitArgs ? unknown
  : [(...args: Array<any>) => any] extends [SubmitArgs] ? {
      readonly onSubmit: {
        readonly "onSubmit's first parameter must not accept a function: useAtomSet and useAtom call a function argument as an updater instead of submitting it. Wrap it in an object such as { handleSave }.":
          never
      }
    }
  : unknown

export interface SubmitError<TFields extends Field.FieldsRecord,> {
  readonly path: Field.FieldPath<TFields>
  readonly message: string
}

interface SubmitErrorEntry {
  readonly message: string
  readonly value: unknown
}

export type FieldRefs<TFields extends Field.FieldsRecord,> = {
  readonly [K in keyof TFields]: TFields[K] extends Field.FieldDef<any, infer S>
    ? FormBuilder.FieldRef<Schema.Codec.Encoded<S>>
    : TFields[K] extends Field.ArrayFieldDef<any, infer S>
      ? FormBuilder.FieldRef<ReadonlyArray<Schema.Codec.Encoded<S>>>
    : never
}

export interface FormAtoms<TFields extends Field.FieldsRecord, R, A = void, E = never, SubmitArgs = void,> {
  readonly stateAtom: Atom.Writable<
    Option.Option<FormBuilder.FormState<TFields>>,
    Option.Option<FormBuilder.FormState<TFields>>
  >
  readonly errorsAtom: Atom.Writable<Map<string, Validation.ErrorEntry>, Map<string, Validation.ErrorEntry>>
  readonly rootErrorAtom: Atom.Atom<Option.Option<string>>
  readonly fieldErrorsAtom: Atom.Atom<ReadonlyMap<Field.FieldPath<TFields>, string>>
  readonly valuesAtom: Atom.Atom<Option.Option<Field.EncodedFromFields<TFields>>>
  readonly dirtyFieldsAtom: Atom.Atom<ReadonlySet<string>>
  readonly isDirtyAtom: Atom.Atom<boolean>
  readonly submitCountAtom: Atom.Atom<number>
  readonly validationCountAtom: Atom.Atom<number>
  readonly lastSubmittedValuesAtom: Atom.Atom<Option.Option<FormBuilder.SubmittedValues<TFields>>>
  readonly changedSinceSubmitFieldsAtom: Atom.Atom<ReadonlySet<string>>
  readonly hasChangedSinceSubmitAtom: Atom.Atom<boolean>

  readonly submitAtom: Atom.AtomResultFn<SubmitArgs, A, E | Schema.SchemaError>
  readonly validateAtom: Atom.AtomResultFn<void, void, never>

  readonly combinedSchema: Schema.Codec<Field.DecodedFromFields<TFields>, Field.EncodedFromFields<TFields>, R>

  readonly fieldRefs: FieldRefs<TFields>

  readonly getOrCreateValidationAtom: (
    fieldPath: string,
    schema: Schema.Top
  ) => Atom.AtomResultFn<unknown, void, Schema.SchemaError>

  readonly getOrCreateFieldAtoms: (fieldPath: string, schema: Schema.Top) => FieldAtoms

  readonly resetValidationAtoms: (ctx: { set: <R, W,>(atom: Atom.Writable<R, W>, value: W) => void }) => void

  readonly operations: FormOperations<TFields>

  readonly initializeAtom: Atom.Writable<void, Field.EncodedFromFields<TFields>>
  readonly resetAtom: Atom.Writable<void, void>
  readonly revertToLastSubmitAtom: Atom.Writable<void, void>
  readonly setValuesAtom: Atom.Writable<Field.EncodedFromFields<TFields>>

  readonly getFieldAtoms: <S,>(field: FormBuilder.FieldRef<S>) => PublicFieldAtoms<S>

  /**
   * Root anchor atom for the form's dependency graph.
   * Mount this atom to keep all form state alive even when field components unmount.
   *
   * Useful for:
   * - Multi-step wizards where steps unmount but state should persist
   * - Conditional fields (toggles) where state should survive visibility changes
   *
   * @example
   * ```tsx
   * // Keep form state alive at wizard root level
   * function Wizard() {
   *   useAtomMount(step1Form.mount)
   *   useAtomMount(step2Form.mount)
   *   return currentStep === 1 ? <Step1 /> : <Step2 />
   * }
   * ```
   */
  readonly autoSubmitAtom: Atom.Atom<void>
  readonly onBlurSubmitAtom: Atom.Writable<void, void>

  readonly mountAtom: Atom.Atom<void>

  readonly keepAliveActiveAtom: Atom.Writable<boolean, boolean>
}

export interface FormOperations<TFields extends Field.FieldsRecord,> {
  readonly createInitialState: (defaultValues: Field.EncodedFromFields<TFields>) => FormBuilder.FormState<TFields>

  readonly createResetState: (state: FormBuilder.FormState<TFields>) => FormBuilder.FormState<TFields>

  readonly createSubmitState: (state: FormBuilder.FormState<TFields>) => FormBuilder.FormState<TFields>

  readonly setFieldValue: (
    state: FormBuilder.FormState<TFields>,
    fieldPath: string,
    value: unknown
  ) => FormBuilder.FormState<TFields>

  readonly setFormValues: (
    state: FormBuilder.FormState<TFields>,
    values: Field.EncodedFromFields<TFields>
  ) => FormBuilder.FormState<TFields>

  readonly setFieldTouched: (
    state: FormBuilder.FormState<TFields>,
    fieldPath: string,
    touched: boolean
  ) => FormBuilder.FormState<TFields>

  readonly appendArrayItem: (
    state: FormBuilder.FormState<TFields>,
    arrayPath: string,
    itemSchema: Schema.Top,
    value?: unknown
  ) => FormBuilder.FormState<TFields>

  readonly removeArrayItem: (
    state: FormBuilder.FormState<TFields>,
    arrayPath: string,
    index: number
  ) => FormBuilder.FormState<TFields>

  readonly swapArrayItems: (
    state: FormBuilder.FormState<TFields>,
    arrayPath: string,
    indexA: number,
    indexB: number
  ) => FormBuilder.FormState<TFields>

  readonly moveArrayItem: (
    state: FormBuilder.FormState<TFields>,
    arrayPath: string,
    fromIndex: number,
    toIndex: number
  ) => FormBuilder.FormState<TFields>

  readonly revertToLastSubmit: (state: FormBuilder.FormState<TFields>) => FormBuilder.FormState<TFields>
}

const getStateOrThrow = <TFields extends Field.FieldsRecord,>(
  state: Option.Option<FormBuilder.FormState<TFields>>,
  fieldPath: string
): FormBuilder.FormState<TFields> => {
  if (Option.isNone(state)) {
    throw new Error(
      `Field "${fieldPath}" was read before the form was initialized. ` +
        "Form state does not exist until initialization: render your fields inside " +
        "<form.Initialize defaultValues={...}> (React/Solid), or set the form state before reading field atoms. " +
        `See the "Basic Form Setup" section of the README.`
    )
  }
  return state.value
}

export const make = <TFields extends Field.FieldsRecord, R, A, E = never, SubmitArgs = void,>(
  config: FormAtomsConfig<TFields, R, A, E, SubmitArgs> & SubmitArgsGuard<SubmitArgs>
): FormAtoms<TFields, R, A, E, SubmitArgs> => {
  const { formBuilder, runtime } = config
  const { fields } = formBuilder
  const parsedMode = Mode.parse(config.mode)

  // A zero (or absent) debounce means "fire synchronously", so only a strictly
  // positive duration goes through `Atom.debounce`.
  const positiveDebounce = (input: Duration.Input | null): Duration.Input | null =>
    input !== null && Duration.toMillis(Duration.fromInputUnsafe(input)) > 0 ? input : null

  const validationDebounce = parsedMode.validation === "onChange" && !parsedMode.autoSubmit
    ? positiveDebounce(parsedMode.debounce)
    : null
  const autoSubmitDebounce = positiveDebounce(parsedMode.debounce)

  const combinedSchema = FormBuilder.buildSchema(formBuilder)

  const stateAtom = Atom.make(Option.none<FormBuilder.FormState<TFields>>()).pipe(Atom.setIdleTTL(0))

  // Every initialization stores a new, never reused id, so work started before
  // it (an in-flight submit or validate, an auto-submit build) can tell that the
  // form was initialized again. The id lives outside stateAtom so that state
  // keeps its plain writable semantics.
  let lastSessionId = 0
  const sessionIdAtom = Atom.make(0).pipe(Atom.setIdleTTL(0))

  // Mounting keeps the id node alive for the lifetime of the calling fn atom.
  // Otherwise it could be swept mid-flight and come back at its initial 0.
  const captureSession = (get: Atom.FnContext) => {
    get.mount(sessionIdAtom)
    const sessionId = get(sessionIdAtom)
    return () => get(sessionIdAtom) === sessionId
  }

  const errorsAtom = Atom.make<Map<string, Validation.ErrorEntry>>(new Map()).pipe(Atom.setIdleTTL(0))

  const submitErrorsAtom = Atom.make<ReadonlyMap<string, SubmitErrorEntry>>(new Map()).pipe(Atom.setIdleTTL(0))

  const itemFieldDefsByArrayKey = new Map<string, ReadonlyArray<Field.FieldDef<string, Schema.Top>>>()
  for (const [key, def] of Object.entries(fields)) {
    if (!Field.isArrayFieldDef(def)) continue
    const itemFieldDefs = Field.extractStructFieldDefs(def.itemSchema)
    if (!itemFieldDefs) continue
    itemFieldDefsByArrayKey.set(key, itemFieldDefs)
  }

  // Errors are stored under the full schema path, but only the root, field keys and
  // struct properties of array items display one. Each error belongs to the
  // closest of those above its path, e.g. "coordinates.lat" to "coordinates".
  const FIELD_PATH_PREFIX = /^([^.[]*)(?:\[(0|[1-9]\d*)\](?:\.([^.[]*))?)?/
  const ownerOf = (path: string): string => {
    const [, key, index, itemKey] = FIELD_PATH_PREFIX.exec(path) as unknown as [string, string, string?, string?]
    if (!Object.hasOwn(fields, key)) return ""
    if (
      index !== undefined && itemKey !== undefined &&
      itemFieldDefsByArrayKey.get(key)?.some((itemDef) => itemDef.key === itemKey) === true
    ) {
      return `${key}[${index}].${itemKey}`
    }
    return key
  }

  const appendPath = (base: string, segments: ReadonlyArray<PropertyKey>): string =>
    segments.reduce<string>(
      (path, segment) =>
        typeof segment === "number"
          ? `${path}[${segment}]`
          : path === ""
          ? String(segment)
          : `${path}.${String(segment)}`,
      base
    )

  const ownedErrorsAtom = Atom.readable((get) => {
    const owned = new Map<string, Validation.ErrorEntry>()
    for (const [path, entry] of get(errorsAtom)) {
      const owner = ownerOf(path)
      if (!owned.has(owner)) owned.set(owner, entry)
    }
    return owned
  }).pipe(Atom.setIdleTTL(0))

  const rootErrorAtom = Atom.readable((get) => {
    // Read both unconditionally, or an unread submit store gets swept.
    const schemaEntry = get(ownedErrorsAtom).get("")
    const submitEntry = get(submitErrorsAtom).get("")
    const entry = schemaEntry ?? submitEntry
    return entry ? Option.some(entry.message) : Option.none<string>()
  }).pipe(Atom.setIdleTTL(0))

  const valuesAtom = Atom.readable((get) => Option.map(get(stateAtom), (state) => state.values)).pipe(
    Atom.setIdleTTL(0)
  )

  const dirtyFieldsAtom = Atom.readable((get) =>
    Option.match(get(stateAtom), {
      onNone: () => new Set<string>(),
      onSome: (state) => state.dirtyFields
    })
  ).pipe(Atom.setIdleTTL(0))

  const isDirtyAtom = Atom.readable((get) =>
    Option.match(get(stateAtom), {
      onNone: () => false,
      onSome: (state) => state.dirtyFields.size > 0
    })
  ).pipe(Atom.setIdleTTL(0))

  const submitCountAtom = Atom.readable((get) =>
    Option.match(get(stateAtom), {
      onNone: () => 0,
      onSome: (state) => state.submitCount
    })
  ).pipe(Atom.setIdleTTL(0))

  const validationCountAtom = Atom.readable((get) =>
    Option.match(get(stateAtom), {
      onNone: () => 0,
      onSome: (state) => state.validationCount
    })
  ).pipe(Atom.setIdleTTL(0))

  const lastSubmittedValuesAtom = Atom.readable((get) =>
    Option.flatMap(get(stateAtom), (state) => state.lastSubmittedValues)
  ).pipe(Atom.setIdleTTL(0))

  const changedSinceSubmitFieldsAtom = Atom.readable((get) =>
    Option.match(get(stateAtom), {
      onNone: () => new Set<string>(),
      onSome: (state) =>
        Option.match(state.lastSubmittedValues, {
          onNone: () => new Set<string>(),
          onSome: (lastSubmitted) => recalculateDirtySubtree(new Set(), lastSubmitted.encoded, state.values, "")
        })
    })
  ).pipe(Atom.setIdleTTL(0))

  const hasChangedSinceSubmitAtom = Atom.readable((get) =>
    Option.match(get(stateAtom), {
      onNone: () => false,
      onSome: (state) => {
        if (Option.isNone(state.lastSubmittedValues)) return false
        if (state.values === state.lastSubmittedValues.value.encoded) return false
        return get(changedSinceSubmitFieldsAtom).size > 0
      }
    })
  ).pipe(Atom.setIdleTTL(0))

  const fieldSchemasByKey = new Map<string, Schema.Top>()
  for (const [key, def] of Object.entries(fields)) {
    if (Field.isArrayFieldDef(def)) {
      fieldSchemasByKey.set(key, Schema.Array(def.itemSchema))
    } else if (Field.isFieldDef(def)) {
      fieldSchemasByKey.set(key, def.schema)
    }
  }

  // Families are keyed by `{ path, schema }` plain objects. `Atom.family` compares
  // keys with structural Hash/Equal, so `path` compares by value while `schema`
  // compares by reference — passing a different schema instance for the same path
  // produces a fresh family entry, preserving the previous schema-identity
  // recreation behavior of the hand-rolled registries.
  interface FieldFamilyKey {
    readonly path: string
    readonly schema: Schema.Top
  }

  // `Atom.family` does not expose iteration, but `resetValidationAtoms` must visit
  // every created entry. These maps record the latest key per path (paths are
  // bounded by the form's field/array-item structure, so no GC concern) and double
  // as the schema-identity record: `family(key)` with a recorded key returns the
  // memoized entry, or harmlessly recreates a fresh one if it was collected.
  const validationKeys = new Map<string, FieldFamilyKey>()
  const fieldAtomsKeys = new Map<string, FieldFamilyKey>()

  const isArrayFieldKey = (path: string): boolean => Object.hasOwn(fields, path) && Field.isArrayFieldDef(fields[path])

  // An array field's own errors can follow item errors that its item fields own,
  // so its live check collects every issue. Other fields stop at the first one:
  // with "all", a later property that dies drops the issues collected before it.
  const validationAtomFamily = Atom.family(
    ({ path, schema }: FieldFamilyKey): Atom.AtomResultFn<unknown, void, Schema.SchemaError> =>
      runtime
        .fn<unknown>()((value: unknown) =>
          pipe(
            Schema.decodeUnknownEffect(schema)(value, {
              errors: isArrayFieldKey(path) ? "all" : "first"
            }) as Effect.Effect<
              unknown,
              Schema.SchemaError,
              R
            >,
            Effect.asVoid
          )
        )
        .pipe(Atom.setIdleTTL(0)) as Atom.AtomResultFn<unknown, void, Schema.SchemaError>
  )

  const getOrCreateValidationAtom = (
    fieldPath: string,
    schema: Schema.Top
  ): Atom.AtomResultFn<unknown, void, Schema.SchemaError> => {
    const key: FieldFamilyKey = { path: fieldPath, schema }
    validationKeys.set(fieldPath, key)
    return validationAtomFamily(key)
  }

  const isDirtyAtomFamily = Atom.family((fieldPath: string): Atom.Atom<boolean> =>
    Atom.readable((get) =>
      isPathOrParentDirty(
        Option.match(get(stateAtom), {
          onNone: () => new Set<string>(),
          onSome: (state) => state.dirtyFields
        }),
        fieldPath
      )
    ).pipe(Atom.setIdleTTL(0))
  )

  const fieldAtomsFamily = Atom.family(({ path: fieldPath, schema }: FieldFamilyKey): FieldAtoms => {
    const valueAtom = Atom.writable(
      (get) => getNestedValue(getStateOrThrow(get(stateAtom), fieldPath).values, fieldPath),
      (ctx, value) => {
        const currentState = getStateOrThrow(ctx.get(stateAtom), fieldPath)
        ctx.set(stateAtom, Option.some(operations.setFieldValue(currentState, fieldPath, value)))
      }
    ).pipe(Atom.setIdleTTL(0))

    const initialValueAtom = Atom.readable((get) =>
      getNestedValue(getStateOrThrow(get(stateAtom), fieldPath).initialValues, fieldPath)
    ).pipe(Atom.setIdleTTL(0))

    const touchedAtom = Atom.writable(
      (get) => (getNestedValue(getStateOrThrow(get(stateAtom), fieldPath).touched, fieldPath) ?? false) as boolean,
      (ctx, value) => {
        const currentState = getStateOrThrow(ctx.get(stateAtom), fieldPath)
        ctx.set(
          stateAtom,
          Option.some({
            ...currentState,
            touched: setNestedValue(currentState.touched, fieldPath, value)
          })
        )
      }
    ).pipe(Atom.setIdleTTL(0))

    const errorAtom = Atom.readable((get) => Option.fromUndefinedOr(get(ownedErrorsAtom).get(fieldPath))).pipe(
      Atom.setIdleTTL(0)
    )

    const isDirtyAtom = isDirtyAtomFamily(fieldPath)

    const validationAtom = getOrCreateValidationAtom(fieldPath, schema)

    const fieldValidationCountAtom = Atom.make(0).pipe(Atom.setIdleTTL(0))

    const shouldValidateAtom = Atom.readable((get) => {
      if (parsedMode.validation === "onChange") return true
      if (parsedMode.validation === "onBlur") return get(touchedAtom) || get(fieldValidationCountAtom) > 0
      return get(submitCountAtom) > 0 || get(validationCountAtom) > 0 || get(fieldValidationCountAtom) > 0
    }).pipe(Atom.setIdleTTL(0))

    const displayErrorAtom = Atom.readable((get) => {
      // Field components mount their own trigger, but no component stands for an
      // array field as a whole, so its displayed error drives its live check.
      if (isArrayFieldKey(fieldPath)) get.mount(triggerValidationAtom)
      const validationResult = get(validationAtom)
      const storedError = get(errorAtom)
      const isDirty = get(isDirtyAtom)
      const isTouched = get(touchedAtom)
      const submitCount = get(submitCountAtom)

      const livePerFieldError = Option.flatMap(
        AsyncResult.error(validationResult),
        (error) => Validation.extractFirstError(error, (path) => ownerOf(appendPath(fieldPath, path)) === fieldPath)
      )
      const hasLiveCheckStarted = !AsyncResult.isInitial(validationResult) || validationResult.waiting

      // Read before branching, or an unread submit store gets swept.
      const submitError = get(submitErrorsAtom).get(fieldPath)
      const isStoredErrorShown = Option.isSome(storedError) &&
        !(storedError.value.source === "field" && hasLiveCheckStarted)

      let validationError: Option.Option<string> = Option.none()
      if (Option.isSome(livePerFieldError)) {
        validationError = livePerFieldError
      } else if (isStoredErrorShown) {
        validationError = Option.map(storedError, (entry) => entry.message)
      } else if (submitError !== undefined && Equal.equals(get(valueAtom), submitError.value)) {
        validationError = Option.some(submitError.message)
      }

      const validationCount = get(validationCountAtom)
      const fieldValidationCount = get(fieldValidationCountAtom)
      const hasAttemptedValidation = submitCount > 0 || validationCount > 0 || fieldValidationCount > 0
      const shouldShowError = parsedMode.validation === "onChange"
        ? isDirty || hasAttemptedValidation
        : parsedMode.validation === "onBlur"
        ? isTouched || hasAttemptedValidation
        : hasAttemptedValidation

      return shouldShowError ? validationError : Option.none()
    }).pipe(Atom.setIdleTTL(0))

    // Every value change produces a fresh box, so `Atom.debounce` (which drops
    // updates that are `Object.is`-equal to its current value) still emits when
    // the value returns to what it was before the burst of changes.
    const debouncedChangeAtom = validationDebounce === null
      ? null
      : Atom.debounce(
        Atom.readable((get) => ({ value: get(valueAtom) })).pipe(Atom.setIdleTTL(0)),
        validationDebounce
      )

    const triggerValidationAtom = Atom.readable((get) => {
      if (debouncedChangeAtom !== null) {
        get.mount(debouncedChangeAtom)
        get.subscribe(debouncedChangeAtom, (change) => {
          if (!get.once(shouldValidateAtom)) return
          get.set(validationAtom, change.value)
        })
      } else {
        let lastValue = get.once(valueAtom)
        get.subscribe(valueAtom, (newValue) => {
          if (newValue === lastValue) return
          lastValue = newValue
          if (!get.once(shouldValidateAtom)) return
          get.set(validationAtom, newValue)
        })
      }

      if (parsedMode.validation === "onBlur") {
        get.subscribe(touchedAtom, (isTouched) => {
          if (isTouched) {
            const currentValue = get.once(valueAtom)
            get.set(validationAtom, currentValue)
          }
        })
      }
    }).pipe(Atom.setIdleTTL(0))

    return {
      valueAtom,
      initialValueAtom,
      touchedAtom,
      errorAtom,
      isDirtyAtom,
      validationAtom,
      fieldValidationCountAtom,
      displayErrorAtom,
      shouldValidateAtom,
      triggerValidationAtom
    }
  })

  // Reusing the key object skips structural hashing on every lookup.
  const getOrCreateFieldAtoms = (fieldPath: string, schema: Schema.Top): FieldAtoms => {
    const recorded = fieldAtomsKeys.get(fieldPath)
    if (recorded !== undefined && recorded.schema === schema) return fieldAtomsFamily(recorded)
    const key: FieldFamilyKey = { path: fieldPath, schema }
    fieldAtomsKeys.set(fieldPath, key)
    return fieldAtomsFamily(key)
  }

  const resetValidationAtoms = (ctx: { set: <R, W,>(atom: Atom.Writable<R, W>, value: W) => void }) => {
    for (const key of validationKeys.values()) {
      ctx.set(validationAtomFamily(key), Atom.Reset)
    }
    for (const key of fieldAtomsKeys.values()) {
      ctx.set(fieldAtomsFamily(key).fieldValidationCountAtom, 0)
    }
  }

  const ITEM_FIELD_PATH = /^(.*)\[(0|[1-9]\d*)\]\.([^.[\]]*)$/

  const isSubmittedFieldPath = (path: string, values: Field.EncodedFromFields<TFields>): boolean => {
    if (path === "" || Object.hasOwn(fields, path)) return true
    const match = ITEM_FIELD_PATH.exec(path)
    if (match === null) return false
    const [, arrayKey, index, itemKey] = match as unknown as [string, string, string, string]
    if (itemFieldDefsByArrayKey.get(arrayKey)?.some((itemDef) => itemDef.key === itemKey) !== true) return false
    const items: unknown = getNestedValue(values, arrayKey)
    return Array.isArray(items) && Number(index) < items.length
  }

  const toSubmitErrorEntries = (
    errors: ReadonlyArray<SubmitError<TFields>>,
    values: Field.EncodedFromFields<TFields>
  ): ReadonlyMap<string, SubmitErrorEntry> => {
    const entries = new Map<string, SubmitErrorEntry>()
    for (const { message, path } of errors) {
      if (!isSubmittedFieldPath(path, values)) {
        throw new Error(
          `submitErrors returned the path "${path}", which matches no field of the submitted form. ` +
            `Use "" for the form-level error, a field name, or an array item path such as "items[0].name" ` +
            "for an item that was submitted."
        )
      }
      if (!entries.has(path)) entries.set(path, { message, value: getNestedValue(values, path) })
    }
    return entries
  }

  const submitAtom = runtime
    .fn<SubmitArgs>()(
      (args, get) =>
        Effect.gen(function*() {
          const state = get(stateAtom)
          // A submit that settles after the form was initialized again must not
          // write the previous session's results into the new one.
          const isSameSession = captureSession(get)
          if (Option.isNone(state)) {
            return yield* Effect.die(
              new Error(
                "submit was called before the form was initialized — mount " +
                  "<form.Initialize defaultValues={...}> before submitting. " +
                  `See the "Basic Form Setup" section of the README.`
              )
            )
          }
          const values = state.value.values
          get.set(errorsAtom, new Map())
          get.set(submitErrorsAtom, new Map())
          const decoded = yield* pipe(
            Schema.decodeUnknownEffect(combinedSchema)(values, { errors: "all" }) as Effect.Effect<
              Field.DecodedFromFields<TFields>,
              Schema.SchemaError,
              R
            >,
            Effect.tapError((parseError) =>
              Effect.sync(() => {
                if (!isSameSession()) return
                const routedErrors = Validation.routeErrorsWithSource(parseError)
                get.set(errorsAtom, routedErrors)
                // Rebase onto the latest state so edits made during the in-flight
                // async decode are preserved instead of clobbered by the snapshot.
                const latest = get(stateAtom)
                const base = Option.isSome(latest) ? latest.value : state.value
                get.set(stateAtom, Option.some(operations.createSubmitState(base)))
              })
            )
          )
          // Rebase onto the latest state so a field edit made while the async
          // decode was running is not silently reverted to the pre-submit snapshot.
          if (isSameSession()) {
            const latestState = get(stateAtom)
            const baseState = Option.isSome(latestState) ? latestState.value : state.value
            get.set(stateAtom, Option.some(operations.createSubmitState(baseState)))
          }
          const result = config.onSubmit(args, { decoded, encoded: values, get })
          // A rejected Promise has no typed error channel, so it surfaces as a
          // defect rather than being mistaken for a successful submit.
          const { submitErrors } = config
          const output = Effect.isEffect(result)
            ? yield* (submitErrors === undefined ? result as Effect.Effect<A, E, R> : pipe(
              result as Effect.Effect<A, E, R>,
              Effect.tapError((error) =>
                Effect.sync(() => {
                  const entries = toSubmitErrorEntries(submitErrors(error), values)
                  if (isSameSession()) get.set(submitErrorsAtom, entries)
                })
              )
            ))
            : Predicate.isPromiseLike(result)
            ? yield* Effect.promise(() => result as PromiseLike<A>)
            : (result as A)
          // Only record the values as "last submitted" once onSubmit has
          // succeeded. A failed onSubmit must not be reported as a successful
          // submit, otherwise revertToLastSubmit / hasChangedSinceSubmit would
          // treat unsaved, failed values as persisted.
          const afterSubmit = get(stateAtom)
          if (Option.isSome(afterSubmit) && isSameSession()) {
            get.set(
              stateAtom,
              Option.some({
                ...afterSubmit.value,
                lastSubmittedValues: Option.some({ encoded: values, decoded })
              })
            )
          }
          return output
        }),
      config.reactivityKeys ? { reactivityKeys: config.reactivityKeys } : undefined
    )
    .pipe(Atom.setIdleTTL(0)) as Atom.AtomResultFn<SubmitArgs, A, E | Schema.SchemaError>

  const validateAtom = runtime
    .fn<void>()(
      (_: void, get) =>
        Effect.gen(function*() {
          const state = get(stateAtom)
          const isSameSession = captureSession(get)
          if (Option.isNone(state)) return
          const values = state.value.values
          get.set(errorsAtom, new Map())
          yield* pipe(
            Schema.decodeUnknownEffect(combinedSchema)(values, { errors: "all" }) as Effect.Effect<
              Field.DecodedFromFields<TFields>,
              Schema.SchemaError,
              R
            >,
            Effect.catchTag("SchemaError", (parseError) =>
              Effect.sync(() => {
                if (!isSameSession()) return
                const routedErrors = Validation.routeErrorsWithSource(parseError)
                get.set(errorsAtom, routedErrors)
              }))
          )
          const currentState = get(stateAtom)
          if (Option.isSome(currentState) && isSameSession()) {
            get.set(
              stateAtom,
              Option.some({
                ...currentState.value,
                validationCount: currentState.value.validationCount + 1
              })
            )
          }
        })
    )
    .pipe(Atom.setIdleTTL(0)) as Atom.AtomResultFn<void, void, never>

  const fieldRefs = Object.fromEntries(
    Object.keys(fields).map((key) => [key, FormBuilder.makeFieldRef(key)])
  ) as FieldRefs<TFields>

  const operations: FormOperations<TFields> = {
    createInitialState: (defaultValues) => ({
      values: defaultValues,
      initialValues: defaultValues,
      lastSubmittedValues: Option.none(),
      touched: Field.createTouchedRecord(fields, false) as { readonly [K in keyof TFields]: boolean },
      submitCount: 0,
      validationCount: 0,
      dirtyFields: new Set()
    }),

    createResetState: (state) => ({
      values: state.initialValues,
      initialValues: state.initialValues,
      lastSubmittedValues: Option.none(),
      touched: Field.createTouchedRecord(fields, false) as { readonly [K in keyof TFields]: boolean },
      submitCount: 0,
      validationCount: 0,
      dirtyFields: new Set()
    }),

    createSubmitState: (state) => ({
      ...state,
      touched: Field.createTouchedRecord(fields, true) as { readonly [K in keyof TFields]: boolean },
      submitCount: state.submitCount + 1
    }),

    setFieldValue: (state, fieldPath, value) => {
      const newValues = setNestedValue(state.values, fieldPath, value)
      const newDirtyFields = recalculateDirtySubtree(state.dirtyFields, state.initialValues, newValues, fieldPath)
      return {
        ...state,
        values: newValues as Field.EncodedFromFields<TFields>,
        dirtyFields: newDirtyFields
      }
    },

    setFormValues: (state, values) => {
      const newDirtyFields = recalculateDirtySubtree(state.dirtyFields, state.initialValues, values, "")
      return {
        ...state,
        values,
        dirtyFields: newDirtyFields
      }
    },

    setFieldTouched: (state, fieldPath, touched) => ({
      ...state,
      touched: setNestedValue(state.touched, fieldPath, touched) as { readonly [K in keyof TFields]: boolean }
    }),

    appendArrayItem: (state, arrayPath, itemSchema, value) => {
      const newItem = value ?? Field.getDefaultFromSchema(itemSchema)
      const currentItems = (getNestedValue(state.values, arrayPath) ?? []) as ReadonlyArray<unknown>
      const newItems = [...currentItems, newItem]
      return {
        ...state,
        values: setNestedValue(state.values, arrayPath, newItems) as Field.EncodedFromFields<TFields>,
        dirtyFields: recalculateDirtyFieldsForArray(state.dirtyFields, state.initialValues, arrayPath, newItems)
      }
    },

    removeArrayItem: (state, arrayPath, index) => {
      const currentItems = (getNestedValue(state.values, arrayPath) ?? []) as ReadonlyArray<unknown>
      const newItems = currentItems.filter((_, i) => i !== index)
      return {
        ...state,
        values: setNestedValue(state.values, arrayPath, newItems) as Field.EncodedFromFields<TFields>,
        dirtyFields: recalculateDirtyFieldsForArray(state.dirtyFields, state.initialValues, arrayPath, newItems)
      }
    },

    swapArrayItems: (state, arrayPath, indexA, indexB) => {
      const currentItems = (getNestedValue(state.values, arrayPath) ?? []) as ReadonlyArray<unknown>
      if (
        indexA < 0 ||
        indexA >= currentItems.length ||
        indexB < 0 ||
        indexB >= currentItems.length ||
        indexA === indexB
      ) {
        return state
      }
      const newItems = [...currentItems]
      const temp = newItems[indexA]
      newItems[indexA] = newItems[indexB]
      newItems[indexB] = temp
      return {
        ...state,
        values: setNestedValue(state.values, arrayPath, newItems) as Field.EncodedFromFields<TFields>,
        dirtyFields: recalculateDirtyFieldsForArray(state.dirtyFields, state.initialValues, arrayPath, newItems)
      }
    },

    moveArrayItem: (state, arrayPath, fromIndex, toIndex) => {
      const currentItems = (getNestedValue(state.values, arrayPath) ?? []) as ReadonlyArray<unknown>
      if (
        fromIndex < 0 ||
        fromIndex >= currentItems.length ||
        toIndex < 0 ||
        toIndex > currentItems.length ||
        fromIndex === toIndex
      ) {
        return state
      }
      const newItems = [...currentItems]
      const [item] = newItems.splice(fromIndex, 1)
      newItems.splice(toIndex, 0, item)
      return {
        ...state,
        values: setNestedValue(state.values, arrayPath, newItems) as Field.EncodedFromFields<TFields>,
        dirtyFields: recalculateDirtyFieldsForArray(state.dirtyFields, state.initialValues, arrayPath, newItems)
      }
    },

    revertToLastSubmit: (state) => {
      if (Option.isNone(state.lastSubmittedValues)) {
        return state
      }

      const lastEncoded = state.lastSubmittedValues.value.encoded
      if (state.values === lastEncoded) {
        return state
      }

      const newDirtyFields = recalculateDirtySubtree(state.dirtyFields, state.initialValues, lastEncoded, "")

      return {
        ...state,
        values: lastEncoded,
        dirtyFields: newDirtyFields
      }
    }
  }

  const clearValidationResults = (get: Atom.FnContext) => {
    get.set(errorsAtom, new Map())
    get.set(submitErrorsAtom, new Map())
    resetValidationAtoms(get)
  }

  const withoutRootSubmitError = (
    submitErrors: ReadonlyMap<string, SubmitErrorEntry>
  ): ReadonlyMap<string, SubmitErrorEntry> => {
    if (!submitErrors.has("")) return submitErrors
    const next = new Map(submitErrors)
    next.delete("")
    return next
  }

  // Registry nodes outlive an unmount until a scheduled sweep, so a form that
  // remounts in the same registry still holds the previous visit's validation
  // results and subscriptions. Writing the fresh state through a batched
  // fnSync lets those subscribers see a fully updated graph, and clearing the
  // validation results drops anything computed against the old state.
  const initializeAtom = Atom.fnSync<Field.EncodedFromFields<TFields>>()(
    (defaultValues, get) => {
      get.set(stateAtom, Option.some(operations.createInitialState(defaultValues)))
      get.set(sessionIdAtom, ++lastSessionId)
      clearValidationResults(get)
    },
    { initialValue: undefined as void }
  ).pipe(Atom.setIdleTTL(0))

  const resetAtom = Atom.fnSync<void>()(
    (_: void, get) => {
      const state = get(stateAtom)
      if (Option.isNone(state)) return
      get.set(stateAtom, Option.some(operations.createResetState(state.value)))
      clearValidationResults(get)
      get.set(submitAtom, Atom.Reset)
      get.set(validateAtom, Atom.Reset)
    },
    { initialValue: undefined as void }
  ).pipe(Atom.setIdleTTL(0))

  const revertToLastSubmitAtom = Atom.fnSync<void>()(
    (_: void, get) => {
      const state = get(stateAtom)
      if (Option.isNone(state)) return
      get.set(stateAtom, Option.some(operations.revertToLastSubmit(state.value)))
      get.set(errorsAtom, new Map())
      get.set(submitErrorsAtom, withoutRootSubmitError(get(submitErrorsAtom)))
    },
    { initialValue: undefined as void }
  ).pipe(Atom.setIdleTTL(0))

  const setValuesAtom = Atom.writable(
    (get): Field.EncodedFromFields<TFields> =>
      pipe(
        get(stateAtom),
        Option.map((s) => s.values),
        Option.getOrElse(() => undefined as never)
      ),
    (ctx, values: Field.EncodedFromFields<TFields>) => {
      const state = ctx.get(stateAtom)
      if (Option.isNone(state)) return
      ctx.set(stateAtom, Option.some(operations.setFormValues(state.value, values)))
      ctx.set(errorsAtom, new Map())
      ctx.set(submitErrorsAtom, withoutRootSubmitError(ctx.get(submitErrorsAtom)))
    }
  ).pipe(Atom.setIdleTTL(0))

  const setValueFamily = Atom.family((fieldKey: string): Atom.Writable<void, any> =>
    Atom.fnSync<any>()(
      (update, get) => {
        const state = get(stateAtom)
        if (Option.isNone(state)) return

        const currentValue = getNestedValue(state.value.values, fieldKey)
        const newValue = typeof update === "function" ? update(currentValue) : update

        get.set(stateAtom, Option.some(operations.setFieldValue(state.value, fieldKey, newValue)))
        // Don't clear errors - display logic handles showing/hiding based on source + validation state
      },
      { initialValue: undefined as void }
    ).pipe(Atom.setIdleTTL(0))
  )

  const publicFieldAtomsFamily = Atom.family((fieldKey: string): PublicFieldAtoms<unknown> => {
    const schema = fieldSchemasByKey.get(fieldKey)
    if (!schema) throw new Error(`No schema found for field "${fieldKey}"`)

    const internal = getOrCreateFieldAtoms(fieldKey, schema)

    const value = Atom.readable((get) => Option.map(get(stateAtom), (state) => getNestedValue(state.values, fieldKey)))
      .pipe(Atom.setIdleTTL(0))

    const error = Atom.readable((get) =>
      Option.match(get(stateAtom), {
        onNone: () => Option.none<string>(),
        onSome: () => get(internal.displayErrorAtom)
      })
    ).pipe(Atom.setIdleTTL(0))

    const isDirty = isDirtyAtomFamily(fieldKey)

    const isTouched = Atom.readable((get) =>
      Option.match(get(stateAtom), {
        onNone: () => false,
        onSome: (state) => (getNestedValue(state.touched, fieldKey) ?? false) as boolean
      })
    ).pipe(Atom.setIdleTTL(0))

    const isValidating = Atom.readable((get) => AsyncResult.isWaiting(get(internal.validationAtom))).pipe(
      Atom.setIdleTTL(0)
    )

    const setValueAtom = setValueFamily(fieldKey)

    const setTouchedAtom = Atom.fnSync<boolean>()(
      (touched, get) => {
        const state = get(stateAtom)
        if (Option.isNone(state)) return
        get.set(stateAtom, Option.some(operations.setFieldTouched(state.value, fieldKey, touched)))
      },
      { initialValue: undefined as void }
    ).pipe(Atom.setIdleTTL(0))

    const validateFieldAtom = Atom.fnSync<void>()(
      (_: void, get) => {
        const value = get(internal.valueAtom)
        get.set(internal.validationAtom as Atom.Writable<any, any>, value)
        get.set(internal.fieldValidationCountAtom, get(internal.fieldValidationCountAtom) + 1)
      },
      { initialValue: undefined as void }
    ).pipe(Atom.setIdleTTL(0))

    return {
      value,
      error,
      isDirty,
      isTouched,
      isValidating,
      setValue: setValueAtom,
      setTouched: setTouchedAtom,
      validate: validateFieldAtom
    }
  })

  const getFieldAtoms = <S,>(field: FormBuilder.FieldRef<S>): PublicFieldAtoms<S> =>
    publicFieldAtomsFamily(field.key) as PublicFieldAtoms<S>

  const fieldErrorsAtom = Atom.readable((get) => {
    const fieldErrors = new Map<Field.FieldPath<TFields>, string>()
    const state = get(stateAtom)
    if (Option.isNone(state)) return fieldErrors
    const addDisplayedError = (path: string, schema: Schema.Top) => {
      const error = get(getOrCreateFieldAtoms(path, schema).displayErrorAtom)
      if (Option.isSome(error)) fieldErrors.set(path as Field.FieldPath<TFields>, error.value)
    }
    for (const [key, schema] of fieldSchemasByKey) {
      addDisplayedError(key, schema)
      const itemFieldDefs = itemFieldDefsByArrayKey.get(key)
      if (itemFieldDefs === undefined) continue
      const items = getNestedValue(state.value.values, key) as ReadonlyArray<unknown> | undefined
      for (let index = 0; index < (items?.length ?? 0); index++) {
        for (const itemDef of itemFieldDefs) {
          addDisplayedError(`${key}[${index}].${itemDef.key}`, itemDef.schema)
        }
      }
    }
    return fieldErrors
  }).pipe(Atom.withEquality(Equal.equals), Atom.setIdleTTL(0))

  const mountAtom = Atom.readable((get) => {
    get(stateAtom)
    get(errorsAtom)
    get(submitErrorsAtom)
    get(submitAtom)
  }).pipe(Atom.setIdleTTL(0))

  const keepAliveActiveAtom = Atom.make(false).pipe(Atom.setIdleTTL(0))

  const autoSubmitAtom: Atom.Atom<void> = parsedMode.autoSubmit && parsedMode.validation === "onChange"
    ? (() => {
      // Submit requests are funneled through a monotonically increasing counter
      // so `Atom.debounce` can own the timer lifecycle: every bump restarts the
      // trailing debounce window, and the subscriber below fires once it lands.
      const submitRequestAtom = Atom.make(0).pipe(Atom.setIdleTTL(0))
      const debouncedSubmitRequestAtom = autoSubmitDebounce === null
        ? null
        : Atom.debounce(submitRequestAtom, autoSubmitDebounce)

      return Atom.readable((get) => {
        // Rebuild on every initialization so a node kept from a previous mount
        // does not treat the newly initialized values as an edit to submit.
        get(sessionIdAtom)
        const initialState = get.once(stateAtom)
        let lastValues: unknown = Option.isSome(initialState)
          ? initialState.value.values
          : null
        let pendingChanges = false
        // A rebuild can start while a submit is in flight, and its completion
        // must still flush changes queued against this build.
        let wasSubmitting = AsyncResult.isWaiting(get.once(submitAtom))

        const triggerSubmit = () => {
          if (AsyncResult.isWaiting(get.once(submitAtom))) {
            pendingChanges = true
            return
          }
          get.set(submitAtom as Atom.Writable<any, any>, undefined)
        }

        let requestSubmit: () => void
        if (debouncedSubmitRequestAtom === null) {
          requestSubmit = triggerSubmit
        } else {
          // The debounce node outlives this build, so a timer started before the
          // latest initialization can still land. Only requests made by this
          // build may submit.
          const baselineRequest = get.once(submitRequestAtom)
          get.mount(debouncedSubmitRequestAtom)
          get.subscribe(debouncedSubmitRequestAtom, (request) => {
            if (request > baselineRequest) triggerSubmit()
          })
          requestSubmit = () => {
            get.set(submitRequestAtom, get.once(submitRequestAtom) + 1)
          }
        }

        get.subscribe(stateAtom, () => {
          const state = get.once(stateAtom)
          if (Option.isNone(state)) return
          const currentValues = state.value.values
          if (currentValues === lastValues) return
          lastValues = currentValues

          const submitResult = get.once(submitAtom)
          if (AsyncResult.isWaiting(submitResult)) {
            pendingChanges = true
          } else {
            requestSubmit()
          }
        })

        get.subscribe(submitAtom, () => {
          const result = get.once(submitAtom)
          const isSubmitting = AsyncResult.isWaiting(result)
          const justFinished = wasSubmitting && !isSubmitting
          // Update wasSubmitting BEFORE triggering a follow-up submit. requestSubmit
          // (no debounce) synchronously re-enters this subscription with the new
          // waiting=true state; if we assigned wasSubmitting afterwards we'd clobber
          // that re-entrant true with the stale false, losing the next change.
          wasSubmitting = isSubmitting
          if (justFinished && pendingChanges) {
            pendingChanges = false
            requestSubmit()
          }
        })
      }).pipe(Atom.setIdleTTL(0))
    })()
    : Atom.readable(() => {}).pipe(Atom.setIdleTTL(0))

  const onBlurSubmitAtom: Atom.Writable<void, void> = parsedMode.autoSubmit && parsedMode.validation === "onBlur"
    ? Atom.fnSync<void>()((_: void, get) => {
      if (AsyncResult.isWaiting(get(submitAtom))) return
      const stateOption = get(stateAtom)
      if (Option.isNone(stateOption)) return
      const { lastSubmittedValues, values } = stateOption.value
      if (Option.isSome(lastSubmittedValues) && values === lastSubmittedValues.value.encoded) return
      get.set(submitAtom as Atom.Writable<any, any>, undefined)
    }, { initialValue: undefined as void }).pipe(Atom.setIdleTTL(0))
    : Atom.fnSync<void>()((_: void) => {}, { initialValue: undefined as void })
      .pipe(Atom.setIdleTTL(0))

  return {
    stateAtom,
    errorsAtom,
    rootErrorAtom,
    fieldErrorsAtom,
    valuesAtom,
    dirtyFieldsAtom,
    isDirtyAtom,
    submitCountAtom,
    validationCountAtom,
    lastSubmittedValuesAtom,
    changedSinceSubmitFieldsAtom,
    hasChangedSinceSubmitAtom,
    submitAtom,
    validateAtom,
    combinedSchema,
    fieldRefs,
    getOrCreateValidationAtom,
    getOrCreateFieldAtoms,
    resetValidationAtoms,
    operations,
    initializeAtom,
    resetAtom,
    revertToLastSubmitAtom,
    setValuesAtom,
    getFieldAtoms,
    autoSubmitAtom,
    onBlurSubmitAtom,
    mountAtom,
    keepAliveActiveAtom
  } as FormAtoms<TFields, R, A, E, SubmitArgs>
}

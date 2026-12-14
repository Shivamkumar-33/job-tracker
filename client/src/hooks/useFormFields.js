import { useState } from "react";

/**
 * @template {Record<string, string>} Fields
 * @param {Fields | (() => Fields)} initial
 */
export function useFormFields(initial) {
  const [form, setForm] = useState(initial);

  /** @param {keyof Fields} field */
  function bind(field) {
    return {
      value: form[field],
      onChange: ({ target: { value } }) => {
        setForm((previous) => ({
          ...previous,
          [field]: value,
        }));
      },
    };
  }

  return { form, bind };
}
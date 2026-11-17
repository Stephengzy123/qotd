type DraftField = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

// Compare editable values, including unchecked boxes, without request tokens or
// submit buttons. This also includes the rich editor's Markdown mirror field.
export function formSnapshot(fields: Iterable<DraftField>) {
  return JSON.stringify(Array.from(fields)
    .filter(field => field.name && !["hidden", "submit", "button", "reset"].includes(field.type))
    .map(field => [field.name,
      field.type === "checkbox" || field.type === "radio"
        ? [field.value, (field as HTMLInputElement).checked]
        : field.type === "select-multiple"
          ? Array.from((field as HTMLSelectElement).selectedOptions, option => option.value)
          : field.value,
    ]));
}

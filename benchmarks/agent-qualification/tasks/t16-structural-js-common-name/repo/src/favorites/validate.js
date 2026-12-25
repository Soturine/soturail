export function validateFavorites(record) {
  const errors = [];
  if (!record.id) errors.push("id is required");
  if (record.state !== "new") errors.push("state must be new");
  return errors;
}

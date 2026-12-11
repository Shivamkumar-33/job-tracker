import { fail } from "./errors.js";

export function validate(source, schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) fail(400, result.error.issues[0].message);
    req.validated ??= {};
    req.validated[source] = result.data;
    next();
  };
}

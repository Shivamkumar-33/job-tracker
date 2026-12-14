import { fail } from "./errors.js";

export function validate(source, schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);

    if (!result.success) {
      const message =
        result.error.issues[0]?.message || "Invalid request data.";

      return fail(400, message);
    }

    req.validated ??= {};
    req.validated[source] = result.data;

    next();
  };
}
import { stripMongoOperators } from '../utils/sanitize.js';

/**
 * Validate req.body, req.query, and req.params against Zod schemas and replace them with parsed data.
 */
export function validate(schemas) {
  return (req, _res, next) => {
    try {
      if (schemas.body) {
        req.body = schemas.body.parse(stripMongoOperators(req.body ?? {}));
      }
      if (schemas.query) {
        req.query = schemas.query.parse(stripMongoOperators(req.query ?? {}));
      }
      if (schemas.params) {
        req.params = schemas.params.parse(stripMongoOperators(req.params ?? {}));
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}

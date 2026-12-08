// QA-016: ids in the address (/:school_id, /:id, ...) used to go straight into SQL. A value such as "abc",
// "1.5", "1' OR '1'='1" or 99999999999 made PostgreSQL throw (invalid input syntax / out of range) and the
// route answered 500 "Server error". The checks below run before the route (router.param) and answer
// 400 { success: false, message: "Invalid <name>" } through the QA-013 error handler instead.
//
// Usage, once per router file, after `const router = express.Router();`:
//   numericIdParams(router);              // every name in NUMERIC_ID_PARAMS that the router uses
// Not checked here: text params (link tokens, form_token, class_name) and ID-card template ids (UUIDs, checked
// by idCardTemplateController).
"use strict";

const { clientError } = require("./errorHandler");

// Path params that always hold a database id (integer / bigint serial).
const NUMERIC_ID_PARAMS = ["id", "school_id", "class_id", "teacher_id", "trust_id", "trustId", "formId", "division_id", "appointment_id"];

// 1 .. 2147483647 (PostgreSQL INTEGER). Some id columns are BIGINT, but every id is a serial far below this
// (largest id in 30 days of production requests: 14107); larger numbers would crash the INTEGER columns.
const MAX_ID = 2147483647;
const isNumericId = (v) => /^[1-9]\d{0,9}$/.test(v) && Number(v) <= MAX_ID;

function numericIdParams(router, names = NUMERIC_ID_PARAMS) {
  for (const name of names) {
    router.param(name, (req, res, next, value) => (isNumericId(value) ? next() : next(clientError(`Invalid ${name}`))));
  }
  return router;
}

module.exports = { numericIdParams, isNumericId, NUMERIC_ID_PARAMS, MAX_ID };

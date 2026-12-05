/**
 * Shared ORDER BY fragments so classes, divisions and students list the same
 * way everywhere, regardless of when rows were created or re-created.
 *
 * Arguments are trusted column references written in code (e.g. 'c.class_name'),
 * never user input.
 */

// Natural class order: Playgroup/Nursery, LKG, UKG, 1, 2 … 9, 10, 11, 12
const classKey = (col) => `
  CASE WHEN ${col} ~* '^\\s*(play|nursery)' THEN 0
       WHEN ${col} ~* '^\\s*lkg' THEN 1
       WHEN ${col} ~* '^\\s*ukg' THEN 2
       ELSE 3 END,
  NULLIF(substring(${col} from '\\d+'), '')::int NULLS LAST,
  LOWER(BTRIM(${col}))`;

// Natural division order: A, B, C … / Div 1, Div 2 … Div 10
const divisionKey = (col) => `
  NULLIF(substring(${col} from '\\d+'), '')::int NULLS FIRST,
  LOWER(BTRIM(${col}))`;

// Roll order: missing rolls last, then name, then id as a stable tie-break
const rollKey = (alias = 'sf') =>
  `${alias}.roll_number ASC NULLS LAST, LOWER(${alias}.first_name), ${alias}.id`;

module.exports = { classKey, divisionKey, rollKey };

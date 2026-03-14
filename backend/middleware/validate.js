const { validationResult } = require("express-validator");

/**
 * Returns 400 with first validation error message if any.
 * Use after running validations.
 */
const handleValidation = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const first = errors.array({ onlyFirstError: true })[0];
    return res.status(400).json({ error: first.msg });
  }
  next();
};

module.exports = { handleValidation };

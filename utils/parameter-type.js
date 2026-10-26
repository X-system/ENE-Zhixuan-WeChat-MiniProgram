// Display spacing only. Exact engineering values stay in utils/data.js.
function compactValue(value) {
  return String(value == null ? '' : value).replace(/\s*([×/])\s*/g, '$1')
}

module.exports = { compactValue }

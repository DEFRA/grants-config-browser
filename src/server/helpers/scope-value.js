// A value keyed by scope is a non-null, non-array, non-Date object; the feature
// value types are never plain objects, so this tells a scope-map from a scalar.
export const isScopeMap = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date)

export const defaultScopeValue = (value) => (isScopeMap(value) ? value.default : value)

// The value for a single scope: a scope-map returns the scope's own entry, or
// `default` when it has none; a scalar is returned as-is.
export const valueForScope = (value, scope) => (isScopeMap(value) ? (value[scope] ?? value.default) : value)

export const scopesHaveDifferentValues = (value) => {
  if (!isScopeMap(value)) {
    return false
  }
  const distinctValues = new Set(Object.values(value).map((scopeValue) => JSON.stringify(scopeValue)))
  return distinctValues.size > 1
}

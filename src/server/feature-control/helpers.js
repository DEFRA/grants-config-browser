import { formatDateExplicit, formatDateTime, formatDateTimeExplicit } from '../helpers/date-display.js'
import { isScopeMap } from '../helpers/scope-value.js'
import { FEATURE_CONTROL_TYPES, TYPE_LABELS, DEFAULT_TYPE_LABEL, ENVIRONMENT_LABELS } from './constants.js'

export const getBreadcrumbs = (displayName, name, amendType = null) => {
  const breadcrumbs = [buildBreadcrumb('Home', '/'), buildBreadcrumb('Features', '/features')]

  if (amendType) {
    breadcrumbs.push(
      buildBreadcrumb(displayName, `/feature-control/detail?name=${name}`),
      buildBreadcrumb(amendTypeLabels[amendType])
    )
  } else {
    breadcrumbs.push(buildBreadcrumb(displayName))
  }

  return breadcrumbs
}

export const buildHistoryTableHeaders = () => [
  { text: 'Date' },
  { text: 'Changed by' },
  { text: 'Change' },
  { text: 'Note' },
  { text: 'Notification emitted' }
]

export const createHistoryRows = (history) =>
  (history || [])
    .sort((x, y) => (y.dateTime || '').localeCompare(x.dateTime || ''))
    .map((entry) => [
      { text: entry.dateTime ? formatDateTime(entry.dateTime) : '' },
      { text: entry.setBy },
      { text: entry.changeToValue },
      { text: entry.note },
      { text: entry.notificationEmitted ? 'Yes' : 'No' }
    ])

export const handleListAction = (action, rawValue) => {
  let items
  if (Array.isArray(rawValue)) {
    items = rawValue
  } else if (rawValue !== undefined) {
    items = [rawValue]
  } else {
    items = []
  }

  if (action === 'add-item') {
    items.push('')
  } else {
    const index = Number.parseInt(action.replace('remove-item-', ''), 10)
    items.splice(index, 1)
  }
  return items
}

export const formatAuditInfo = (featureControl) => {
  const { created, createdBy, lastUpdated, lastUpdatedBy, expiryDate } = featureControl
  return {
    expires: expiryDate ? formatDateExplicit(expiryDate) : '',
    created: created ? `${formatDateTimeExplicit(created)} by ${createdBy}` : '',
    updated: lastUpdated ? `${formatDateTimeExplicit(lastUpdated)} by ${lastUpdatedBy}` : ''
  }
}

export const formatValue = (value, type, isHtml = false) => {
  if (type === FEATURE_CONTROL_TYPES.LIST_STRING || type === FEATURE_CONTROL_TYPES.LIST_NUMBER) {
    if (Array.isArray(value)) {
      return isHtml ? wrapInList(value) : value.join(', ')
    }
    return value?.toString() ?? ''
  }

  if (type === FEATURE_CONTROL_TYPES.BOOLEAN) {
    return value ? 'True' : 'False'
  }

  return value?.toString() ?? ''
}

export const formatScopes = (scopes) => (Array.isArray(scopes) && scopes.length > 0 ? wrapInList(scopes) : '')

// One entry per scope (including `default`) for the per-scope value tabs, each
// with the value formatted for display and a DOM-safe id for the tab anchor. A
// scalar value is treated as a lone `default` scope.
export const buildScopeValues = (value, type) => {
  const scopeMap = isScopeMap(value) ? value : { default: value }
  return Object.entries(scopeMap).map(([scope, scopeValue]) => ({
    scope,
    id: `scope-${scope.replace(/[^a-z0-9]+/gi, '-')}`,
    formattedValue: formatValue(scopeValue, type, true)
  }))
}

export const formatRoles = (roles) =>
  Array.isArray(roles) && roles.length > 0 ? wrapInList(roles) : 'No role required'

export const canUserUpdate = (userRoles, roleRequired) => {
  if (!Array.isArray(roleRequired) || roleRequired.length === 0) {
    return true
  }
  if (!Array.isArray(userRoles)) {
    return false
  }
  return userRoles.some((role) => roleRequired.includes(role))
}

const wrapInList = (items) => `<ul class="govuk-list govuk-list--bullet">${items.map(mapValueToListItem).join('')}</ul>`
const mapValueToListItem = (value) => `<li>${value}</li>`

export const formatType = (type) => TYPE_LABELS[type] || DEFAULT_TYPE_LABEL

export const convertValueForType = (rawValue, type) => {
  if (type === FEATURE_CONTROL_TYPES.BOOLEAN) {
    return rawValue === 'true'
  }
  if (type === FEATURE_CONTROL_TYPES.NUMBER) {
    return Number(rawValue)
  }
  const rawItems = Array.isArray(rawValue) ? rawValue : [rawValue]
  if (type === FEATURE_CONTROL_TYPES.LIST_STRING) {
    return rawItems.map((v) => (typeof v === 'string' ? v.trim() : ''))
  }
  if (type === FEATURE_CONTROL_TYPES.LIST_NUMBER) {
    return rawItems.map((v) => (typeof v === 'string' ? v.trim() : '')).map(Number)
  }
  return rawValue // must be string
}

export const valueNotChanged = (newValue, currentValue) => {
  if (Array.isArray(newValue) && Array.isArray(currentValue)) {
    return newValue.length === currentValue.length && newValue.every((v, i) => v === currentValue[i])
  }
  return newValue === currentValue
}

export const formatEnvironment = (env) => ENVIRONMENT_LABELS[env] || 'UNKNOWN'

const amendTypeLabels = {
  update: 'Update',
  withdraw: 'Withdraw',
  reactivate: 'Reactivate'
}

const buildBreadcrumb = (text, href) => (href ? { text, href } : { text })

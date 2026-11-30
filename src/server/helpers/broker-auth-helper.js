import { config } from '../../config/config.js'
import { createAuthenticatedHeaders } from '@defra/grants-config-utils/broker'

const CONTENT_TYPE_JSON = 'application/json'

/**
 * Creates standard headers for API requests to grants-ui-backend
 * @param {object} request - Hapi request object
 * @returns {Promise<object>} Headers with Content-Type and authentication
 */
export async function createApiHeadersForConfigBroker(request) {
  const baseHeaders = { 'Content-Type': CONTENT_TYPE_JSON }

  if (!config.get('backend.serviceAuth.enabled')) {
    return baseHeaders
  }
  return createAuthenticatedHeaders(request, baseHeaders)
}

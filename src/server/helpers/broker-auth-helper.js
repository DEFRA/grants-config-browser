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

  // Locally the broker bypasses auth, so there is no token to mint. Deployed
  // environments always attach a service JWT.
  if (config.get('cdpEnvironment') === 'local') {
    return baseHeaders
  }
  return createAuthenticatedHeaders(request, baseHeaders)
}

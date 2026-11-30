import { config } from '../../config/config.js'
import { createApiHeadersForConfigBroker } from './broker-auth-helper.js'
import { createAuthenticatedHeaders } from '@defra/grants-config-utils/broker'

vi.mock('../../config/config.js', () => ({
  config: {
    get: vi.fn()
  }
}))

vi.mock('@defra/grants-config-utils/broker', () => ({
  createAuthenticatedHeaders: vi.fn()
}))

describe('Broker Auth Helper', () => {
  const MOCK_TOKEN = 'mock-sts-token'
  const CONTENT_TYPE_JSON = 'application/json'
  let mockRequest

  beforeEach(() => {
    vi.clearAllMocks()
    mockRequest = {
      sts: {
        send: vi.fn()
      }
    }
    vi.mocked(createAuthenticatedHeaders).mockResolvedValue({
      'Content-Type': 'application/json',
      Authorization: `Bearer ${MOCK_TOKEN}`
    })
  })

  describe('createApiHeadersForConfigBroker', () => {
    it('should return JWT auth headers when serviceAuth is enabled', async () => {
      vi.mocked(config.get).mockReturnValue(true)

      const headers = await createApiHeadersForConfigBroker(mockRequest)

      expect(createAuthenticatedHeaders).toHaveBeenCalledWith(mockRequest, { 'Content-Type': 'application/json' })
      expect(headers).toEqual({
        'Content-Type': CONTENT_TYPE_JSON,
        Authorization: `Bearer ${MOCK_TOKEN}`
      })
    })

    it('should return only Content-Type header when serviceAuth is disabled', async () => {
      vi.mocked(config.get).mockReturnValue(false)

      const headers = await createApiHeadersForConfigBroker(mockRequest)

      expect(createAuthenticatedHeaders).not.toHaveBeenCalled()
      expect(headers).toEqual({
        'Content-Type': CONTENT_TYPE_JSON
      })
    })
  })
})

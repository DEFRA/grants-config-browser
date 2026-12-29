import { createServer } from '../server.js'
import { statusCodes } from '../common/constants/status-codes.js'
import { requestFromApi } from '../helpers/request-from-api.js'
import { load } from 'cheerio'
import { describe, test, expect, vi, beforeAll, afterAll } from 'vitest'

vi.mock('../helpers/request-from-api.js')

const featureControl = {
  name: 'TEST_BOOLEAN',
  displayName: 'Test Boolean',
  type: 'boolean',
  value: true,
  description: 'A test boolean',
  status: 'active',
  created: '2023-01-01T12:00:00Z',
  createdBy: 'User A',
  lastUpdated: '2023-01-02T12:00:00Z',
  lastUpdatedBy: 'User B',
  expiryDate: '2024-01-01T12:00:00Z',
  scopes: ['scope1'],
  roleRequired: ['admin'],
  history: [
    {
      value: true,
      dateTime: '2023-01-01T12:00:00Z',
      setBy: 'User A',
      note: 'Initial',
      changeToValue: 'true',
      notificationEmitted: true
    }
  ]
}

describe('#featureControlController', () => {
  let server

  beforeAll(async () => {
    server = await createServer()
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop({ timeout: 0 })
  })

  const credentials = { isAuthenticated: true, displayName: 'User A', roles: ['admin'] }

  describe('detail', () => {
    test('Should redirect to home page if invalid query parameters supplied', async () => {
      const {
        headers: { location },
        statusCode
      } = await server.inject({
        method: 'GET',
        url: '/feature-control/detail',
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.moved)
      expect(location).toBe('/features')
    })

    test('Should return 404 if feature control not found', async () => {
      requestFromApi.mockResolvedValue(null)

      const { statusCode } = await server.inject({
        method: 'GET',
        url: '/feature-control/detail?name=unknown',
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(404)
    })

    test('Should render page for boolean type', async () => {
      requestFromApi.mockResolvedValue({ response: featureControl })

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/feature-control/detail?name=TEST_BOOLEAN',
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.ok)
      const $ = load(result)
      expect($('[data-testid="app-heading-title"]').text()).toBe('Test Boolean')
      expect($('.govuk-caption-m').text()).toBe('TEST_BOOLEAN')
      expect($('.govuk-inset-text').text()).toContain('Current value')
      expect($('.govuk-inset-text').text()).toContain('True')
      expect($('.govuk-summary-list__value').eq(0).text().trim()).toBe('ACTIVE')
      expect($('.govuk-summary-list__value').eq(0).find('.govuk-tag').hasClass('govuk-tag--grey')).toBe(false)
      expect($('.govuk-summary-list__value').eq(1).text().trim()).toBe('Toggle')
      expect($('.govuk-summary-list__value').eq(2).text().trim()).toBe('scope1')
      // check history, initial so won't have change or notification
      expect($('.govuk-table__cell').eq(0).text().trim()).toBe('01/01/2023')
      expect($('.govuk-table__cell').eq(1).text().trim()).toBe('User A')
      expect($('.govuk-table__cell').eq(2).text().trim()).toBe('true')
      expect($('.govuk-table__cell').eq(3).text().trim()).toBe('Initial')
      expect($('.govuk-table__cell').eq(4).text().trim()).toBe('Yes')

      // Check breadcrumbs
      const breadcrumbs = $('.govuk-breadcrumbs__list-item')
      expect(breadcrumbs.eq(0).text().trim()).toBe('Home')
      expect(breadcrumbs.eq(1).text().trim()).toBe('Features')
      expect(breadcrumbs.eq(2).text().trim()).toBe('Test Boolean')
    })

    test('Should render value-by-scope tabs when scopes have different values', async () => {
      requestFromApi.mockResolvedValue({
        response: {
          ...featureControl,
          name: 'SCOPED_NUMBER',
          displayName: 'Scoped Number',
          type: 'number',
          value: { default: 2, 'grant.x': 5 },
          scopes: ['grant.x']
        }
      })

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/feature-control/detail?name=SCOPED_NUMBER',
        auth: { strategy: 'session', credentials }
      })

      expect(statusCode).toBe(statusCodes.ok)
      const $ = load(result)
      expect($('.govuk-inset-text')).toHaveLength(0)
      const tabLabels = $('.govuk-tabs__tab')
        .map((_, el) => $(el).text().trim())
        .get()
      expect(tabLabels).toEqual(['default', 'grant.x'])
      expect($('#scope-default').text()).toContain('2')
      expect($('#scope-grant-x').text()).toContain('5')
    })

    test('Should render the inset, not tabs, when every scope has the same value', async () => {
      requestFromApi.mockResolvedValue({
        response: {
          ...featureControl,
          name: 'SAME_NUMBER',
          displayName: 'Same Number',
          type: 'number',
          value: { default: 2, 'grant.x': 2 },
          scopes: ['grant.x']
        }
      })

      const { result } = await server.inject({
        method: 'GET',
        url: '/feature-control/detail?name=SAME_NUMBER',
        auth: { strategy: 'session', credentials }
      })

      const $ = load(result)
      expect($('.govuk-tabs')).toHaveLength(0)
      expect($('.govuk-inset-text').text()).toContain('Current value')
      expect($('.govuk-inset-text').text()).toContain('2')
    })

    test('Should render the inset, not tabs, when only the default scope is set', async () => {
      requestFromApi.mockResolvedValue({
        response: {
          ...featureControl,
          name: 'DEFAULT_ONLY',
          displayName: 'Default Only',
          type: 'number',
          value: { default: 7 },
          scopes: []
        }
      })

      const { result } = await server.inject({
        method: 'GET',
        url: '/feature-control/detail?name=DEFAULT_ONLY',
        auth: { strategy: 'session', credentials }
      })

      const $ = load(result)
      expect($('.govuk-tabs')).toHaveLength(0)
      expect($('.govuk-inset-text').text()).toContain('7')
    })

    test('Should render page for list-string type', async () => {
      requestFromApi.mockResolvedValue({
        response: {
          name: 'test-list',
          displayName: 'Test List',
          type: 'list-string',
          value: ['a', 'b'],
          created: '2023-01-01T12:00:00Z',
          createdBy: 'User A',
          lastUpdated: '2023-01-02T12:00:00Z',
          lastUpdatedBy: 'User B',
          history: [
            {
              value: ['a', 'b'],
              dateTime: '2023-01-01T12:00:00Z',
              setBy: 'User A',
              note: 'Fake update by user',
              changeToValue: 'Added: a | Removed: c',
              notificationEmitted: true
            }
          ]
        }
      })

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/feature-control/detail?name=test-list',
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.ok)
      const $ = load(result)
      expect($('.govuk-inset-text').find('ul li')).toHaveLength(2)
      expect($('.govuk-inset-text').find('li').eq(0).text().trim()).toBe('a')
      expect($('.govuk-inset-text').find('li').eq(1).text().trim()).toBe('b')
      // check history, initial so won't have change or notification
      expect($('.govuk-table__cell').eq(0).text().trim()).toBe('01/01/2023')
      expect($('.govuk-table__cell').eq(1).text().trim()).toBe('User A')
      expect($('.govuk-table__cell').eq(2).text().trim()).toBe('Added: a | Removed: c')
      expect($('.govuk-table__cell').eq(3).text().trim()).toBe('Fake update by user')
      expect($('.govuk-table__cell').eq(4).text().trim()).toBe('Yes')
    })

    test('Should render page for number type', async () => {
      requestFromApi.mockResolvedValue({
        response: {
          name: 'test-number',
          displayName: 'Test Number',
          type: 'number',
          value: 42,
          created: '2023-01-01T12:00:00Z',
          createdBy: 'User A',
          lastUpdated: '2023-01-02T12:00:00Z',
          lastUpdatedBy: 'User B',
          history: [{ value: 42, dateTime: '2023-01-01T12:00:00Z', setBy: 'User A' }]
        }
      })

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/feature-control/detail?name=test-number',
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.ok)
      const $ = load(result)
      expect($('.govuk-inset-text').text()).toContain('42')
    })

    test('Should handle list type with non-array value', async () => {
      requestFromApi.mockResolvedValue({
        response: {
          name: 'test-list-error',
          displayName: 'Test List Error',
          type: 'list-string',
          value: null,
          created: '2023-01-01T12:00:00Z',
          createdBy: 'User A',
          lastUpdated: '2023-01-02T12:00:00Z',
          lastUpdatedBy: 'User B'
        }
      })

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/feature-control/detail?name=test-list-error',
        auth: {
          strategy: 'session',
          credentials
        }
      })
      expect(statusCode).toBe(statusCodes.ok)
      const $ = load(result)
      expect($('.govuk-inset-text').text().replace('Current value', '').trim()).toBe('')
    })

    test('Should show Update button for string type when authenticated and status is active', async () => {
      requestFromApi.mockResolvedValue({
        response: {
          name: 'test-string',
          displayName: 'Test String',
          type: 'string',
          value: 'some value',
          status: 'active',
          created: '2023-01-01T12:00:00Z',
          createdBy: 'User A',
          lastUpdated: '2023-01-02T12:00:00Z',
          lastUpdatedBy: 'User B'
        }
      })

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/feature-control/detail?name=test-string',
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.ok)
      const $ = load(result)
      const buttons = $('a.govuk-button')
      expect(buttons.eq(0).text().trim()).toBe('Update')
      expect(buttons.eq(0).attr('href')).toBe('/feature-control/update?name=test-string')
      expect(buttons.eq(1).text().trim()).toBe('Withdraw')
      expect(buttons.eq(1).attr('href')).toBe('/feature-control/withdraw?name=test-string')
    })

    test('Should NOT show Update button for string type when authenticated but status is NOT active', async () => {
      requestFromApi.mockResolvedValue({
        response: {
          name: 'test-string',
          displayName: 'Test String',
          type: 'string',
          value: 'some value',
          status: 'expired',
          created: '2023-01-01T12:00:00Z',
          createdBy: 'User A',
          lastUpdated: '2023-01-02T12:00:00Z',
          lastUpdatedBy: 'User B'
        }
      })

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/feature-control/detail?name=test-string',
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.ok)
      const $ = load(result)
      expect($('a.govuk-button')).toHaveLength(0)
    })

    test('Should NOT show Update button for string type when NOT authenticated', async () => {
      requestFromApi.mockResolvedValue({
        response: {
          name: 'test-string',
          displayName: 'Test String',
          type: 'string',
          value: 'some value'
        }
      })

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/feature-control/detail?name=test-string'
      })

      expect(statusCode).toBe(statusCodes.ok)
      const $ = load(result)
      expect($('a.govuk-button')).toHaveLength(0)
    })

    test('Should show Update button for list-string type when authenticated and active', async () => {
      requestFromApi.mockResolvedValue({
        response: {
          name: 'test-list',
          displayName: 'Test List',
          type: 'list-string',
          value: ['a', 'b'],
          status: 'active'
        }
      })

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/feature-control/detail?name=test-list',
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.ok)
      const $ = load(result)
      const buttons = $('a.govuk-button')
      expect(buttons.eq(0).text().trim()).toBe('Update')
      expect(buttons.eq(1).text().trim()).toBe('Withdraw')
    })

    test('Should show Update button for list-number type when authenticated and active', async () => {
      requestFromApi.mockResolvedValue({
        response: {
          name: 'test-list-number',
          displayName: 'Test List Number',
          type: 'list-number',
          value: [1, 2],
          status: 'active'
        }
      })

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/feature-control/detail?name=test-list-number',
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.ok)
      const $ = load(result)
      const buttons = $('a.govuk-button')
      expect(buttons.eq(0).text().trim()).toBe('Update')
      expect(buttons.eq(1).text().trim()).toBe('Withdraw')
    })

    test('Should render page for boolean type with false value', async () => {
      requestFromApi.mockResolvedValue({
        response: {
          name: 'test-false',
          displayName: 'Test False',
          type: 'boolean',
          value: false,
          created: '2023-01-01T12:00:00Z',
          createdBy: 'User A',
          lastUpdated: '2023-01-02T12:00:00Z',
          lastUpdatedBy: 'User B'
        }
      })

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/feature-control/detail?name=test-false',
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.ok)
      const $ = load(result)
      expect($('.govuk-inset-text').text()).toContain('False')
    })

    test('Should render page for list-number type', async () => {
      requestFromApi.mockResolvedValue({
        response: {
          name: 'test-list-number',
          displayName: 'Test List Number',
          type: 'list-number',
          value: [1, 2, 3],
          created: '2023-01-01T12:00:00Z',
          createdBy: 'User A',
          lastUpdated: '2023-01-02T12:00:00Z',
          lastUpdatedBy: 'User B'
        }
      })

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/feature-control/detail?name=test-list-number',
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.ok)
      const $ = load(result)
      expect($('.govuk-inset-text').find('li')).toHaveLength(3)
      expect($('.govuk-inset-text').find('li').eq(0).text().trim()).toBe('1')
    })

    test('Should handle missing history, scopes and roles', async () => {
      requestFromApi.mockResolvedValue({
        response: {
          name: 'minimal-feature',
          displayName: 'Minimal Feature',
          type: 'string',
          value: 'some value',
          status: 'active',
          created: null,
          createdBy: 'User A',
          lastUpdated: null,
          lastUpdatedBy: 'User B',
          history: [{ value: 'v1', dateTime: null, setBy: 'User A' }],
          scopes: null,
          roleRequired: null
        }
      })

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/feature-control/detail?name=minimal-feature',
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.ok)
      const $ = load(result)
      expect($('.govuk-table__cell').eq(0).text().trim()).toBe('') // Missing history dateTime
      expect($('.govuk-table__cell').eq(1).text().trim()).toBe('User A')
      expect($('.govuk-summary-list__value').eq(0).text().trim()).toBe('ACTIVE') // Status
      expect($('.govuk-summary-list__value').eq(2).text().trim()).toBe('') // Scopes
      expect($('.govuk-summary-list__value').eq(4).text().trim()).toBe('') // Created (missing date)
      expect($('.govuk-summary-list__value').eq(5).text().trim()).toBe('') // Updated (missing date)
      expect($('.govuk-summary-list__value').eq(7).text().trim()).toBe('No role required') // Roles
    })

    test('Should render page for expired status with grey tag', async () => {
      requestFromApi.mockResolvedValue({
        response: {
          ...featureControl,
          status: 'expired'
        }
      })

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/feature-control/detail?name=TEST_BOOLEAN',
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.ok)
      const $ = load(result)
      expect($('.govuk-summary-list__value').eq(0).text().trim()).toBe('EXPIRED')
      expect($('.govuk-summary-list__value').eq(0).find('.govuk-tag').hasClass('govuk-tag--grey')).toBe(true)
    })

    test('Should render page for withdrawn status with grey tag', async () => {
      requestFromApi.mockResolvedValue({
        response: {
          ...featureControl,
          status: 'withdrawn'
        }
      })

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/feature-control/detail?name=TEST_BOOLEAN',
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.ok)
      const $ = load(result)
      expect($('.govuk-summary-list__value').eq(0).text().trim()).toBe('WITHDRAWN')
      expect($('.govuk-summary-list__value').eq(0).find('.govuk-tag').hasClass('govuk-tag--grey')).toBe(true)
    })

    test('Should redirect if invalid technical name provided', async () => {
      const { statusCode, headers } = await server.inject({
        method: 'GET',
        url: '/feature-control/detail?name=',
        auth: { strategy: 'session', credentials }
      })

      expect(statusCode).toBe(statusCodes.moved)
      expect(headers.location).toBe('/features')
    })

    test('Should handle history entries with same dateTime', async () => {
      requestFromApi.mockResolvedValue({
        response: {
          ...featureControl,
          history: [
            { value: true, dateTime: '2023-01-01T12:00:00Z', setBy: 'User A', note: 'A' },
            { value: false, dateTime: '2023-01-01T12:00:00Z', setBy: 'User B', note: 'B' }
          ]
        }
      })

      const { statusCode } = await server.inject({
        method: 'GET',
        url: '/feature-control/detail?name=TEST_SAME_DATE',
        auth: { strategy: 'session', credentials }
      })

      expect(statusCode).toBe(statusCodes.ok)
    })

    test('Should handle null value in formatValue', async () => {
      requestFromApi.mockResolvedValue({
        response: {
          name: 'null-value',
          displayName: 'Null Value',
          type: 'string',
          value: null,
          created: '2023-01-01T12:00:00Z',
          createdBy: 'User A',
          lastUpdated: '2023-01-02T12:00:00Z',
          lastUpdatedBy: 'User B'
        }
      })

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/feature-control/detail?name=null-value',
        auth: {
          strategy: 'session',
          credentials
        }
      })
      expect(statusCode).toBe(statusCodes.ok)
      const $ = load(result)
      expect($('.govuk-inset-text').text().replace('Current value', '').trim()).toBe('')
    })
  })

  describe('update', () => {
    test('Should return 401 if not authenticated', async () => {
      const { statusCode } = await server.inject({
        method: 'GET',
        url: '/feature-control/update?name=TEST_BOOLEAN'
      })

      expect(statusCode).toBe(statusCodes.unauthorized)
    })

    test('Should redirect to features page if invalid query parameters supplied', async () => {
      const {
        headers: { location },
        statusCode
      } = await server.inject({
        method: 'GET',
        url: '/feature-control/update',
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.moved)
      expect(location).toBe('/features')
    })

    test('Should return 404 if feature control not found', async () => {
      requestFromApi.mockResolvedValue(null)

      const { statusCode } = await server.inject({
        method: 'GET',
        url: '/feature-control/update?name=unknown',
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.notFound)
    })

    test('Should render update page for boolean type', async () => {
      requestFromApi.mockResolvedValue({
        response: {
          name: 'TEST_BOOLEAN',
          displayName: 'Test Boolean',
          type: 'boolean',
          value: true,
          description: 'A test boolean',
          status: 'active'
        }
      })

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/feature-control/update?name=TEST_BOOLEAN',
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.ok)
      const $ = load(result)
      expect($('[data-testid="app-heading-title"]').text()).toBe('Update Test Boolean')
      expect($('.govuk-caption-m').text()).toBe('TEST_BOOLEAN')
      expect($('input[name="value"][value="true"]').is(':checked')).toBe(true)
      expect($('input[name="value"][value="false"]').is(':checked')).toBe(false)
    })

    const scopedNumberFeature = {
      name: 'EXAMPLE_NUMBER',
      displayName: 'Example Number',
      type: 'number',
      value: { default: 2, 'grant.playground': 5 },
      description: 'A scoped number',
      status: 'active',
      scopes: ['grant.playground']
    }

    test('Should render the scope dropdown and default-value label for a scoped feature', async () => {
      requestFromApi.mockResolvedValue({ response: scopedNumberFeature })

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/feature-control/update?name=EXAMPLE_NUMBER',
        auth: { strategy: 'session', credentials }
      })

      expect(statusCode).toBe(statusCodes.ok)
      const $ = load(result)
      const scopeOptions = $('select[name="scope"] option')
        .map((_, el) => $(el).attr('value'))
        .get()
      expect(scopeOptions).toEqual(['all', 'default', 'grant.playground'])
      expect($('select[name="scope"] option[value="all"]').text().trim()).toBe('All scopes')
      expect($('button[name="action"][value="change-scope"]')).toHaveLength(1)
      expect($('label[for="value"], legend').text()).toContain('default value')
      expect($('textarea[name="value"]').val().trim()).toBe('2')
    })

    test('Should PUT scope "all" and collapse, even when the value equals the current default', async () => {
      requestFromApi.mockResolvedValueOnce({ response: scopedNumberFeature })
      requestFromApi.mockResolvedValueOnce({ status: statusCodes.accepted })

      const {
        headers: { location },
        statusCode
      } = await server.inject({
        method: 'POST',
        url: '/feature-control/update',
        payload: { name: 'EXAMPLE_NUMBER', scope: 'all', value: '2', note: 'Collapse to one value' },
        auth: { strategy: 'session', credentials }
      })

      expect(statusCode).toBe(statusCodes.moved)
      expect(location).toBe('/feature-control/detail?name=EXAMPLE_NUMBER')
      expect(requestFromApi).toHaveBeenLastCalledWith('feature-control/value', expect.anything(), {}, 'PUT', {
        name: 'EXAMPLE_NUMBER',
        value: 2,
        user: 'User A',
        note: 'Collapse to one value',
        scope: 'all'
      })
    })

    test('Should pre-fill the selected scope value and relabel when Change scope is clicked', async () => {
      requestFromApi.mockResolvedValue({ response: scopedNumberFeature })

      const { result, statusCode } = await server.inject({
        method: 'POST',
        url: '/feature-control/update',
        payload: { name: 'EXAMPLE_NUMBER', scope: 'grant.playground', value: '2', note: '', action: 'change-scope' },
        auth: { strategy: 'session', credentials }
      })

      expect(statusCode).toBe(statusCodes.ok)
      const $ = load(result)
      expect($('textarea[name="value"]').val().trim()).toBe('5')
      expect($('label[for="value"], legend').text()).toContain('grant.playground value')
      // Only the GET happened; Change scope must not issue a PUT.
      expect(requestFromApi).toHaveBeenCalledTimes(1)
    })

    test('Should render update page for list-string type', async () => {
      requestFromApi.mockResolvedValue({
        response: {
          name: 'TEST_LIST',
          displayName: 'Test List',
          type: 'list-string',
          value: ['a', 'b'],
          description: 'A test list',
          status: 'active'
        }
      })

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/feature-control/update?name=TEST_LIST',
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.ok)
      const $ = load(result)
      expect($('[data-testid="app-heading-title"]').text()).toBe('Update Test List')
      expect($('input[name="value"]').eq(0).val()).toBe('a')
      expect($('input[name="value"]').eq(1).val()).toBe('b')
    })

    test('Should render update page for list-number type', async () => {
      requestFromApi.mockResolvedValue({
        response: {
          name: 'TEST_LIST_NUMBER',
          displayName: 'Test List Number',
          type: 'list-number',
          value: [1, 2],
          description: 'A test list number',
          status: 'active'
        }
      })

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/feature-control/update?name=TEST_LIST_NUMBER',
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.ok)
      const $ = load(result)
      expect($('[data-testid="app-heading-title"]').text()).toBe('Update Test List Number')
      expect($('input[name="value"]').eq(0).val()).toBe('1')
      expect($('input[name="value"]').eq(1).val()).toBe('2')
    })

    test('Should return 403 if user lacks required roles', async () => {
      requestFromApi.mockResolvedValue({ response: featureControl })

      const { statusCode } = await server.inject({
        method: 'GET',
        url: '/feature-control/update?name=TEST_BOOLEAN',
        auth: { strategy: 'session', credentials: { ...credentials, roles: ['viewer'] } }
      })

      expect(statusCode).toBe(statusCodes.forbidden)
    })

    test('Should return 403 if feature is removed', async () => {
      requestFromApi.mockResolvedValue({ response: { ...featureControl, status: 'removed' } })

      const { statusCode } = await server.inject({
        method: 'GET',
        url: '/feature-control/update?name=TEST_BOOLEAN',
        auth: { strategy: 'session', credentials }
      })

      expect(statusCode).toBe(statusCodes.forbidden)
    })
  })

  describe('processUpdate', () => {
    test('Should return 401 if not authenticated', async () => {
      const { statusCode } = await server.inject({
        method: 'POST',
        url: '/feature-control/update',
        payload: { name: 'TEST_BOOLEAN', value: 'false', note: 'Changing value' }
      })

      expect(statusCode).toBe(statusCodes.unauthorized)
    })

    test('Should return 404 if feature control not found', async () => {
      requestFromApi.mockResolvedValue(null)

      const { statusCode } = await server.inject({
        method: 'POST',
        url: '/feature-control/update',
        payload: { name: 'unknown', value: 'false', note: 'Changing value' },
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.notFound)
    })

    test('Should redirect to detail page on successful update', async () => {
      requestFromApi.mockResolvedValueOnce({ response: featureControl })
      requestFromApi.mockResolvedValueOnce({ status: statusCodes.accepted })

      const {
        headers: { location },
        statusCode
      } = await server.inject({
        method: 'POST',
        url: '/feature-control/update',
        payload: { name: 'TEST_BOOLEAN', value: 'false', note: 'Changing value' },
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.moved)
      expect(location).toBe('/feature-control/detail?name=TEST_BOOLEAN')
      expect(requestFromApi).toHaveBeenLastCalledWith('feature-control/value', expect.anything(), {}, 'PUT', {
        name: 'TEST_BOOLEAN',
        value: false,
        user: 'User A',
        note: 'Changing value',
        scope: 'default'
      })
    })

    test('Should PUT the selected scope on a scoped update', async () => {
      requestFromApi.mockResolvedValueOnce({
        response: {
          name: 'EXAMPLE_NUMBER',
          displayName: 'Example Number',
          type: 'number',
          value: { default: 2, 'grant.playground': 5 },
          status: 'active',
          scopes: ['grant.playground']
        }
      })
      requestFromApi.mockResolvedValueOnce({ status: statusCodes.accepted })

      const {
        headers: { location },
        statusCode
      } = await server.inject({
        method: 'POST',
        url: '/feature-control/update',
        payload: { name: 'EXAMPLE_NUMBER', scope: 'grant.playground', value: '9', note: 'Changing scope value' },
        auth: { strategy: 'session', credentials }
      })

      expect(statusCode).toBe(statusCodes.moved)
      expect(location).toBe('/feature-control/detail?name=EXAMPLE_NUMBER')
      expect(requestFromApi).toHaveBeenLastCalledWith('feature-control/value', expect.anything(), {}, 'PUT', {
        name: 'EXAMPLE_NUMBER',
        value: 9,
        user: 'User A',
        note: 'Changing scope value',
        scope: 'grant.playground'
      })
    })

    test('Should error when the value equals the selected scope current value', async () => {
      requestFromApi.mockResolvedValue({
        response: {
          name: 'EXAMPLE_NUMBER',
          displayName: 'Example Number',
          type: 'number',
          value: { default: 2, 'grant.playground': 5 },
          status: 'active',
          scopes: ['grant.playground']
        }
      })

      const { result, statusCode } = await server.inject({
        method: 'POST',
        url: '/feature-control/update',
        payload: { name: 'EXAMPLE_NUMBER', scope: 'grant.playground', value: '5', note: 'Same as scope value' },
        auth: { strategy: 'session', credentials }
      })

      expect(statusCode).toBe(statusCodes.ok)
      const $ = load(result)
      expect($('.govuk-error-summary').text()).toContain('The value must be different from the current value')
    })

    test('Should show error on API failure', async () => {
      requestFromApi.mockResolvedValueOnce({ response: featureControl })
      requestFromApi.mockResolvedValueOnce({ status: statusCodes.internalServerError })

      const { result, statusCode } = await server.inject({
        method: 'POST',
        url: '/feature-control/update',
        payload: { name: 'TEST_BOOLEAN', value: 'false', note: 'Changing value' },
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.ok)
      const $ = load(result)
      expect($('.govuk-error-summary').text()).toContain(
        'There was a problem communicating with the API. Please try again later.'
      )
    })

    test('Should show error if note is missing', async () => {
      requestFromApi.mockResolvedValue({ response: featureControl })

      const { result, statusCode } = await server.inject({
        method: 'POST',
        url: '/feature-control/update',
        payload: { name: 'TEST_BOOLEAN', value: 'false', note: '' },
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.ok)
      const $ = load(result)
      expect($('.govuk-error-summary').text()).toContain('Enter a note to explain why this change is being made')
      expect($('#note-error').text()).toContain('Enter a note to explain why this change is being made')
      expect($('input[name="value"][value="false"]').is(':checked')).toBe(true)
    })

    test('Should show error if value is same as current', async () => {
      requestFromApi.mockResolvedValue({ response: featureControl })

      const { result, statusCode } = await server.inject({
        method: 'POST',
        url: '/feature-control/update',
        payload: { name: 'TEST_BOOLEAN', value: 'true', note: 'Same value' },
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.ok)
      const $ = load(result)
      expect($('.govuk-error-summary').text()).toContain('The value must be different from the current value')
      expect($('#value-error').text()).toContain('The value must be different from the current value')
      expect($('textarea[name="note"]').val()).toBe('Same value')
    })

    test('Should handle non-boolean values and still validate same value', async () => {
      const stringFeature = { ...featureControl, type: 'string', value: 'old' }
      requestFromApi.mockResolvedValue({ response: stringFeature })

      const { result, statusCode } = await server.inject({
        method: 'POST',
        url: '/feature-control/update',
        payload: { name: 'TEST_STRING', value: 'old', note: 'Same value' },
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.ok)
      const $ = load(result)
      expect($('.govuk-error-summary').text()).toContain('The value must be different from the current value')
    })

    test('Should render update page for string type', async () => {
      requestFromApi.mockResolvedValue({
        response: {
          name: 'TEST_STRING',
          displayName: 'Test String',
          type: 'string',
          value: 'old value',
          description: 'A test string',
          status: 'active'
        }
      })

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/feature-control/update?name=TEST_STRING',
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.ok)
      const $ = load(result)
      expect($('[data-testid="app-heading-title"]').text()).toBe('Update Test String')
      expect($('textarea[name="value"]').val()).toBe('old value')
    })

    test('Should show error for empty string type', async () => {
      requestFromApi.mockResolvedValue({ response: { name: 'STR', type: 'string', value: 'old', status: 'active' } })
      const { result } = await server.inject({
        method: 'POST',
        url: '/feature-control/update',
        payload: { name: 'STR', value: ' ', note: 'Empty' },
        auth: { strategy: 'session', credentials }
      })
      const $ = load(result)
      expect($('.govuk-error-summary').text()).toContain('Enter a valid value')
    })

    test('Should render update page for number type', async () => {
      requestFromApi.mockResolvedValue({
        response: {
          name: 'TEST_NUMBER',
          displayName: 'Test Number',
          type: 'number',
          value: 123,
          description: 'A test number',
          status: 'active'
        }
      })

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/feature-control/update?name=TEST_NUMBER',
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.ok)
      const $ = load(result)
      expect($('[data-testid="app-heading-title"]').text()).toBe('Update Test Number')
      expect($('textarea[name="value"]').val()).toBe('123')
    })

    test('Should show Update button for number type when authenticated and active', async () => {
      requestFromApi.mockResolvedValue({
        response: {
          name: 'test-number',
          displayName: 'Test Number',
          type: 'number',
          value: 456,
          status: 'active'
        }
      })

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/feature-control/detail?name=test-number',
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.ok)
      const $ = load(result)
      const buttons = $('a.govuk-button')
      expect(buttons.eq(0).text().trim()).toBe('Update')
      expect(buttons.eq(0).attr('href')).toBe('/feature-control/update?name=test-number')
      expect(buttons.eq(1).text().trim()).toBe('Withdraw')
      expect(buttons.eq(1).attr('href')).toBe('/feature-control/withdraw?name=test-number')
    })

    test('Should successfully update number type', async () => {
      requestFromApi.mockResolvedValueOnce({
        response: {
          name: 'TEST_NUMBER',
          displayName: 'Test Number',
          type: 'number',
          value: 100,
          status: 'active'
        }
      })
      requestFromApi.mockResolvedValueOnce({ status: statusCodes.accepted })

      const {
        headers: { location },
        statusCode
      } = await server.inject({
        method: 'POST',
        url: '/feature-control/update',
        payload: { name: 'TEST_NUMBER', value: '200', note: 'Updating number' },
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.moved)
      expect(location).toBe('/feature-control/detail?name=TEST_NUMBER')
      expect(requestFromApi).toHaveBeenLastCalledWith('feature-control/value', expect.anything(), {}, 'PUT', {
        name: 'TEST_NUMBER',
        value: 200,
        user: 'User A',
        note: 'Updating number'
      })
    })

    test('Should successfully update list-string type', async () => {
      requestFromApi.mockResolvedValueOnce({
        response: {
          name: 'TEST_LIST',
          displayName: 'Test List',
          type: 'list-string',
          value: ['a', 'b'],
          status: 'active'
        }
      })
      requestFromApi.mockResolvedValueOnce({ status: statusCodes.accepted })

      const { statusCode } = await server.inject({
        method: 'POST',
        url: '/feature-control/update',
        payload: { name: 'TEST_LIST', value: ['a', 'b', 'c'], note: 'Adding item' },
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.moved)
      expect(requestFromApi).toHaveBeenLastCalledWith('feature-control/value', expect.anything(), {}, 'PUT', {
        name: 'TEST_LIST',
        value: ['a', 'b', 'c'],
        user: 'User A',
        note: 'Adding item'
      })
    })

    test('Should show error if list-string value is same as current', async () => {
      requestFromApi.mockResolvedValue({
        response: {
          name: 'TEST_LIST',
          displayName: 'Test List',
          type: 'list-string',
          value: ['a', 'b'],
          status: 'active'
        }
      })

      const { result, statusCode } = await server.inject({
        method: 'POST',
        url: '/feature-control/update',
        payload: { name: 'TEST_LIST', value: ['a', 'b'], note: 'Same value' },
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.ok)
      const $ = load(result)
      expect($('.govuk-error-summary').text()).toContain('The value must be different from the current value')
    })

    test('Should return 403 if user lacks required roles', async () => {
      requestFromApi.mockResolvedValue({ response: featureControl })

      const { statusCode } = await server.inject({
        method: 'POST',
        url: '/feature-control/update',
        payload: { name: 'TEST_BOOLEAN', value: 'false', note: 'Changing value' },
        auth: { strategy: 'session', credentials: { ...credentials, roles: ['viewer'] } }
      })

      expect(statusCode).toBe(statusCodes.forbidden)
    })

    test('Should return 403 if feature is removed', async () => {
      requestFromApi.mockResolvedValue({ response: { ...featureControl, status: 'removed' } })

      const { statusCode } = await server.inject({
        method: 'POST',
        url: '/feature-control/update',
        payload: { name: 'TEST_BOOLEAN', value: 'false', note: 'Changing value' },
        auth: { strategy: 'session', credentials }
      })

      expect(statusCode).toBe(statusCodes.forbidden)
    })

    test('Should show error if list is empty', async () => {
      requestFromApi.mockResolvedValue({
        response: {
          name: 'TEST_LIST',
          displayName: 'Test List',
          type: 'list-string',
          value: ['a', 'b'],
          status: 'active'
        }
      })

      const { result, statusCode } = await server.inject({
        method: 'POST',
        url: '/feature-control/update',
        payload: { name: 'TEST_LIST', value: ['', '  '], note: 'Empty list' },
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.ok)
      const $ = load(result)
      expect($('.govuk-error-summary').text()).toContain('Enter at least one item')
      expect($('#value-error').text()).toContain('Enter at least one item')
    })

    test('Should handle list type with missing value in payload', async () => {
      requestFromApi.mockResolvedValue({
        response: { name: 'LSTR', type: 'list-string', value: ['a'], status: 'active' }
      })

      const { result } = await server.inject({
        method: 'POST',
        url: '/feature-control/update',
        payload: { name: 'LSTR', note: 'Missing value' },
        auth: { strategy: 'session', credentials }
      })

      const $ = load(result)
      expect($('.govuk-error-summary').text()).toContain('Enter at least one item')
    })

    test('Should successfully add an item to list', async () => {
      requestFromApi.mockResolvedValue({
        response: { name: 'LSTR', type: 'list-string', value: ['a'], status: 'active' }
      })

      const { result, statusCode } = await server.inject({
        method: 'POST',
        url: '/feature-control/update',
        payload: { name: 'LSTR', value: 'a', action: 'add-item', note: 'Adding' },
        auth: { strategy: 'session', credentials }
      })

      expect(statusCode).toBe(statusCodes.ok)
      const $ = load(result)
      const inputs = $('input[name="value"]')
      expect(inputs).toHaveLength(2)
      expect(inputs.eq(0).val()).toBe('a')
      expect(inputs.eq(1).val()).toBe('')
    })

    test('Should successfully remove an item from list', async () => {
      requestFromApi.mockResolvedValue({
        response: { name: 'LSTR', type: 'list-string', value: ['a', 'b'], status: 'active' }
      })

      const { result, statusCode } = await server.inject({
        method: 'POST',
        url: '/feature-control/update',
        payload: { name: 'LSTR', value: ['a', 'b', 'c'], action: 'remove-item-1', note: 'Removing' },
        auth: { strategy: 'session', credentials }
      })

      expect(statusCode).toBe(statusCodes.ok)
      const $ = load(result)
      const inputs = $('input[name="value"]')
      expect(inputs).toHaveLength(2)
      expect(inputs.eq(0).val()).toBe('a')
      expect(inputs.eq(1).val()).toBe('c')
    })

    test('Should handle list-string contains empty items', async () => {
      requestFromApi.mockResolvedValue({
        response: {
          name: 'TEST_LIST',
          displayName: 'Test List',
          type: 'list-string',
          value: ['a', 'b'],
          status: 'active'
        }
      })

      const { result } = await server.inject({
        method: 'POST',
        url: '/feature-control/update',
        payload: { name: 'TEST_LIST', value: ['a', ' ', 'b'], note: 'Empty item' },
        auth: { strategy: 'session', credentials }
      })

      const $ = load(result)
      expect($('.govuk-error-summary').text()).toContain('Enter a valid list of items')
    })

    test('Should successfully update list-number type', async () => {
      requestFromApi.mockResolvedValueOnce({
        response: {
          name: 'TEST_LIST_NUMBER',
          displayName: 'Test List Number',
          type: 'list-number',
          value: [1, 2],
          status: 'active'
        }
      })
      requestFromApi.mockResolvedValueOnce({ status: statusCodes.accepted })

      const { statusCode } = await server.inject({
        method: 'POST',
        url: '/feature-control/update',
        payload: { name: 'TEST_LIST_NUMBER', value: ['1', '2', '3'], note: 'Adding number' },
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.moved)
      expect(requestFromApi).toHaveBeenLastCalledWith('feature-control/value', expect.anything(), {}, 'PUT', {
        name: 'TEST_LIST_NUMBER',
        value: [1, 2, 3],
        user: 'User A',
        note: 'Adding number'
      })
    })

    test('Should handle history entry with missing dateTime', async () => {
      requestFromApi.mockResolvedValue({
        response: {
          ...featureControl,
          history: [{ value: true, setBy: 'User A', note: 'No date' }]
        }
      })

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/feature-control/detail?name=TEST_GAP',
        auth: { strategy: 'session', credentials }
      })

      expect(statusCode).toBe(statusCodes.ok)
      const $ = load(result)
      expect($('.govuk-table__cell').eq(0).text().trim()).toBe('')
    })

    test('Should handle list type with non-array value in formatValue', async () => {
      requestFromApi.mockResolvedValue({
        response: {
          ...featureControl,
          type: 'list-string',
          value: 'not-an-array',
          history: []
        }
      })

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/feature-control/detail?name=TEST_NON_ARRAY_LIST',
        auth: { strategy: 'session', credentials }
      })

      expect(statusCode).toBe(statusCodes.ok)
      const $ = load(result)
      expect($('.govuk-inset-text').text()).toContain('not-an-array')
    })

    test('Should show error for invalid number (empty string)', async () => {
      requestFromApi.mockResolvedValue({
        response: { name: 'NUM', type: 'number', value: 1, status: 'active' }
      })
      const { result } = await server.inject({
        method: 'POST',
        url: '/feature-control/update',
        payload: { name: 'NUM', value: ' ', note: 'Empty' },
        auth: { strategy: 'session', credentials }
      })
      const $ = load(result)
      expect($('.govuk-error-summary').text()).toContain('Enter a valid number')
    })

    test('Should show error for invalid list-number (non-numeric item)', async () => {
      requestFromApi.mockResolvedValue({
        response: { name: 'LNUM', type: 'list-number', value: [1], status: 'active' }
      })
      const { result } = await server.inject({
        method: 'POST',
        url: '/feature-control/update',
        payload: { name: 'LNUM', value: ['1', 'abc', '3'], note: 'Invalid item' },
        auth: { strategy: 'session', credentials }
      })
      const $ = load(result)
      expect($('.govuk-error-summary').text()).toContain('Enter a valid list of numbers')
    })

    test('Should handle list-string with single non-array value in payload', async () => {
      requestFromApi.mockResolvedValueOnce({
        response: { name: 'LSTR', type: 'list-string', value: ['a'], status: 'active' }
      })
      requestFromApi.mockResolvedValueOnce({ status: statusCodes.accepted })

      const { statusCode } = await server.inject({
        method: 'POST',
        url: '/feature-control/update',
        payload: { name: 'LSTR', value: 'b', note: 'Single value' },
        auth: { strategy: 'session', credentials }
      })

      expect(statusCode).toBe(statusCodes.moved)
      expect(requestFromApi).toHaveBeenLastCalledWith('feature-control/value', expect.anything(), {}, 'PUT', {
        name: 'LSTR',
        value: ['b'],
        user: 'User A',
        note: 'Single value'
      })
    })

    test('Should handle list-number with single non-array value in payload', async () => {
      requestFromApi.mockResolvedValueOnce({
        response: { name: 'LNUM', type: 'list-number', value: [1], status: 'active' }
      })
      requestFromApi.mockResolvedValueOnce({ status: statusCodes.accepted })

      const { statusCode } = await server.inject({
        method: 'POST',
        url: '/feature-control/update',
        payload: { name: 'LNUM', value: '2', note: 'Single value' },
        auth: { strategy: 'session', credentials }
      })

      expect(statusCode).toBe(statusCodes.moved)
      expect(requestFromApi).toHaveBeenLastCalledWith('feature-control/value', expect.anything(), {}, 'PUT', {
        name: 'LNUM',
        value: [2],
        user: 'User A',
        note: 'Single value'
      })
    })

    test('Should handle list-number contains empty items', async () => {
      requestFromApi.mockResolvedValue({
        response: { name: 'LNUM', type: 'list-number', value: [1], status: 'active' }
      })
      const { result } = await server.inject({
        method: 'POST',
        url: '/feature-control/update',
        payload: { name: 'LNUM', value: ['1', '', '3'], note: 'Empty item' },
        auth: { strategy: 'session', credentials }
      })
      const $ = load(result)
      expect($('.govuk-error-summary').text()).toContain('Enter a valid list of numbers')
    })

    test('Should show error if list-number value is same as current (array comparison)', async () => {
      requestFromApi.mockResolvedValue({
        response: { name: 'LNUM', type: 'list-number', value: [1, 2], status: 'active' }
      })

      const { result } = await server.inject({
        method: 'POST',
        url: '/feature-control/update',
        payload: { name: 'LNUM', value: ['1', '2'], note: 'Same' },
        auth: { strategy: 'session', credentials }
      })

      const $ = load(result)
      expect($('.govuk-error-summary').text()).toContain('The value must be different from the current value')
    })

    test('Should NOT show error if list-number value is different length', async () => {
      requestFromApi.mockResolvedValueOnce({
        response: { name: 'LNUM', type: 'list-number', value: [1, 2], status: 'active' }
      })
      requestFromApi.mockResolvedValueOnce({ status: statusCodes.accepted })

      const { statusCode } = await server.inject({
        method: 'POST',
        url: '/feature-control/update',
        payload: { name: 'LNUM', value: ['1', '2', '3'], note: 'Different length' },
        auth: { strategy: 'session', credentials }
      })

      expect(statusCode).toBe(statusCodes.moved)
    })

    test('Should NOT show error if list-number value has different elements', async () => {
      requestFromApi.mockResolvedValueOnce({
        response: { name: 'LNUM', type: 'list-number', value: [1, 2], status: 'active' }
      })
      requestFromApi.mockResolvedValueOnce({ status: statusCodes.accepted })

      const { statusCode } = await server.inject({
        method: 'POST',
        url: '/feature-control/update',
        payload: { name: 'LNUM', value: ['1', '3'], note: 'Different elements' },
        auth: { strategy: 'session', credentials }
      })

      expect(statusCode).toBe(statusCodes.moved)
    })
  })

  describe('withdraw', () => {
    test('Should return 401 if not authenticated', async () => {
      const { statusCode } = await server.inject({
        method: 'GET',
        url: '/feature-control/withdraw?name=TEST_BOOLEAN'
      })

      expect(statusCode).toBe(statusCodes.unauthorized)
    })

    test('Should return 404 if feature control not found', async () => {
      requestFromApi.mockResolvedValue(null)

      const { statusCode } = await server.inject({
        method: 'GET',
        url: '/feature-control/withdraw?name=unknown',
        auth: { strategy: 'session', credentials }
      })

      expect(statusCode).toBe(statusCodes.notFound)
    })

    test('Should render withdraw page', async () => {
      requestFromApi.mockResolvedValue({ response: featureControl })

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/feature-control/withdraw?name=TEST_BOOLEAN',
        auth: { strategy: 'session', credentials }
      })

      expect(statusCode).toBe(statusCodes.ok)
      const $ = load(result)
      expect($('[data-testid="app-heading-title"]').text()).toBe('Withdraw Test Boolean')
      expect($('textarea[name="note"]')).toHaveLength(1)
    })

    test('Should redirect if feature is not active', async () => {
      requestFromApi.mockResolvedValue({ response: { ...featureControl, status: 'expired' } })

      const { statusCode, headers } = await server.inject({
        method: 'GET',
        url: '/feature-control/withdraw?name=TEST_BOOLEAN',
        auth: { strategy: 'session', credentials }
      })

      expect(statusCode).toBe(statusCodes.moved)
      expect(headers.location).toBe('/feature-control/detail?name=TEST_BOOLEAN')
    })

    test('Should return 403 if user lacks required roles', async () => {
      requestFromApi.mockResolvedValue({ response: featureControl })

      const { statusCode } = await server.inject({
        method: 'GET',
        url: '/feature-control/withdraw?name=TEST_BOOLEAN',
        auth: { strategy: 'session', credentials: { ...credentials, roles: ['viewer'] } }
      })

      expect(statusCode).toBe(statusCodes.forbidden)
    })

    test('Should redirect if feature is removed', async () => {
      requestFromApi.mockResolvedValue({ response: { ...featureControl, status: 'removed' } })

      const { statusCode, headers } = await server.inject({
        method: 'GET',
        url: '/feature-control/withdraw?name=TEST_BOOLEAN',
        auth: { strategy: 'session', credentials }
      })

      expect(statusCode).toBe(statusCodes.moved)
      expect(headers.location).toBe('/feature-control/detail?name=TEST_BOOLEAN')
    })

    test('Should redirect if technical name is missing in update', async () => {
      const { statusCode, headers } = await server.inject({
        method: 'GET',
        url: '/feature-control/withdraw?name=',
        auth: { strategy: 'session', credentials }
      })

      expect(statusCode).toBe(statusCodes.moved)
      expect(headers.location).toBe('/features')
    })
  })

  describe('processWithdraw', () => {
    test('Should successfully withdraw feature control', async () => {
      requestFromApi.mockResolvedValueOnce({ response: featureControl })
      requestFromApi.mockResolvedValueOnce({ status: statusCodes.accepted })

      const { statusCode, headers } = await server.inject({
        method: 'POST',
        url: '/feature-control/withdraw',
        payload: { name: 'TEST_BOOLEAN', note: 'Withdrawing it' },
        auth: { strategy: 'session', credentials }
      })

      expect(statusCode).toBe(statusCodes.moved)
      expect(headers.location).toBe('/feature-control/detail?name=TEST_BOOLEAN')
      expect(requestFromApi).toHaveBeenLastCalledWith('feature-control/status', expect.anything(), {}, 'PUT', {
        name: 'TEST_BOOLEAN',
        status: 'withdrawn',
        user: 'User A',
        note: 'Withdrawing it'
      })
    })

    test('Should show error if note is missing', async () => {
      requestFromApi.mockResolvedValue({ response: featureControl })

      const { result, statusCode } = await server.inject({
        method: 'POST',
        url: '/feature-control/withdraw',
        payload: { name: 'TEST_BOOLEAN', note: '' },
        auth: { strategy: 'session', credentials }
      })

      expect(statusCode).toBe(statusCodes.ok)
      const $ = load(result)
      expect($('.govuk-error-summary').text()).toContain(
        'Enter a note to explain why this feature control is being withdrawn'
      )
    })

    test('Should redirect if feature is not active', async () => {
      requestFromApi.mockResolvedValue({ response: { ...featureControl, status: 'withdrawn' } })

      const { statusCode, headers } = await server.inject({
        method: 'POST',
        url: '/feature-control/withdraw',
        payload: { name: 'TEST_BOOLEAN', note: 'already withdrawn' },
        auth: { strategy: 'session', credentials }
      })

      expect(statusCode).toBe(statusCodes.moved)
      expect(headers.location).toBe('/feature-control/detail?name=TEST_BOOLEAN')
    })

    test('Should redirect if feature is removed', async () => {
      requestFromApi.mockResolvedValue({ response: { ...featureControl, status: 'removed' } })

      const { statusCode, headers } = await server.inject({
        method: 'POST',
        url: '/feature-control/withdraw',
        payload: { name: 'TEST_BOOLEAN', note: 'removed' },
        auth: { strategy: 'session', credentials }
      })

      expect(statusCode).toBe(statusCodes.moved)
      expect(headers.location).toBe('/feature-control/detail?name=TEST_BOOLEAN')
    })

    test('Should return 403 if user lacks required roles', async () => {
      requestFromApi.mockResolvedValue({ response: featureControl })

      const { statusCode } = await server.inject({
        method: 'POST',
        url: '/feature-control/withdraw',
        payload: { name: 'TEST_BOOLEAN', note: 'some note' },
        auth: { strategy: 'session', credentials: { ...credentials, roles: ['viewer'] } }
      })

      expect(statusCode).toBe(statusCodes.forbidden)
    })

    test('Should show error on API failure', async () => {
      requestFromApi.mockResolvedValueOnce({ response: featureControl })
      requestFromApi.mockResolvedValueOnce({ status: statusCodes.internalServerError })

      const { result, statusCode } = await server.inject({
        method: 'POST',
        url: '/feature-control/withdraw',
        payload: { name: 'TEST_BOOLEAN', note: 'Withdrawing it' },
        auth: { strategy: 'session', credentials }
      })

      expect(statusCode).toBe(statusCodes.ok)
      const $ = load(result)
      expect($('.govuk-error-summary').text()).toContain(
        'There was a problem communicating with the API. Please try again later.'
      )
    })
  })
  describe('reactivate', () => {
    test('Should redirect if invalid query parameters', async () => {
      const {
        headers: { location },
        statusCode
      } = await server.inject({
        method: 'GET',
        url: '/feature-control/reactivate',
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.moved)
      expect(location).toBe('/features')
    })

    test('Should return 404 if feature control not found', async () => {
      requestFromApi.mockResolvedValue(null)

      const { statusCode } = await server.inject({
        method: 'GET',
        url: '/feature-control/reactivate?name=unknown',
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.notFound)
    })

    test('Should return 403 if user does not have required role', async () => {
      requestFromApi.mockResolvedValue({ response: featureControl })

      const { statusCode } = await server.inject({
        method: 'GET',
        url: '/feature-control/reactivate?name=TEST_BOOLEAN',
        auth: {
          strategy: 'session',
          credentials: { ...credentials, roles: ['viewer'] }
        }
      })

      expect(statusCode).toBe(statusCodes.forbidden)
    })

    test('Should redirect to detail if feature is not withdrawn', async () => {
      requestFromApi.mockResolvedValue({ response: featureControl })

      const {
        headers: { location },
        statusCode
      } = await server.inject({
        method: 'GET',
        url: '/feature-control/reactivate?name=TEST_BOOLEAN',
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.moved)
      expect(location).toBe('/feature-control/detail?name=TEST_BOOLEAN')
    })

    test('Should redirect to detail if feature is removed', async () => {
      requestFromApi.mockResolvedValue({ response: { ...featureControl, status: 'removed' } })

      const {
        headers: { location },
        statusCode
      } = await server.inject({
        method: 'GET',
        url: '/feature-control/reactivate?name=TEST_BOOLEAN',
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.moved)
      expect(location).toBe('/feature-control/detail?name=TEST_BOOLEAN')
    })

    test('Should render reactivate page', async () => {
      requestFromApi.mockResolvedValue({ response: { ...featureControl, status: 'withdrawn' } })

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/feature-control/reactivate?name=TEST_BOOLEAN',
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.ok)
      const $ = load(result)
      expect($('[data-testid="app-heading-title"]').text()).toBe('Reactivate Test Boolean')
    })
  })

  describe('processReactivate', () => {
    test('Should return 404 if feature control not found', async () => {
      requestFromApi.mockResolvedValue(null)

      const { statusCode } = await server.inject({
        method: 'POST',
        url: '/feature-control/reactivate',
        payload: { name: 'unknown', note: 'Reactivating' },
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.notFound)
    })

    test('Should return 404 if feature control not found during process withdrawal', async () => {
      requestFromApi.mockResolvedValue(null)

      const { statusCode } = await server.inject({
        method: 'POST',
        url: '/feature-control/withdraw',
        payload: { name: 'unknown', note: 'Withdrawing' },
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.notFound)
    })

    test('Should return 403 if user does not have required role', async () => {
      requestFromApi.mockResolvedValue({ response: featureControl })

      const { statusCode } = await server.inject({
        method: 'POST',
        url: '/feature-control/reactivate',
        payload: { name: 'TEST_BOOLEAN', note: 'Reactivating' },
        auth: {
          strategy: 'session',
          credentials: { ...credentials, roles: ['viewer'] }
        }
      })

      expect(statusCode).toBe(statusCodes.forbidden)
    })

    test('Should redirect to detail if feature is not withdrawn', async () => {
      requestFromApi.mockResolvedValue({ response: featureControl })

      const {
        headers: { location },
        statusCode
      } = await server.inject({
        method: 'POST',
        url: '/feature-control/reactivate',
        payload: { name: 'TEST_BOOLEAN', note: 'Reactivating' },
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.moved)
      expect(location).toBe('/feature-control/detail?name=TEST_BOOLEAN')
    })

    test('Should show error if note is missing', async () => {
      requestFromApi.mockResolvedValue({ response: { ...featureControl, status: 'withdrawn' } })

      const { result, statusCode } = await server.inject({
        method: 'POST',
        url: '/feature-control/reactivate',
        payload: { name: 'TEST_BOOLEAN', note: '' },
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.ok)
      const $ = load(result)
      expect($('.govuk-error-summary').text()).toContain(
        'Enter a note to explain why this feature control is being reactivated'
      )
    })

    test('Should redirect to detail page on success', async () => {
      requestFromApi
        .mockResolvedValueOnce({ response: { ...featureControl, status: 'withdrawn' } })
        .mockResolvedValueOnce({ status: statusCodes.accepted })

      const {
        headers: { location },
        statusCode
      } = await server.inject({
        method: 'POST',
        url: '/feature-control/reactivate',
        payload: { name: 'TEST_BOOLEAN', note: 'Reactivating' },
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.moved)
      expect(location).toBe('/feature-control/detail?name=TEST_BOOLEAN')
      expect(requestFromApi).toHaveBeenLastCalledWith('feature-control/status', expect.anything(), {}, 'PUT', {
        name: 'TEST_BOOLEAN',
        status: 'active',
        user: 'User A',
        note: 'Reactivating'
      })
    })

    test('Should show error if API call fails', async () => {
      requestFromApi
        .mockResolvedValueOnce({ response: { ...featureControl, status: 'withdrawn' } })
        .mockResolvedValueOnce({ status: statusCodes.serverError })

      const { result, statusCode } = await server.inject({
        method: 'POST',
        url: '/feature-control/reactivate',
        payload: { name: 'TEST_BOOLEAN', note: 'Reactivating' },
        auth: {
          strategy: 'session',
          credentials
        }
      })

      expect(statusCode).toBe(statusCodes.ok)
      const $ = load(result)
      expect($('.govuk-error-summary').text()).toContain(
        'There was a problem communicating with the API. Please try again later.'
      )
    })
  })
})

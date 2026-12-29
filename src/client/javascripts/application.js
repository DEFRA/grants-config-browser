import { createAll, Button, Checkboxes, ErrorSummary, Radios, SkipLink, Tabs } from 'govuk-frontend'
import { initAll as initMoj } from '@ministryofjustice/frontend'

createAll(Button)
createAll(Checkboxes)
createAll(ErrorSummary)
createAll(Radios)
createAll(SkipLink)
createAll(Tabs)
initMoj()

import '../images/visualise.svg'

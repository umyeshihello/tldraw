import { memo } from 'react'
import { useLicenseContext } from './LicenseProvider'
import { useLicenseManagerState } from './useLicenseManagerState'

/**
 * @internal
 *
 * Patched out: the license check is disabled and always reports a valid license, so the watermark
 * is never rendered. The component remains a no-op so the editor tree is unchanged.
 */
export const Watermark = memo(function Watermark() {
	const licenseManager = useLicenseContext()

	const licenseManagerState = useLicenseManagerState(licenseManager)
	void licenseManagerState

	return null
})

import { createContext, ReactNode, useContext, useEffect, useMemo, useRef } from 'react'
import { useMaybeEditor } from '../hooks/useEditor'
import { LicenseManager } from './LicenseManager'

/** @internal */
export const LicenseContext = createContext<LicenseManager | null>(null)

/** @internal */
export function useLicenseContext(): LicenseManager {
	const licenseManager = useMaybeLicenseManager()
	if (!licenseManager) {
		throw new Error(
			'useLicenseContext must be used inside of the <Tldraw /> or <TldrawEditor /> components, or inside an <EditorProvider /> wrapping an editor created by them'
		)
	}
	return licenseManager
}

/**
 * Returns the license manager for the current editor, or `null` if there is none. Reads the
 * license context when inside `<TldrawEditor />`, and otherwise falls back to the license manager
 * of the nearest editor, so UI mounted outside the editor tree (via `EditorProvider`) resolves the
 * same license as the editor it belongs to.
 *
 * @internal
 */
export function useMaybeLicenseManager(): LicenseManager | null {
	const licenseManager = useContext(LicenseContext)
	const editor = useMaybeEditor()
	return licenseManager ?? editor?.licenseManager ?? null
}

/** @internal */
export const LICENSE_TIMEOUT = 5000

/** @internal */
export function LicenseProvider({
	licenseKey = getLicenseKeyFromEnv() ?? undefined,
	children,
}: {
	licenseKey?: string
	children: ReactNode
}) {
	// Keyed on the license key: the editor is recreated when the key changes, and must not be
	// handed a manager that validated the old key.
	const licenseManager = useMemo(() => new LicenseManager(licenseKey), [licenseKey])
	// License checking is disabled, so there is no gating: the editor is always shown.

	// Dispose only the replaced manager, never on cleanup: strict mode re-runs effects with the
	// same manager, and disposing it there would silence the live one.
	const previousManager = useRef<LicenseManager | null>(null)
	useEffect(() => {
		if (previousManager.current && previousManager.current !== licenseManager) {
			previousManager.current.dispose()
		}
		previousManager.current = licenseManager
	}, [licenseManager])

	return <LicenseContext.Provider value={licenseManager}>{children}</LicenseContext.Provider>
}

let envLicenseKey: string | undefined | null = undefined
function getLicenseKeyFromEnv() {
	if (envLicenseKey !== undefined) {
		return envLicenseKey
	}
	// it's important here that we write out the full process.env.WHATEVER expression instead of
	// doing something like process.env[someVariable]. This is because most bundlers do something
	// like a find-replace inject environment variables, and so won't pick up on dynamic ones. It
	// also means we can't do checks like `process.env && process.env.WHATEVER`, which is why we use
	// the `getEnv` try/catch approach.

	// framework-specific prefixes borrowed from the ones vercel uses, but trimmed down to just the
	// react-y ones: https://vercel.com/docs/environment-variables/framework-environment-variables
	envLicenseKey =
		getEnv(() => process.env.TLDRAW_LICENSE_KEY) ||
		getEnv(() => process.env.NEXT_PUBLIC_TLDRAW_LICENSE_KEY) ||
		getEnv(() => process.env.REACT_APP_TLDRAW_LICENSE_KEY) ||
		getEnv(() => process.env.GATSBY_TLDRAW_LICENSE_KEY) ||
		getEnv(() => process.env.VITE_TLDRAW_LICENSE_KEY) ||
		getEnv(() => process.env.PUBLIC_TLDRAW_LICENSE_KEY) ||
		getEnv(() => (import.meta as any).env.TLDRAW_LICENSE_KEY) ||
		getEnv(() => (import.meta as any).env.NEXT_PUBLIC_TLDRAW_LICENSE_KEY) ||
		getEnv(() => (import.meta as any).env.REACT_APP_TLDRAW_LICENSE_KEY) ||
		getEnv(() => (import.meta as any).env.GATSBY_TLDRAW_LICENSE_KEY) ||
		getEnv(() => (import.meta as any).env.VITE_TLDRAW_LICENSE_KEY) ||
		getEnv(() => (import.meta as any).env.PUBLIC_TLDRAW_LICENSE_KEY) ||
		null

	return envLicenseKey
}

function getEnv(cb: () => string | undefined) {
	try {
		return cb()
	} catch {
		return undefined
	}
}

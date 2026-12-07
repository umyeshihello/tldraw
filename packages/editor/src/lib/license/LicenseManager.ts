import { atom } from '@tldraw/state'

export const FLAGS = {
	// -- MUTUALLY EXCLUSIVE FLAGS
	// Annual means the license expires after a time period, usually 1 year.
	ANNUAL_LICENSE: 1,
	// Perpetual means the license never expires up to the max supported version.
	PERPETUAL_LICENSE: 1 << 1,

	// -- ADDITIVE FLAGS --
	// Internal means the license is for internal use only.
	INTERNAL_LICENSE: 1 << 2,
	// Watermark means the product is watermarked.
	WITH_WATERMARK: 1 << 3,
	// Evaluation means the license is for evaluation purposes only.
	EVALUATION_LICENSE: 1 << 4,
	// Native means the license is for native apps which switches
	// on special-case logic.
	NATIVE_LICENSE: 1 << 5,

	// -- FEATURE FLAGS --
	// Collaboration is the umbrella flag for collaboration features; it grants all sub-features.
	FEAT_COLLABORATION: 1 << 6,
	// Commenting is the first sub-feature of collaboration.
	FEAT_COMMENTING: 1 << 7,
	TRACKED: 1 << 8,
	// Libraries is a sub-feature of collaboration.
	FEAT_LIBRARIES: 1 << 9,
}

export const PROPERTIES = {
	ID: 0,
	HOSTS: 1,
	FLAGS: 2,
	EXPIRY_DATE: 3,
}

/** Identifier used by the patched license manager's synthetic license result. */
const PATCHED_LICENSE_ID = 'tldraw-license-patched'

/** The synthetic license never expires. */
const LICENSE_NEVER_EXPIRES = new Date(8640000000000000)

/** @internal */
export interface LicenseInfo {
	id: string
	hosts: string[]
	flags: number
	expiryDate: string
}

/**
 * Names of the licensable product features gated by the license. `collaboration` is an umbrella
 * that also grants all of its sub-features (currently `commenting` and `libraries`).
 *
 * @internal
 */
export type LicenseFeatureName = 'collaboration' | 'commenting' | 'libraries'

const ALL_FEATURES: Readonly<Record<LicenseFeatureName, boolean>> = {
	collaboration: true,
	commenting: true,
	libraries: true,
}

/** @internal */
export type LicenseState =
	| 'pending' // License validation is in progress
	| 'licensed' // License is valid and active (no restrictions)
	| 'licensed-with-watermark' // License is valid but shows watermark (evaluation licenses, WITH_WATERMARK licenses)
	| 'unlicensed' // No valid license found or license is invalid (development)
	| 'unlicensed-production' // No valid license in production deployment (missing, invalid, or wrong domain)
	| 'expired' // License has been expired (+ grace period days past expiration for regular licenses, immediately for evaluation licenses)
/** @internal */
export type InvalidLicenseReason =
	| 'invalid-license-key'
	| 'no-key-provided'
	| 'has-key-development-mode'

/** @internal */
export type LicenseFromKeyResult = InvalidLicenseKeyResult | ValidLicenseKeyResult

/** @internal */
export interface InvalidLicenseKeyResult {
	isLicenseParseable: false
	reason: InvalidLicenseReason
}

/** @internal */
export interface ValidLicenseKeyResult {
	isLicenseParseable: true
	license: LicenseInfo
	isDevelopment: boolean
	isDomainValid: boolean
	expiryDate: Date
	isAnnualLicense: boolean
	isAnnualLicenseExpired: boolean
	isPerpetualLicense: boolean
	isPerpetualLicenseExpired: boolean
	isInternalLicense: boolean
	isNativeLicense: boolean
	isLicensedWithWatermark: boolean
	isEvaluationLicense: boolean
	isEvaluationLicenseExpired: boolean
	isCollaborationEnabled: boolean
	isCommentingEnabled: boolean
	isLibrariesEnabled: boolean
	daysSinceExpiry: number
}

/** @internal */
export type TrackType = 'unlicensed' | 'with_watermark' | 'evaluation' | 'tracked' | null

/**
 * The license manager.
 *
 * License checking is patched out: the original key parsing, ECDSA signature
 * verification, domain validation, expiry handling and watermark tracking were
 * all removed. The license is always considered valid — no matter what key (or
 * lack of one) is provided — every licensable feature is enabled, and the
 * watermark is never shown.
 */
/** @internal */
export class LicenseManager {
	private publicKey =
		'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEHJh0uUfxHtCGyerXmmatE368Hd9rI6LH9oPDQihnaCryRFWEVeOvf9U/SPbyxX74LFyJs5tYeAHq5Nc0Ax25LQ'
	public isDevelopment: boolean
	public isTest: boolean
	public isCryptoAvailable: boolean
	state = atom<LicenseState>('license state', 'licensed')
	featureFlags = atom<Record<LicenseFeatureName, boolean>>('license feature flags', {
		...ALL_FEATURES,
	})
	public verbose = true

	constructor(licenseKey: string | undefined, testPublicKey?: string) {
		this.isTest = process.env.NODE_ENV === 'test'
		this.isDevelopment = this.getIsDevelopment()
		this.publicKey = testPublicKey || this.publicKey
		this.isCryptoAvailable = !!crypto.subtle

		// License checking is patched out: the license is always considered valid, no matter what
		// key (or lack of one) is provided. There is no async signature validation to wait for.
		this.featureFlags.set({ ...ALL_FEATURES })
		this.state.set('licensed')
	}

	/** No-op, kept for API compatibility with callers that dispose a replaced manager. */
	dispose() {}

	/** Whether a given licensable feature is enabled. Always `true` with the license check patched out. */
	isFeatureEnabled(feature: LicenseFeatureName): boolean {
		return this.featureFlags.get()[feature]
	}

	/**
	 * Always returns a synthetic, fully valid license result in place of the original key parsing
	 * and ECDSA signature verification.
	 */
	async getLicenseFromKey(licenseKey?: string): Promise<LicenseFromKeyResult> {
		void licenseKey

		return {
			isLicenseParseable: true,
			license: {
				id: PATCHED_LICENSE_ID,
				hosts: ['*'],
				flags:
					FLAGS.PERPETUAL_LICENSE |
					FLAGS.FEAT_COLLABORATION |
					FLAGS.FEAT_COMMENTING |
					FLAGS.FEAT_LIBRARIES,
				expiryDate: LICENSE_NEVER_EXPIRES.toISOString(),
			},
			isDevelopment: this.isDevelopment,
			isDomainValid: true,
			expiryDate: LICENSE_NEVER_EXPIRES,
			isAnnualLicense: false,
			isAnnualLicenseExpired: false,
			isPerpetualLicense: true,
			isPerpetualLicenseExpired: false,
			isInternalLicense: false,
			isNativeLicense: false,
			isLicensedWithWatermark: false,
			isEvaluationLicense: false,
			isEvaluationLicenseExpired: false,
			isCollaborationEnabled: true,
			isCommentingEnabled: true,
			isLibrariesEnabled: true,
			daysSinceExpiry: 0,
		}
	}

	private getIsDevelopment() {
		const { protocol, hostname } = this.getOriginLocation()

		// Tauri uses `tauri://localhost` on macOS and Linux and `http://tauri.localhost` on Windows.
		if (hostname.endsWith('.localhost')) {
			return process.env.NODE_ENV !== 'production'
		}

		return (
			protocol === 'http:' ||
			(protocol === 'https:' && this.isLoopbackHost(hostname)) ||
			process.env.NODE_ENV !== 'production'
		)
	}

	private getOriginLocation() {
		// A document loaded from `blob:https://example.com/<uuid>` has protocol `blob:` and an empty
		// hostname, but its origin is the page that created the blob. Opaque origins ('null': custom
		// schemes, file:, about:) keep using the location.
		const { origin, protocol, hostname } = window.location
		const source = origin && origin !== 'null' ? new URL(origin) : { protocol, hostname }
		return { protocol: source.protocol, hostname: source.hostname.toLowerCase() }
	}

	private isLoopbackHost(hostname: string) {
		// localhost, IPv4 loopback (127.0.0.0/8) and IPv6 loopback (::1) are all local development hosts
		const host = hostname.toLowerCase().replace(/^\[|\]$/g, '')
		return host === 'localhost' || host === '::1' || /^127(?:\.\d{1,3}){3}$/.test(host)
	}

	isFlagEnabled(flags: number, flag: number) {
		return (flags & flag) === flag
	}

	static className = 'tl-watermark_SEE-LICENSE'
}

/**
 * Derives which licensable features are enabled. License checking is disabled, so every feature
 * is always enabled.
 *
 * @internal
 */
export function getEnabledFeatures(
	result: LicenseFromKeyResult,
	licenseState: LicenseState,
	isDevelopment: boolean
): Record<LicenseFeatureName, boolean> {
	void result
	void licenseState
	void isDevelopment

	return { ...ALL_FEATURES }
}

/**
 * Derives the license state. License checking is disabled, so every license is valid.
 */
export function getLicenseState(
	result: LicenseFromKeyResult,
	outputMessages: (messages: string[]) => void,
	isDevelopment: boolean
): LicenseState {
	void result
	void outputMessages
	void isDevelopment

	return 'licensed'
}

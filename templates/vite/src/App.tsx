import { getAssetUrlsByImport } from '@tldraw/assets/imports.vite'
import { Tldraw } from 'tldraw'

// Fork build: the per-page shape limit is removed in packages/editor (maxShapesPerPage: Infinity).
// Drawings are persisted to this browser's IndexedDB.
// Fonts, icons, translations and embed icons are bundled by Vite instead of loaded from cdn.tldraw.com.
// packages/assets must be populated first with `pnpm refresh-assets` (runs on a full root install).
const assetUrls = getAssetUrlsByImport()
const licenseKey = import.meta.env.VITE_TLDRAW_LICENSE_KEY || undefined

function App() {
	return (
		<div style={{ position: 'fixed', inset: 0 }}>
			<Tldraw persistenceKey="tldraw-unlimited" licenseKey={licenseKey} assetUrls={assetUrls} />
		</div>
	)
}

export default App

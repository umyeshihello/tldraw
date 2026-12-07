import { Tldraw } from 'tldraw'

// Fork build: the per-page shape limit is removed in packages/editor (maxShapesPerPage: Infinity).
// Drawings are persisted to this browser's IndexedDB.
const licenseKey = import.meta.env.VITE_TLDRAW_LICENSE_KEY || undefined

function App() {
	return (
		<div style={{ position: 'fixed', inset: 0 }}>
			<Tldraw persistenceKey="tldraw-unlimited" licenseKey={licenseKey} />
		</div>
	)
}

export default App

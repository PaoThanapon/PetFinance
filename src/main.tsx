import { createRoot } from 'react-dom/client'
import { canonicalHost, isConfigured } from './data/firebase'
import { App } from './ui/App'
import { ICONS } from './ui/art'
import './ui/app.css'
import './ui/extra.css'

const isTwinHost =
  canonicalHost?.endsWith('.firebaseapp.com') &&
  location.host === canonicalHost.replace('.firebaseapp.com', '.web.app')

if (isTwinHost) location.replace(`https://${canonicalHost}${location.pathname}${location.search}`)
else
  createRoot(document.getElementById('root')!).render(
    <>
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
        <defs dangerouslySetInnerHTML={{ __html: ICONS }} />
      </svg>
      {isConfigured ? <App /> : <main>ยังไม่ได้ตั้งค่า Firebase ดูวิธีใน README.md</main>}
    </>,
  )

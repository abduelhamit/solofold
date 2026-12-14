import a from './a.png'
import s from './x.module.css'
import './plain.css'
import { createRoot } from 'react-dom/client'
createRoot(document.getElementById('r')!).render(<img src={a} className={s.box} />)

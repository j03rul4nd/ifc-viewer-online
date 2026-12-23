// The entry of /round/ (round/index.html): the list of one person, from its link.
import { start } from './components/round-link/page'

const root = document.getElementById('root')!
void start(root)
// Another link pasted in the same tab changes only the part after the #.
addEventListener('hashchange', () => void start(root))

import { onThemeChange } from './theme'

const meta = document.createElement('meta')
meta.name = 'theme-color'
document.head.append(meta)

const paint = () => {
  meta.content = getComputedStyle(document.body).backgroundColor
}
paint()
onThemeChange(paint)

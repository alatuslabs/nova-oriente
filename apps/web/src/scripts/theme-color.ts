import { onThemeChange } from './theme'

// Mobile browsers tint their bars with it. It follows the ground of the page in both themes.
const meta = document.createElement('meta')
meta.name = 'theme-color'
document.head.append(meta)

const paint = () => {
  meta.content = getComputedStyle(document.body).backgroundColor
}
paint()
onThemeChange(paint)

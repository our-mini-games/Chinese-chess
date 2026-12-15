import { createGameInterface, initChessPieces } from './client'
import { loadResources } from './libs/Resource'

const gi = createGameInterface({})
gi.mount(document.querySelector<HTMLElement>('#app')!)

loadResources().then(resources => {
  gi.setResource(resources)
  gi.drawChessPieces(initChessPieces())
})

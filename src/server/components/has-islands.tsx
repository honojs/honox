import { IMPORTING_ISLANDS_ID } from '../../constants.js'
import { contextStorage } from '../context-storage.js'

// oxlint-disable-next-line typescript/no-explicit-any
export const HasIslands = ({ children }: { children: any }): any => {
  const c = contextStorage.getStore()
  if (!c) {
    throw new Error('No context found')
  }
  return <>{c.get(IMPORTING_ISLANDS_ID) && children}</>
}

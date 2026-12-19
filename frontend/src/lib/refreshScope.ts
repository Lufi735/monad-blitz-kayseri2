// One scope per view. Old callbacks cannot start requests after cleanup.
export function createRefreshScope() {
  let active = false
  let pending: symbol | undefined

  return {
    activate() {
      active = true
      return () => {
        active = false
        pending = undefined
      }
    },
    begin(background = false) {
      if (!active || (background && pending)) return
      const token = Symbol()
      pending = token
      return {
        current: () => pending === token,
        finish() {
          if (pending !== token) return false
          pending = undefined
          return true
        },
      }
    },
  }
}

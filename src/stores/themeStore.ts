import { createThemeStore } from '@unisim/sdk'

// Opens light until somebody chooses otherwise. ⚠️ The key holds people's saved choice.
export const useThemeStore = createThemeStore('unisim-prompter-theme')

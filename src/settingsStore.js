import { defineStore } from 'pinia'
import { ref } from 'vue'
import {
  defaults,
  groupLimitIssue,
  InvalidSettingsError,
  readSettings,
  replaceSettings,
  resetInvalidSettings,
  settingsFromStorage,
  settingsKey,
  updateSettings,
} from './settings.js'

export function editableContent({ quote, groups, wallpaper }) {
  return { quote, groups, wallpaper }
}

export const useSettingsStore = defineStore('settings', () => {
  const settings = ref(defaults())
  const loadState = ref('loading')

  function applySettings(value) {
    settings.value = value
    loadState.value = 'ready'
  }

  function startSync() {
    let active = true
    loadState.value = 'loading'

    function onStorageChanged(changes, area) {
      if (area !== 'local' || !(settingsKey in changes)) return
      try {
        applySettings(settingsFromStorage(changes[settingsKey].newValue))
      } catch {
        loadState.value = 'invalid'
      }
    }

    browser.storage.onChanged.addListener(onStorageChanged)
    void readSettings().then(
      (saved) => {
        if (active && loadState.value === 'loading') applySettings(saved)
      },
      (cause) => {
        if (active && loadState.value === 'loading') {
          loadState.value = cause instanceof InvalidSettingsError ? 'invalid' : 'unavailable'
        }
      },
    )

    return () => {
      active = false
      browser.storage.onChanged.removeListener(onStorageChanged)
    }
  }

  function chooseProvider(provider) {
    return updateSettings((current) => ({ ...current, provider }))
  }

  function saveEdits(content, baseline) {
    return updateSettings((current) => {
      if (JSON.stringify(editableContent(current)) !== baseline) {
        throw new Error('Another tab changed these settings. Reopen Edit before saving.')
      }
      const issue = groupLimitIssue(content.groups, current.groups)
      if (issue) throw new Error(issue)
      return { ...current, ...content }
    })
  }

  return {
    settings,
    loadState,
    startSync,
    chooseProvider,
    saveEdits,
    restore: replaceSettings,
    resetInvalidSettings,
  }
})
